import { NextResponse } from 'next/server';
import { and, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { db, isDatabaseConfigured } from '@/db/index.ts';
import { dictionaryEntries } from '@/db/schema.ts';
import { upsertDictionaryWord } from '@/lib/dictionary-server.ts';
import { verifyBearerRequest } from '@/lib/auth-server.ts';
import {
  isSupabaseRestConfigured,
  pgRestLikeContains,
  pgRestLikePrefix,
  pgRestQuote,
  sbCount,
  sbSelect,
  toIsoString,
} from '@/lib/supabase-rest.ts';
import type { WordItem } from '@/types';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      items: [],
      total: 0,
      available: false,
    });
  }

  try {
    const url = new URL(req.url);
    const q = (url.searchParams.get('q') || '').trim();
    const art = (url.searchParams.get('art') || '').trim().toLowerCase();
    const level = (url.searchParams.get('level') || '').trim();
    const limit = Math.min(80, Math.max(1, Number(url.searchParams.get('limit')) || 36));

    if (isSupabaseRestConfigured()) {
      const query: Record<string, string | undefined> = {
        select: '*',
        order: 'usage_count.desc,updated_at.desc',
        limit: String(limit),
      };
      if (q) {
        const pat = pgRestQuote(pgRestLikeContains(q));
        query.or = `(de.ilike.${pat},word_key.ilike.${pat},fa.ilike.${pat},plural.ilike.${pat})`;
      }
      if (art && art !== 'all') {
        query.art = `eq.${art}`;
      }
      if (level && level !== 'all') {
        query.difficulty = `ilike.${pgRestLikePrefix(level)}`;
      }

      const [rows, total] = await Promise.all([
        sbSelect<Record<string, unknown>>('dictionary_entries', query),
        sbCount('dictionary_entries'),
      ]);

      return NextResponse.json({
        available: true,
        total,
        items: rows.map((r) => ({
          wordKey: String(r.word_key || ''),
          de: String(r.de || ''),
          art: String(r.art || '–'),
          plural: String(r.plural || '–'),
          fa: String(r.fa || ''),
          ipa: r.ipa ? String(r.ipa) : undefined,
          category: r.category ? String(r.category) : undefined,
          difficulty: r.difficulty ? String(r.difficulty) : undefined,
          source: String(r.source || 'catalog'),
          usageCount: Number(r.usage_count || 1),
          data: (r.data && typeof r.data === 'object' ? r.data : {}) as Record<string, unknown>,
          updatedAt: toIsoString(r.updated_at),
        })),
      });
    }

    const filters: SQL[] = [];
    if (q) {
      const pattern = `%${q}%`;
      const searchCond = or(
        ilike(dictionaryEntries.de, pattern),
        ilike(dictionaryEntries.wordKey, pattern),
        ilike(dictionaryEntries.fa, pattern),
        ilike(dictionaryEntries.plural, pattern)
      );
      if (searchCond) filters.push(searchCond);
    }

    if (art && art !== 'all') {
      filters.push(eq(dictionaryEntries.art, art));
    }

    if (level && level !== 'all') {
      filters.push(ilike(dictionaryEntries.difficulty, `${level}%`));
    }

    const whereClause = filters.length > 0 ? and(...filters) : undefined;

    const rows = await db
      .select()
      .from(dictionaryEntries)
      .where(whereClause)
      .orderBy(desc(dictionaryEntries.usageCount), desc(dictionaryEntries.updatedAt))
      .limit(limit);

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(dictionaryEntries);

    return NextResponse.json({
      available: true,
      total: Number(countRow?.count || 0),
      items: rows.map((r) => ({
        wordKey: r.wordKey,
        de: r.de,
        art: r.art,
        plural: r.plural,
        fa: r.fa,
        ipa: r.ipa || undefined,
        category: r.category || undefined,
        difficulty: r.difficulty || undefined,
        source: r.source,
        usageCount: r.usageCount,
        data: r.data || {},
        updatedAt: r.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error('GET /api/dictionary error:', err);
    return NextResponse.json(
      { items: [], total: 0, available: false, error: 'خطا در جستجوی دیکشنری مشترک.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const decoded = await verifyBearerRequest(req);
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ ok: false, skipped: true });
    }

    const body = (await req.json().catch(() => null)) as {
      word?: Partial<WordItem>;
      level?: string;
    } | null;

    if (!body?.word?.de || !body?.word?.fa) {
      return NextResponse.json({ error: 'Invalid word payload' }, { status: 400 });
    }

    const ok = await upsertDictionaryWord(body.word, {
      source: 'user',
      createdBy: decoded.uid,
      fallbackLevel: body.level || '',
    });

    return NextResponse.json({ ok });
  } catch (err) {
    console.error('POST /api/dictionary error:', err);
    return NextResponse.json({ error: 'Failed to save dictionary word' }, { status: 500 });
  }
}
