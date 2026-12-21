import type { DictionaryEntry, WordItem } from '@/types';

const ARTICLE_PREFIXES = /^(der|die|das|ein|eine)\s+/i;

/**
 * Strip German leading articles and normalize whitespace/case so
 * "der Bahnhof", "Bahnhof", and "bahnhof" all map to the same dictionary key.
 */
export function normalizeDictKey(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(ARTICLE_PREFIXES, '')
    .replace(/[.,!?;:"'„“()[\]{}]+/g, '')
    .trim()
    .toLowerCase();
  return cleaned;
}

export function stripLeadingArticle(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(ARTICLE_PREFIXES, '')
    .trim();
}

export function buildDictionaryPayload(
  word: Partial<WordItem>,
  fallbackLevel = ''
): {
  wordKey: string;
  de: string;
  art: string;
  plural: string;
  fa: string;
  ipa: string;
  category: string;
  difficulty: string;
  data: Record<string, unknown>;
} | null {
  const de = stripLeadingArticle(String(word.de || ''));
  const wordKey = normalizeDictKey(de);
  if (!wordKey || wordKey.length > 120) return null;

  const fa = String(word.fa || '').trim();
  const art = String(word.art || '–').trim() || '–';
  const plural = String(word.plural || '–').trim() || '–';
  const ipa = String(word.ipa || '').trim();
  const category = String(word.category || '').trim();
  const difficulty = String(word.difficulty || fallbackLevel || '').trim();

  const data: Record<string, unknown> = {
    de,
    art,
    plural,
    fa,
    ipa,
    category,
    difficulty,
    tags: Array.isArray(word.tags) ? word.tags : [],
    ex: word.ex || '',
    exMean: word.exMean || '',
    exAnalysis: word.exAnalysis || null,
    note: word.note || '',
    notes: Array.isArray(word.notes) ? word.notes : [],
    collocations: Array.isArray(word.collocations) ? word.collocations : [],
    synonyms: Array.isArray(word.synonyms) ? word.synonyms : [],
    related: Array.isArray(word.related) ? word.related : [],
    forms: word.forms || null,
    contextExamples: Array.isArray(word.contextExamples) ? word.contextExamples : [],
    extraExamples: Array.isArray(word.extraExamples) ? word.extraExamples : [],
    commonMistakes: Array.isArray(word.commonMistakes) ? word.commonMistakes : [],
    speak: word.speak || (['der', 'die', 'das'].includes(art.toLowerCase()) ? `${art} ${de}` : de),
  };

  return { wordKey, de, art, plural, fa, ipa, category, difficulty, data };
}

export function isRichDictionaryEntry(entry: DictionaryEntry | Partial<WordItem>): boolean {
  const obj = 'data' in entry && entry.data ? entry.data : (entry as Partial<WordItem>);
  const hasMeaning = Boolean(String(obj.fa || '').trim());
  const hasExample = Boolean(
    String(obj.ex || '').trim() ||
      (Array.isArray(obj.contextExamples) && obj.contextExamples.length > 0)
  );
  return hasMeaning && hasExample;
}

export async function searchSharedDictionary(params: {
  q?: string;
  art?: string;
  level?: string;
  limit?: number;
}): Promise<{ items: DictionaryEntry[]; total: number; available: boolean }> {
  const sp = new URLSearchParams();
  if (params.q?.trim()) sp.set('q', params.q.trim());
  if (params.art && params.art !== 'all') sp.set('art', params.art);
  if (params.level && params.level !== 'all') sp.set('level', params.level);
  sp.set('limit', String(params.limit || 40));

  const res = await fetch(`/api/dictionary?${sp.toString()}`, { cache: 'no-store' });
  if (!res.ok) {
    return { items: [], total: 0, available: false };
  }
  const json = (await res.json().catch(() => null)) as {
    items?: DictionaryEntry[];
    total?: number;
    available?: boolean;
  } | null;
  return {
    items: Array.isArray(json?.items) ? json!.items : [],
    total: Number(json?.total || 0),
    available: json?.available !== false,
  };
}
