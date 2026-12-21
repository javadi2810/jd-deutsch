import { sql } from 'drizzle-orm';
import { db, isDatabaseConfigured } from '@/db/index.ts';
import { dictionaryEntries } from '@/db/schema.ts';
import { buildDictionaryPayload, normalizeDictKey } from '@/lib/dictionary.ts';
import type { WordItem } from '@/types';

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
    const rows = await db
      .select()
      .from(dictionaryEntries)
      .where(sql`${dictionaryEntries.wordKey} = ${wordKey}`)
      .limit(1);

    const row = rows[0];
    if (!row || !row.fa) return null;

    // Only reuse cached entries that actually have meaningful detail (meaning + example)
    const dataObj = (row.data || {}) as Record<string, unknown>;
    const hasExample =
      Boolean(String(dataObj.ex || '').trim()) ||
      (Array.isArray(dataObj.contextExamples) && dataObj.contextExamples.length > 0);
    if (!hasExample && row.source !== 'ai') return null;

    // Bump usage count asynchronously so popular words rise to the top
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
  const likePattern = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
  const keyPattern = `%${deKey.replace(/[%_\\]/g, '\\$&')}%`;

  try {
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

  try {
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

    const hasNewExample =
      Boolean(String(payload.data.ex || '').trim()) ||
      (Array.isArray(payload.data.contextExamples) &&
        payload.data.contextExamples.length > 0);

    if (existing[0]) {
      const prevData = (existing[0].data || {}) as Record<string, unknown>;
      const prevHasExample =
        Boolean(String(prevData.ex || '').trim()) ||
        (Array.isArray(prevData.contextExamples) && prevData.contextExamples.length > 0);

      // Never overwrite a richer AI entry with a poorer catalog stub
      if (existing[0].source === 'ai' && options.source !== 'ai') return true;
      if (prevHasExample && !hasNewExample && options.source !== 'ai') return true;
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
  let indexed = 0;
  const maxBatch = Math.min(words.length, 400);
  for (let i = 0; i < maxBatch; i++) {
    const raw = words[i];
    if (!raw || typeof raw !== 'object') continue;
    const ok = await upsertDictionaryWord(raw as Partial<WordItem>, {
      source: options.source || 'catalog',
      createdBy: options.createdBy || 'system',
      fallbackLevel: options.fallbackLevel || '',
    });
    if (ok) indexed++;
  }
  return indexed;
}
