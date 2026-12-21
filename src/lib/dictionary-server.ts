import { sql } from 'drizzle-orm';
import { db, isDatabaseConfigured } from '@/db/index.ts';
import { dictionaryEntries } from '@/db/schema.ts';
import { buildDictionaryPayload, normalizeDictKey } from '@/lib/dictionary.ts';
import {
  isSupabaseRestConfigured,
  pgRestLikeContains,
  pgRestQuote,
  sbInsert,
  sbSelect,
  sbSelectOne,
  sbUpdate,
} from '@/lib/supabase-rest.ts';
import type { WordItem } from '@/types';

interface SbDictRow {
  word_key: string;
  de: string;
  art: string;
  plural: string;
  fa: string;
  ipa: string;
  category: string;
  difficulty: string;
  source: string;
  usage_count: number;
  data: Record<string, unknown>;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export async function lookupWordInDictionary(germanWord: string): Promise<{
  wordKey: string;
  draft: Record<string, unknown>;
  source: string;
  usageCount: number;
} | null> {
  if (!isDatabaseConfigured()) return null;
  const wordKey = normalizeDictKey(germanWord);
  if (!wordKey) return null;

  try {
    if (isSupabaseRestConfigured()) {
      const row = await sbSelectOne<SbDictRow>('dictionary_entries', {
        select: '*',
        word_key: `eq.${wordKey}`,
      });
      if (!row || !row.fa) return null;

      const dataObj = (row.data || {}) as Record<string, unknown>;
      const hasExample =
        Boolean(String(dataObj.ex || '').trim()) ||
        (Array.isArray(dataObj.contextExamples) && dataObj.contextExamples.length > 0);
      if (!hasExample && row.source !== 'ai') return null;

      void sbUpdate(
        'dictionary_entries',
        { word_key: `eq.${wordKey}` },
        {
          usage_count: Number(row.usage_count || 0) + 1,
          updated_at: new Date().toISOString(),
        }
      ).catch(() => {});

      return {
        wordKey: row.word_key,
        draft: {
          ...dataObj,
          de: row.de,
          art: row.art,
          plural: row.plural,
          fa: row.fa,
          ipa: row.ipa || dataObj.ipa || '',
          category: row.category || dataObj.category || '',
          difficulty: row.difficulty || dataObj.difficulty || '',
        },
        source: row.source,
        usageCount: Number(row.usage_count || 0) + 1,
      };
    }

    const rows = await db
      .select()
      .from(dictionaryEntries)
      .where(sql`${dictionaryEntries.wordKey} = ${wordKey}`)
      .limit(1);

    const row = rows[0];
    if (!row || !row.fa) return null;

    const dataObj = (row.data || {}) as Record<string, unknown>;
    const hasExample =
      Boolean(String(dataObj.ex || '').trim()) ||
      (Array.isArray(dataObj.contextExamples) && dataObj.contextExamples.length > 0);
    if (!hasExample && row.source !== 'ai') return null;

    void db
      .update(dictionaryEntries)
      .set({
        usageCount: sql`${dictionaryEntries.usageCount} + 1`,
        updatedAt: new Date(),
      })
      .where(sql`${dictionaryEntries.wordKey} = ${wordKey}`)
      .catch(() => {});

    return {
      wordKey: row.wordKey,
      draft: {
        ...dataObj,
        de: row.de,
        art: row.art,
        plural: row.plural,
        fa: row.fa,
        ipa: row.ipa || dataObj.ipa || '',
        category: row.category || dataObj.category || '',
        difficulty: row.difficulty || dataObj.difficulty || '',
      },
      source: row.source,
      usageCount: row.usageCount + 1,
    };
  } catch (err) {
    console.warn('dictionary lookup failed:', err);
    return null;
  }
}

export async function searchDictionaryCandidates(
  rawQuery: string,
  limitCount = 6
): Promise<
  Array<{
    wordKey: string;
    de: string;
    art: string;
    plural: string;
    fa: string;
    ipa: string;
    category: string;
    difficulty: string;
    source: string;
    usageCount: number;
    draft: Record<string, unknown>;
  }>
> {
  if (!isDatabaseConfigured()) return [];
  const q = rawQuery.trim();
  if (!q) return [];

  const isPersian = /[\u0600-\u06FF]/.test(q);
  const deKey = normalizeDictKey(q);

  try {
    if (isSupabaseRestConfigured()) {
      const rows = isPersian
        ? await sbSelect<SbDictRow>('dictionary_entries', {
            select: '*',
            fa: `ilike.${pgRestLikeContains(q)}`,
            order: 'usage_count.desc,updated_at.desc',
            limit: String(limitCount),
          })
        : await sbSelect<SbDictRow>('dictionary_entries', {
            select: '*',
            or: `(word_key.eq.${pgRestQuote(deKey)},word_key.ilike.${pgRestQuote(
              pgRestLikeContains(deKey)
            )},de.ilike.${pgRestQuote(pgRestLikeContains(q))})`,
            order: 'usage_count.desc,updated_at.desc',
            limit: String(Math.max(limitCount, 12)),
          });

      const sorted = isPersian
        ? rows
        : [...rows].sort((a, b) => {
            const aExact = a.word_key === deKey ? 0 : 1;
            const bExact = b.word_key === deKey ? 0 : 1;
            if (aExact !== bExact) return aExact - bExact;
            return Number(b.usage_count || 0) - Number(a.usage_count || 0);
          });

      return sorted
        .slice(0, limitCount)
        .filter((r) => Boolean(r.fa && r.de))
        .map((row) => {
          const dataObj = (row.data || {}) as Record<string, unknown>;
          return {
            wordKey: row.word_key,
            de: row.de,
            art: row.art,
            plural: row.plural,
            fa: row.fa,
            ipa: row.ipa || String(dataObj.ipa || ''),
            category: row.category || String(dataObj.category || ''),
            difficulty: row.difficulty || String(dataObj.difficulty || ''),
            source: row.source,
            usageCount: Number(row.usage_count || 1),
            draft: {
              ...dataObj,
              de: row.de,
              art: row.art,
              plural: row.plural,
              fa: row.fa,
              ipa: row.ipa || dataObj.ipa || '',
              category: row.category || dataObj.category || '',
              difficulty: row.difficulty || dataObj.difficulty || '',
            },
          };
        });
    }

    const likePattern = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
    const keyPattern = `%${deKey.replace(/[%_\\]/g, '\\$&')}%`;

    const rows = isPersian
      ? await db
          .select()
          .from(dictionaryEntries)
          .where(sql`${dictionaryEntries.fa} ILIKE ${likePattern}`)
          .orderBy(sql`${dictionaryEntries.usageCount} DESC`, sql`${dictionaryEntries.updatedAt} DESC`)
          .limit(limitCount)
      : await db
          .select()
          .from(dictionaryEntries)
          .where(
            sql`(${dictionaryEntries.wordKey} = ${deKey} OR ${dictionaryEntries.wordKey} ILIKE ${keyPattern} OR ${dictionaryEntries.de} ILIKE ${likePattern})`
          )
          .orderBy(
            sql`CASE WHEN ${dictionaryEntries.wordKey} = ${deKey} THEN 0 ELSE 1 END`,
            sql`${dictionaryEntries.usageCount} DESC`,
            sql`${dictionaryEntries.updatedAt} DESC`
          )
          .limit(limitCount);

    return rows
      .filter((r) => Boolean(r.fa && r.de))
      .map((row) => {
        const dataObj = (row.data || {}) as Record<string, unknown>;
        return {
          wordKey: row.wordKey,
          de: row.de,
          art: row.art,
          plural: row.plural,
          fa: row.fa,
          ipa: row.ipa || String(dataObj.ipa || ''),
          category: row.category || String(dataObj.category || ''),
          difficulty: row.difficulty || String(dataObj.difficulty || ''),
          source: row.source,
          usageCount: row.usageCount,
          draft: {
            ...dataObj,
            de: row.de,
            art: row.art,
            plural: row.plural,
            fa: row.fa,
            ipa: row.ipa || dataObj.ipa || '',
            category: row.category || dataObj.category || '',
            difficulty: row.difficulty || dataObj.difficulty || '',
          },
        };
      });
  } catch (err) {
    console.warn('dictionary candidate search failed:', err);
    return [];
  }
}

export async function upsertDictionaryWord(
  word: Partial<WordItem>,
  options: {
    source: 'ai' | 'catalog' | 'user';
    createdBy?: string;
    fallbackLevel?: string;
  }
): Promise<boolean> {
  if (!isDatabaseConfigured()) return false;
  const payload = buildDictionaryPayload(word, options.fallbackLevel || '');
  if (!payload || !payload.fa) return false;

  const hasNewExample =
    Boolean(String(payload.data.ex || '').trim()) ||
    (Array.isArray(payload.data.contextExamples) &&
      payload.data.contextExamples.length > 0);

  try {
    if (isSupabaseRestConfigured()) {
      const nowIso = new Date().toISOString();
      const existing = await sbSelectOne<SbDictRow>('dictionary_entries', {
        select: 'word_key,source,usage_count,data,created_at',
        word_key: `eq.${payload.wordKey}`,
      });

      if (existing) {
        const prevData = (existing.data || {}) as Record<string, unknown>;
        const prevHasExample =
          Boolean(String(prevData.ex || '').trim()) ||
          (Array.isArray(prevData.contextExamples) && prevData.contextExamples.length > 0);
        const nextCount = Number(existing.usage_count || 1) + 1;

        if (
          (existing.source === 'ai' && options.source !== 'ai') ||
          (prevHasExample && !hasNewExample && options.source !== 'ai')
        ) {
          await sbUpdate(
            'dictionary_entries',
            { word_key: `eq.${payload.wordKey}` },
            { usage_count: nextCount, updated_at: nowIso }
          );
          return true;
        }

        await sbInsert(
          'dictionary_entries',
          {
            word_key: payload.wordKey,
            de: payload.de,
            art: payload.art,
            plural: payload.plural,
            fa: payload.fa,
            ipa: payload.ipa,
            category: payload.category,
            difficulty: payload.difficulty,
            source: options.source,
            usage_count: nextCount,
            data: payload.data,
            created_by: options.createdBy || 'system',
            created_at: existing.created_at || nowIso,
            updated_at: nowIso,
          },
          { upsert: true, onConflict: 'word_key' }
        );
        return true;
      }

      await sbInsert(
        'dictionary_entries',
        {
          word_key: payload.wordKey,
          de: payload.de,
          art: payload.art,
          plural: payload.plural,
          fa: payload.fa,
          ipa: payload.ipa,
          category: payload.category,
          difficulty: payload.difficulty,
          source: options.source,
          usage_count: 1,
          data: payload.data,
          created_by: options.createdBy || 'system',
          created_at: nowIso,
          updated_at: nowIso,
        },
        { upsert: true, onConflict: 'word_key' }
      );
      return true;
    }

    const now = new Date();
    const existing = await db
      .select({
        wordKey: dictionaryEntries.wordKey,
        source: dictionaryEntries.source,
        data: dictionaryEntries.data,
      })
      .from(dictionaryEntries)
      .where(sql`${dictionaryEntries.wordKey} = ${payload.wordKey}`)
      .limit(1);

    if (existing[0]) {
      const prevData = (existing[0].data || {}) as Record<string, unknown>;
      const prevHasExample =
        Boolean(String(prevData.ex || '').trim()) ||
        (Array.isArray(prevData.contextExamples) && prevData.contextExamples.length > 0);

      if (
        (existing[0].source === 'ai' && options.source !== 'ai') ||
        (prevHasExample && !hasNewExample && options.source !== 'ai')
      ) {
        await db
          .update(dictionaryEntries)
          .set({
            usageCount: sql`${dictionaryEntries.usageCount} + 1`,
            updatedAt: now,
          })
          .where(sql`${dictionaryEntries.wordKey} = ${payload.wordKey}`);
        return true;
      }
    }

    await db
      .insert(dictionaryEntries)
      .values({
        wordKey: payload.wordKey,
        de: payload.de,
        art: payload.art,
        plural: payload.plural,
        fa: payload.fa,
        ipa: payload.ipa,
        category: payload.category,
        difficulty: payload.difficulty,
        source: options.source,
        usageCount: 1,
        data: payload.data,
        createdBy: options.createdBy || 'system',
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: dictionaryEntries.wordKey,
        set: {
          de: payload.de,
          art: payload.art,
          plural: payload.plural,
          fa: payload.fa,
          ipa: payload.ipa,
          category: payload.category,
          difficulty: payload.difficulty,
          source: options.source,
          usageCount: sql`${dictionaryEntries.usageCount} + 1`,
          data: payload.data,
          updatedAt: now,
        },
      });
    return true;
  } catch (err) {
    console.warn('dictionary upsert failed:', err);
    return false;
  }
}

export async function indexLessonWordsIntoDictionary(
  words: unknown[],
  options: { createdBy?: string; fallbackLevel?: string; source?: 'catalog' | 'user' }
): Promise<number> {
  if (!isDatabaseConfigured() || !Array.isArray(words) || words.length === 0) return 0;

  const seen = new Set<string>();
  const uniqueWords: Partial<WordItem>[] = [];
  const maxBatch = Math.min(words.length, 400);
  for (let i = 0; i < maxBatch; i++) {
    const raw = words[i];
    if (!raw || typeof raw !== 'object') continue;
    const candidate = raw as Partial<WordItem>;
    const key = normalizeDictKey(candidate.de || '');
    if (!key || !String(candidate.fa || '').trim() || seen.has(key)) continue;
    seen.add(key);
    uniqueWords.push(candidate);
  }

  let indexed = 0;
  const concurrency = 6;
  for (let i = 0; i < uniqueWords.length; i += concurrency) {
    const chunk = uniqueWords.slice(i, i + concurrency);
    const results = await Promise.all(
      chunk.map((word) =>
        upsertDictionaryWord(word, {
          source: options.source || 'catalog',
          createdBy: options.createdBy || 'system',
          fallbackLevel: options.fallbackLevel || '',
        })
      )
    );
    indexed += results.filter(Boolean).length;
  }
  return indexed;
}
