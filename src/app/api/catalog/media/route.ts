import { NextResponse } from 'next/server';
import { and, asc, eq, type SQL } from 'drizzle-orm';
import { db, isDatabaseConfigured } from '@/db/index.ts';
import { catalogMedia } from '@/db/schema.ts';
import { clampStr, isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import {
  isSupabaseRestConfigured,
  sbInsert,
  sbSelect,
  toMillis,
} from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

const VALID_MEDIA_LEVELS = new Set([
  'A1.1',
  'A1.2',
  'A2.1',
  'A2.2',
  'B1.1',
  'B1.2',
  'B2',
  'C1',
  'C2',
  'All',
]);

const VALID_MEDIA_KINDS = new Set(['video', 'series', 'audio', 'podcast']);

function normalizeLevel(raw: unknown): string {
  const s = String(raw || '').trim();
  return VALID_MEDIA_LEVELS.has(s) ? s : 'All';
}

export async function GET(req: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      items: [],
      lastDoc: null,
      hasMore: false,
    });
  }
  try {
    const url = new URL(req.url);
    const pageSize = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 24));
    const offset = Math.max(0, Number(url.searchParams.get('cursor')) || 0);
    const kind = url.searchParams.get('kind');
    const wantUnpublished = url.searchParams.get('includeUnpublished') === '1';

    let allowUnpublished = false;
    if (wantUnpublished) {
      const decoded = await verifyBearerRequest(req);
      if (decoded && (await isTokenAdmin(decoded))) {
        allowUnpublished = true;
      }
    }

    if (isSupabaseRestConfigured()) {
      const query: Record<string, string | undefined> = {
        select: '*',
        order: 'title.asc,id.asc',
        limit: String(pageSize + 1),
        offset: String(offset),
      };
      if (!allowUnpublished) query.is_published = 'eq.true';
      if (kind && VALID_MEDIA_KINDS.has(kind)) query.kind = `eq.${kind}`;

      const rows = await sbSelect<Record<string, unknown>>('catalog_media', query);
      const hasMore = rows.length > pageSize;
      const sliced = hasMore ? rows.slice(0, pageSize) : rows;
      return NextResponse.json({
        items: sliced.map((x) => ({
          id: String(x.id || ''),
          kind: String(x.kind || 'video'),
          title: String(x.title || ''),
          level: String(x.level || 'All'),
          description: x.description ? String(x.description) : undefined,
          url: x.url ? String(x.url) : undefined,
          poster: x.poster ? String(x.poster) : undefined,
          coverColor: String(x.cover_color || '#4f46e5'),
          artist: x.artist ? String(x.artist) : undefined,
          duration: x.duration ? String(x.duration) : undefined,
          tags: Array.isArray(x.tags) ? x.tags : undefined,
          episodes: Array.isArray(x.episodes) ? x.episodes : undefined,
          subtitles: Array.isArray(x.subtitles) ? x.subtitles : undefined,
          createdAt: toMillis(x.created_at),
        })),
        lastDoc: hasMore ? String(offset + pageSize) : null,
        hasMore,
      });
    }

    const conditions: SQL[] = [];
    if (!allowUnpublished) {
      conditions.push(eq(catalogMedia.isPublished, true));
    }
    if (kind && VALID_MEDIA_KINDS.has(kind)) {
      conditions.push(eq(catalogMedia.kind, kind));
    }

    const rows = await db
      .select()
      .from(catalogMedia)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(catalogMedia.title), asc(catalogMedia.id))
      .limit(pageSize + 1)
      .offset(offset);

    const hasMore = rows.length > pageSize;
    const sliced = hasMore ? rows.slice(0, pageSize) : rows;
    const items = sliced.map((x) => ({
      id: x.id,
      kind: x.kind,
      title: x.title,
      level: x.level,
      description: x.description || undefined,
      url: x.url || undefined,
      poster: x.poster || undefined,
      coverColor: x.coverColor || '#4f46e5',
      artist: x.artist || undefined,
      duration: x.duration || undefined,
      tags: Array.isArray(x.tags) ? x.tags : undefined,
      episodes: Array.isArray(x.episodes) ? x.episodes : undefined,
      subtitles: Array.isArray(x.subtitles) ? x.subtitles : undefined,
      createdAt: x.createdAt.getTime(),
    }));

    return NextResponse.json({
      items,
      lastDoc: hasMore ? String(offset + pageSize) : null,
      hasMore,
    });
  } catch (error) {
    console.error('GET /api/catalog/media error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      item?: Record<string, unknown>;
      isPublished?: boolean;
    };
    const item = body.item;
    if (!item) {
      return NextResponse.json({ error: 'Missing media item.' }, { status: 400 });
    }

    const safeId = sanitizeId(String(item.id || ''), 'media');
    const kind = VALID_MEDIA_KINDS.has(String(item.kind)) ? String(item.kind) : 'video';
    const now = new Date();
    const tags = Array.isArray(item.tags)
      ? item.tags.slice(0, 20).map((t) => clampStr(t, 40))
      : [];

    const payload = {
      id: safeId,
      kind,
      title: clampStr(String(item.title || 'رسانه آلمانی').trim(), 160),
      level: normalizeLevel(item.level),
      description: clampStr(item.description || '', 800),
      url: clampStr(item.url || '', 600),
      poster: clampStr(item.poster || '', 600),
      coverColor: clampStr(item.coverColor || '#4f46e5', 32),
      artist: clampStr(item.artist || '', 120),
      duration: clampStr(item.duration || '', 40),
      tags,
      episodes: Array.isArray(item.episodes) ? item.episodes.slice(0, 300) : [],
      subtitles: Array.isArray(item.subtitles) ? item.subtitles.slice(0, 500) : [],
      isPublished: body.isPublished ?? true,
      authorUid: decoded.uid,
      createdAt: now,
      updatedAt: now,
    };

    if (isSupabaseRestConfigured()) {
      const nowIso = now.toISOString();
      await sbInsert(
        'catalog_media',
        {
          id: payload.id,
          kind: payload.kind,
          title: payload.title,
          level: payload.level,
          description: payload.description,
          url: payload.url,
          poster: payload.poster,
          cover_color: payload.coverColor,
          artist: payload.artist,
          duration: payload.duration,
          tags: payload.tags,
          episodes: payload.episodes,
          subtitles: payload.subtitles,
          is_published: payload.isPublished,
          author_uid: payload.authorUid,
          created_at: nowIso,
          updated_at: nowIso,
        },
        { upsert: true, onConflict: 'id' }
      );
      return NextResponse.json({ ok: true, id: safeId });
    }

    await db
      .insert(catalogMedia)
      .values(payload)
      .onConflictDoUpdate({
        target: catalogMedia.id,
        set: {
          kind: payload.kind,
          title: payload.title,
          level: payload.level,
          description: payload.description,
          url: payload.url,
          poster: payload.poster,
          coverColor: payload.coverColor,
          artist: payload.artist,
          duration: payload.duration,
          tags: payload.tags,
          episodes: payload.episodes,
          subtitles: payload.subtitles,
          isPublished: payload.isPublished,
          updatedAt: now,
        },
      });

    return NextResponse.json({ ok: true, id: safeId });
  } catch (error) {
    console.error('POST /api/catalog/media error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}
