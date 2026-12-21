'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Volume2,
  Plus,
  Bookmark,
  Loader2,
  BookOpen,
  AlertCircle,
  Check,
  Sparkles,
} from 'lucide-react';
import type { BookData, DictionaryEntry, SavedBookmarkItem, WordItem } from '@/types';
import { normalizeDictKey, searchSharedDictionary } from '@/lib/dictionary';
import { articleSoftBgClass, formatPluralDisplay, speakGerman } from '@/lib/audio';

interface DictionaryViewProps {
  books: BookData[];
  initialQuery?: string;
  onAddWordToBook: (
    bookId: string,
    lessonId: string,
    word: Omit<WordItem, 'id' | 'srs' | 'status'>
  ) => void;
  onBookmark: (item: Omit<SavedBookmarkItem, 'key'>) => void;
  onNotify: (msg: string) => void;
}

const ART_FILTERS = [
  { id: 'all', label: 'همه' },
  { id: 'der', label: 'der' },
  { id: 'die', label: 'die' },
  { id: 'das', label: 'das' },
  { id: 'verb', label: 'فعل' },
  { id: 'adj', label: 'صفت' },
] as const;

const LEVEL_FILTERS = ['all', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

function sourceLabel(src: DictionaryEntry['source']): string {
  switch (src) {
    case 'ai':
      return 'دیکشنری مشترک (هوش مصنوعی)';
    case 'catalog':
      return 'کتابخانه عمومی';
    case 'user':
      return 'دیکشنری مشترک';
    default:
      return 'کتاب‌های موجود';
  }
}

export const DictionaryView: React.FC<DictionaryViewProps> = ({
  books,
  initialQuery = '',
  onAddWordToBook,
  onBookmark,
  onNotify,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [artFilter, setArtFilter] = useState<string>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [cloudItems, setCloudItems] = useState<DictionaryEntry[]>([]);
  const [cloudTotal, setCloudTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [targetBookId, setTargetBookId] = useState<string>(books[0]?.id || '');
  const [targetLessonId, setTargetLessonId] = useState<string>(
    books[0]?.lessons[0]?.id || ''
  );
  const [addedKey, setAddedKey] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiEntries, setAiEntries] = useState<DictionaryEntry[]>([]);

  useEffect(() => {
    if (initialQuery) setQuery(initialQuery);
  }, [initialQuery]);

  // Keep target lesson in sync with selected book
  const editableBooks = useMemo(
    () => books.filter((b) => b.source !== 'downloaded'),
    [books]
  );

  const effectiveTargetBook = useMemo(
    () =>
      editableBooks.find((b) => b.id === targetBookId) ||
      editableBooks[0] ||
      books.find((b) => b.id === targetBookId) ||
      books[0] ||
      null,
    [editableBooks, books, targetBookId]
  );

  useEffect(() => {
    if (effectiveTargetBook && effectiveTargetBook.id !== targetBookId) {
      setTargetBookId(effectiveTargetBook.id);
      setTargetLessonId(effectiveTargetBook.lessons[0]?.id || '');
    }
  }, [effectiveTargetBook, targetBookId]);

  // Fetch shared dictionary from PostgreSQL with debounce
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchSharedDictionary({
          q: query,
          art: artFilter,
          level: levelFilter,
          limit: 50,
        });
        if (!alive) return;
        setCloudItems(res.items);
        setCloudTotal(res.total);
      } catch {
        if (!alive) return;
        setCloudItems([]);
      } finally {
        if (alive) setLoading(false);
      }
    }, 220);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, artFilter, levelFilter]);

  // Merge shared PostgreSQL dictionary entries with all local loaded books' words (deduplicated)
  const localIndexed = useMemo<DictionaryEntry[]>(() => {
    const map = new Map<string, DictionaryEntry>();
    for (const b of books) {
      for (const l of b.lessons) {
        for (const w of l.words || []) {
          const key = normalizeDictKey(w.de);
          if (!key) continue;
          const prev = map.get(key);
          const hasEx = Boolean(w.ex || (w.contextExamples && w.contextExamples.length > 0));
          const prevHasEx = Boolean(
            prev?.data.ex ||
              (prev?.data.contextExamples && prev.data.contextExamples.length > 0)
          );
          if (!prev || (hasEx && !prevHasEx)) {
            map.set(key, {
              wordKey: key,
              de: w.de,
              art: w.art || '–',
              plural: w.plural || '–',
              fa: w.fa || '',
              ipa: w.ipa,
              category: w.category,
              difficulty: w.difficulty || b.level,
              source: 'local',
              usageCount: 1,
              data: w,
            });
          }
        }
      }
    }
    return Array.from(map.values());
  }, [books]);

  const results = useMemo<DictionaryEntry[]>(() => {
    const map = new Map<string, DictionaryEntry>();
    for (const item of aiEntries) {
      map.set(item.wordKey, item);
    }
    for (const item of cloudItems) {
      if (!map.has(item.wordKey)) map.set(item.wordKey, item);
    }

    const q = query.trim().toLowerCase();
    for (const local of localIndexed) {
      if (map.has(local.wordKey)) continue;
      if (artFilter !== 'all' && local.art.toLowerCase() !== artFilter) continue;
      if (
        levelFilter !== 'all' &&
        !String(local.difficulty || '')
          .toUpperCase()
          .startsWith(levelFilter)
      ) {
        continue;
      }
      if (q) {
        const hay = `${local.de} ${local.wordKey} ${local.fa} ${local.plural}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      map.set(local.wordKey, local);
    }

    const merged = Array.from(map.values());
    if (!q) return merged.slice(0, 60);
    // When user searches, filter AI entries strictly to match current query or keep newly fetched one on top
    return merged
      .filter((it) => {
        if (it.source !== 'ai') return true;
        const hay = `${it.de} ${it.wordKey} ${it.fa} ${it.plural}`.toLowerCase();
        return hay.includes(q) || selectedKey === it.wordKey;
      })
      .slice(0, 60);
  }, [aiEntries, cloudItems, localIndexed, query, artFilter, levelFilter, selectedKey]);

  const handleAiLookup = async () => {
    const q = query.trim();
    if (!q || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai-word-fill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          forceGenerate: true,
          level: levelFilter !== 'all' ? levelFilter : 'A1.2',
          lessonTitle: 'دیکشنری مشترک',
          exampleCount: 4,
        }),
      });
      const data = (await res.json()) as {
        draft?: Partial<WordItem>;
        error?: string;
      };
      if (!res.ok || !data.draft || !data.draft.de) {
        throw new Error(data.error || 'پاسخی از هوش مصنوعی دریافت نشد.');
      }
      const d = data.draft;
      const key = normalizeDictKey(d.de || q) || q.toLowerCase();
      const entry: DictionaryEntry = {
        wordKey: key,
        de: d.de || q,
        art: d.art || '–',
        plural: d.plural || '–',
        fa: d.fa || '',
        ipa: d.ipa,
        category: d.category,
        difficulty: d.difficulty || (levelFilter !== 'all' ? levelFilter : 'A1.2'),
        source: 'ai',
        usageCount: 1,
        data: d,
      };
      setAiEntries((prev) => [entry, ...prev.filter((x) => x.wordKey !== key)]);
      setSelectedKey(key);
      onNotify(`لغت «${entry.de}» با هوش مصنوعی ساخته شد و در دیکشنری مشترک ذخیره گردید.`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'خطا در جست‌وجو با هوش مصنوعی.');
    } finally {
      setAiLoading(false);
    }
  };

  const activeEntry = useMemo<DictionaryEntry | null>(() => {
    if (!results.length) return null;
    return results.find((r) => r.wordKey === selectedKey) || results[0];
  }, [results, selectedKey]);

  const totalAvailable = Math.max(cloudTotal, localIndexed.length);

  const handleAddToLesson = (entry: DictionaryEntry) => {
    const bId = effectiveTargetBook?.id;
    const lId = targetLessonId || effectiveTargetBook?.lessons[0]?.id;
    if (!bId || !lId) {
      onNotify('ابتدا در کتابخانه یک کتاب و درس بسازید.');
      return;
    }
    const d = entry.data || {};
    onAddWordToBook(bId, lId, {
      art: entry.art || '–',
      de: entry.de,
      plural: entry.plural || '–',
      fa: entry.fa,
      ipa: entry.ipa || d.ipa,
      category: entry.category || d.category,
      difficulty: entry.difficulty || d.difficulty,
      tags: Array.isArray(d.tags) ? d.tags : undefined,
      ex: d.ex,
      exMean: d.exMean,
      exAnalysis: d.exAnalysis,
      note: d.note,
      collocations: Array.isArray(d.collocations) ? d.collocations : undefined,
      synonyms: Array.isArray(d.synonyms) ? d.synonyms : undefined,
      related: Array.isArray(d.related) ? d.related : undefined,
      forms: d.forms,
      contextExamples: Array.isArray(d.contextExamples) ? d.contextExamples : undefined,
      extraExamples: Array.isArray(d.extraExamples) ? d.extraExamples : undefined,
      commonMistakes: Array.isArray(d.commonMistakes) ? d.commonMistakes : undefined,
      speak: d.speak,
    });
    setAddedKey(entry.wordKey);
    setTimeout(() => setAddedKey(null), 2200);
  };

  return (
    <div className="space-y-6">
      {/* Clean Header */}
      <header className="space-y-2 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-[24px] sm:text-[28px] font-extrabold text-slate-900 dark:text-white">
            دیکشنری مشترک JD Deutsch
          </h1>
          <span className="text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
            {totalAvailable.toLocaleString('fa-IR')} مدخل ثبت‌شده
          </span>
        </div>
        <p className="text-[14px] text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
          مجموعه‌ای یکپارچه از لغات کتاب‌های منتشرشده و کلماتی که کاربران با هوش مصنوعی تکمیل
          کرده‌اند؛ برای جستجو و افزودن مستقیم به درس‌های خودت بدون مصرف دوباره توکن.
        </p>
      </header>

      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4.5 h-4.5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی لغت آلمانی، فارسی یا جمع اسم..."
            className="w-full h-11 pr-10 pl-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] text-[14px] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
          {loading && (
            <Loader2 className="w-4 h-4 animate-spin text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          )}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#11172a] border border-slate-200/70 dark:border-slate-800 overflow-x-auto no-scrollbar">
          {ART_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setArtFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-[12.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                artFilter === f.id
                  ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] text-[13px] font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
          aria-label="فیلتر سطح"
        >
          {LEVEL_FILTERS.map((lvl) => (
            <option key={lvl} value={lvl}>
              {lvl === 'all' ? 'همه سطوح' : `سطح ${lvl}`}
            </option>
          ))}
        </select>
      </div>

      {/* Results Two-Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* List Pane */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] overflow-hidden">
          {results.length === 0 ? (
            <div className="p-8 text-center space-y-3 text-slate-500 dark:text-slate-400">
              <BookOpen className="w-7 h-7 mx-auto opacity-50" />
              <p className="text-[14px] font-semibold text-slate-700 dark:text-slate-200">
                {query.trim()
                  ? `لغت «${query.trim()}» در دیکشنری پیدا نشد`
                  : 'لغتی با این فیلتر پیدا نشد'}
              </p>
              <p className="text-[12.5px] leading-relaxed">
                می‌توانی هم‌اینجا از هوش مصنوعی کمک بگیری تا معنی، آرتیکل، جمع و مثال‌هایش را کامل بسازد و در دیکشنری ذخیره کند.
              </p>
              {query.trim() && (
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleAiLookup()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[13px] font-bold cursor-pointer mx-auto"
                >
                  {aiLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  جست‌وجو و ساخت با هوش مصنوعی
                </button>
              )}
              {aiError && (
                <p className="text-[12px] font-semibold text-rose-500">{aiError}</p>
              )}
            </div>
          ) : (
            <div className="flex flex-col">
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[590px] overflow-y-auto">
                {results.map((item) => {
                  const isActive = activeEntry?.wordKey === item.wordKey;
                  const showRealArt = ['der', 'die', 'das'].includes((item.art || '').toLowerCase());
                  return (
                    <button
                      key={item.wordKey}
                      type="button"
                      onClick={() => setSelectedKey(item.wordKey)}
                      className={`w-full px-4 py-3.5 text-right transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        isActive
                          ? 'bg-indigo-50/90 dark:bg-indigo-500/12'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p dir="ltr" className="font-de text-[15px] font-bold text-slate-900 dark:text-white text-right truncate">
                          {showRealArt ? (
                            <span className={`text-[12px] font-semibold ml-1.5 px-1.5 py-0.5 rounded ${articleSoftBgClass(item.art)}`}>
                              {item.art}
                            </span>
                          ) : null}
                          {item.de}
                        </p>
                        <p className="text-[13px] text-slate-600 dark:text-slate-300 truncate">
                          {item.fa}
                        </p>
                      </div>
                      <span className="text-[11.5px] text-slate-400 shrink-0 tabular-nums">
                        {item.difficulty || ''}
                      </span>
                    </button>
                  );
                })}
              </div>
              {query.trim() && (
                <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1224] flex items-center justify-between gap-2">
                  <span className="text-[11.5px] text-slate-500 truncate">
                    لغت دقیق‌تر می‌خواهی؟
                  </span>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void handleAiLookup()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/12 hover:bg-indigo-600/20 text-indigo-600 dark:text-indigo-300 text-[12px] font-bold shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    پرس‌وجو با هوش مصنوعی
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Detail Inspector Pane */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-5 sm:p-7">
          {!activeEntry ? (
            <div className="py-16 text-center text-[14px] text-slate-500 dark:text-slate-400">
              یک لغت را از لیست انتخاب کن تا معنی، جمع، مثال‌ها و تحلیل آن را ببینی.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Word Header */}
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                <div className="space-y-2 min-w-0">
                  <p className="text-[12px] text-slate-500 dark:text-slate-400">
                    {sourceLabel(activeEntry.source)}
                    {activeEntry.difficulty ? ` · سطح ${activeEntry.difficulty}` : ''}
                    {activeEntry.category ? ` · ${activeEntry.category}` : ''}
                  </p>
                  <h2
                    dir="ltr"
                    className="font-de text-[26px] sm:text-[32px] font-extrabold text-slate-900 dark:text-white text-right leading-tight"
                  >
                    {['der', 'die', 'das'].includes((activeEntry.art || '').toLowerCase()) ? (
                      <span className="text-[18px] font-bold text-indigo-600 dark:text-indigo-400 mr-2">
                        {activeEntry.art}
                      </span>
                    ) : null}
                    {activeEntry.de}
                  </h2>
                  <p className="text-[17px] font-semibold text-slate-800 dark:text-slate-100">
                    {activeEntry.fa}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-500 dark:text-slate-400">
                    {activeEntry.plural && activeEntry.plural !== '–' && (
                      <span>
                        جمع:{' '}
                        <span dir="ltr" className="font-de font-semibold text-slate-700 dark:text-slate-200">
                          {formatPluralDisplay(activeEntry.plural)}
                        </span>
                      </span>
                    )}
                    {activeEntry.ipa && (
                      <span dir="ltr" className="font-mono-num">
                        /{activeEntry.ipa}/
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      speakGerman(
                        ['der', 'die', 'das'].includes(activeEntry.art.toLowerCase())
                          ? `${activeEntry.art} ${activeEntry.de}`
                          : activeEntry.de
                      )
                    }
                    className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-400 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                    aria-label="تلفظ آلمانی"
                  >
                    <Volume2 className="w-4.5 h-4.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onBookmark({
                        type: 'word',
                        refId: activeEntry.wordKey,
                        bookId: '',
                        lessonId: '',
                        source: 'دیکشنری مشترک',
                        de: activeEntry.de,
                        fa: activeEntry.fa,
                        art: activeEntry.art,
                        plural: activeEntry.plural,
                        ex: activeEntry.data.ex,
                        exMean: activeEntry.data.exMean,
                      })
                    }
                    className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-400 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                    aria-label="ذخیره در پوشه"
                  >
                    <Bookmark className="w-4.5 h-4.5" />
                  </button>
                </div>
              </div>

              {/* Add to Lesson Action */}
              {effectiveTargetBook && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pb-5 border-b border-slate-100 dark:border-slate-800">
                  <select
                    value={effectiveTargetBook.id}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setTargetBookId(nextId);
                      const nb = books.find((b) => b.id === nextId);
                      setTargetLessonId(nb?.lessons[0]?.id || '');
                    }}
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[13px] text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    {(editableBooks.length > 0 ? editableBooks : books).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={targetLessonId}
                    onChange={(e) => setTargetLessonId(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[13px] text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    {effectiveTargetBook.lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => handleAddToLesson(activeEntry)}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    {addedKey === activeEntry.wordKey ? (
                      <>
                        <Check className="w-4 h-4" />
                        افزوده شد
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        افزودن به درس
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Main Example */}
              {activeEntry.data.ex && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[13px] font-bold text-slate-500 dark:text-slate-400">
                      مثال اصلی
                    </h3>
                    <button
                      type="button"
                      onClick={() => speakGerman(String(activeEntry.data.ex || ''))}
                      className="text-[12px] text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      پخش جمله
                    </button>
                  </div>
                  <p dir="ltr" className="font-de text-[15.5px] font-semibold text-slate-900 dark:text-white text-left">
                    {activeEntry.data.ex}
                  </p>
                  {activeEntry.data.exMean && (
                    <p className="text-[14px] text-slate-600 dark:text-slate-300">
                      {activeEntry.data.exMean}
                    </p>
                  )}
                </div>
              )}

              {/* Forms */}
              {activeEntry.data.forms && Object.keys(activeEntry.data.forms).length > 0 && (
                <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <h3 className="text-[13px] font-bold text-slate-500 dark:text-slate-400">
                    اشکال صرفی و دستوری
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[13px]">
                    {Object.entries(activeEntry.data.forms).map(([k, v]) =>
                      v ? (
                        <div key={k} className="space-y-0.5">
                          <span className="text-[11.5px] text-slate-400">{k}</span>
                          <p dir="ltr" className="font-de font-semibold text-slate-800 dark:text-slate-100 text-right">
                            {v}
                          </p>
                        </div>
                      ) : null
                    )}
                  </div>
                </div>
              )}

              {/* Note & Common Mistakes */}
              {activeEntry.data.note && (
                <div className="space-y-1 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <h3 className="text-[13px] font-bold text-slate-500 dark:text-slate-400">
                    نکته کاربردی
                  </h3>
                  <p className="text-[14px] leading-relaxed text-slate-700 dark:text-slate-300">
                    {activeEntry.data.note}
                  </p>
                </div>
              )}

              {Array.isArray(activeEntry.data.commonMistakes) &&
                activeEntry.data.commonMistakes.length > 0 && (
                  <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <h3 className="text-[13px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4" />
                      اشتباهات رایج
                    </h3>
                    <ul className="space-y-1.5 text-[13.5px] text-slate-700 dark:text-slate-300">
                      {activeEntry.data.commonMistakes.map((m, idx) => (
                        <li key={idx}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}

              {/* Extra / Context Examples */}
              {((Array.isArray(activeEntry.data.contextExamples) &&
                activeEntry.data.contextExamples.length > 0) ||
                (Array.isArray(activeEntry.data.extraExamples) &&
                  activeEntry.data.extraExamples.length > 0)) && (
                <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <h3 className="text-[13px] font-bold text-slate-500 dark:text-slate-400">
                    مثال‌های بیشتر
                  </h3>
                  <div className="space-y-3">
                    {[
                      ...(activeEntry.data.contextExamples || []),
                      ...(activeEntry.data.extraExamples || []),
                    ].map((ex, idx) => (
                      <div key={idx} className="space-y-0.5">
                        <p dir="ltr" className="font-de text-[14.5px] font-semibold text-slate-900 dark:text-white text-left">
                          {ex.de}
                        </p>
                        <p className="text-[13.5px] text-slate-600 dark:text-slate-300">
                          {ex.fa}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Collocations & Synonyms */}
              {((activeEntry.data.collocations && activeEntry.data.collocations.length > 0) ||
                (activeEntry.data.synonyms && activeEntry.data.synonyms.length > 0)) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-[13.5px]">
                  {activeEntry.data.collocations && activeEntry.data.collocations.length > 0 && (
                    <div className="space-y-1">
                      <h3 className="text-[12.5px] font-bold text-slate-500 dark:text-slate-400">
                        هم‌نشینی‌ها
                      </h3>
                      <p dir="ltr" className="font-de text-slate-700 dark:text-slate-200 text-right">
                        {activeEntry.data.collocations.join(' · ')}
                      </p>
                    </div>
                  )}
                  {activeEntry.data.synonyms && activeEntry.data.synonyms.length > 0 && (
                    <div className="space-y-1">
                      <h3 className="text-[12.5px] font-bold text-slate-500 dark:text-slate-400">
                        مترادف‌ها
                      </h3>
                      <p dir="ltr" className="font-de text-slate-700 dark:text-slate-200 text-right">
                        {activeEntry.data.synonyms.join(' · ')}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
