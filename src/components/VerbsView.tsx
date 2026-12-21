'use client';

import React, { useMemo, useState } from 'react';
import { Search, Volume2, Info } from 'lucide-react';
import type { BookData, LessonData, SavedBookmarkItem, SentenceObj, VerbItem, WordItem } from '../types';
import { speakGerman } from '../lib/audio';
import { SentenceRow } from './SentenceRow';

interface VerbsViewProps {
  book: BookData | null;
  lesson: LessonData | null;
  onAnalyze: (sentence: SentenceObj, sourceLabel?: string) => void;
  onOpenWord: (word: WordItem, lesson: LessonData) => void;
  onBookmark: (item: Omit<SavedBookmarkItem, 'key'>) => void;
}

const PRONOUN_ORDER = ['ich', 'du', 'er/sie/es', 'er', 'sie', 'es', 'wir', 'ihr', 'sie/Sie', 'Sie'];

function sortConjugation(obj?: Record<string, string>): Array<[string, string]> {
  if (!obj) return [];
  return Object.entries(obj).sort(([a], [b]) => {
    const ia = PRONOUN_ORDER.indexOf(a);
    const ib = PRONOUN_ORDER.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}

export const VerbsView: React.FC<VerbsViewProps> = ({
  book,
  lesson,
  onAnalyze,
  onOpenWord,
  onBookmark,
}) => {
  const verbs = lesson?.verbs || [];
  const [query, setQuery] = useState('');
  const [sepFilter, setSepFilter] = useState<'all' | 'separable' | 'regular'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(verbs[0]?.id || null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return verbs.filter((v) => {
      if (sepFilter === 'separable' && !v.isSeparable) return false;
      if (sepFilter === 'regular' && v.isSeparable) return false;
      if (!q) return true;
      return (
        v.infinitive.toLowerCase().includes(q) ||
        v.fa.toLowerCase().includes(q) ||
        (v.perfect || '').toLowerCase().includes(q) ||
        (v.type || '').toLowerCase().includes(q)
      );
    });
  }, [verbs, query, sepFilter]);

  const activeVerb: VerbItem | null =
    filtered.find((v) => v.id === selectedId) || filtered[0] || null;

  if (!lesson) return null;

  const presentRows = sortConjugation(activeVerb?.present);
  const pastRows = sortConjugation(activeVerb?.past);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-bold text-slate-900 dark:text-slate-100">
            استودیوی افعال و صرف
          </h1>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {verbs.length} فعل در {lesson.title} · کلیک روی هر صیغه برای تلفظ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-none min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی فعل..."
              className="w-full sm:w-48 pr-9 pl-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2B4C7E]/30"
            />
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] p-0.5">
            {(
              [
                { id: 'all', label: 'همه' },
                { id: 'separable', label: 'جداشدنی' },
                { id: 'regular', label: 'سایر' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSepFilter(t.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap ${
                  sepFilter === t.id
                    ? 'bg-white dark:bg-[#131926] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {verbs.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-10 text-center text-[14px] text-slate-500 dark:text-slate-400">
          فعلی برای این درس ثبت نشده است.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Verb Master List */}
          <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] overflow-hidden">
            <div className="divide-y divide-slate-100 dark:divide-[#232C3F]/70 max-h-[38vh] lg:max-h-[65dvh] overflow-y-auto">
              {filtered.map((v) => {
                const active = activeVerb?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedId(v.id)}
                    className={`w-full px-4 py-3 text-right transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#2B4C7E]/[0.08] dark:bg-[#6BA3FF]/15'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        dir="ltr"
                        className="font-de text-[15px] font-bold text-slate-900 dark:text-slate-50 text-right truncate"
                      >
                        {v.infinitive}
                      </p>
                      <p className="text-[12.5px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                        {v.fa}
                      </p>
                    </div>
                    <div className="text-left shrink-0">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {v.isSeparable ? 'جداشدنی' : v.type || 'فعل'}
                      </p>
                      <p className="font-mono-num text-[11px] text-slate-400 dark:text-slate-500">
                        {v.examples?.length || 0} مثال
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Verb Detail Studio */}
          {activeVerb && (
            <section className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-4 sm:p-6 space-y-5 sm:space-y-6">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[#232C3F]">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2
                      dir="ltr"
                      className="font-de text-[22px] sm:text-[26px] font-bold text-slate-900 dark:text-slate-50 break-words"
                    >
                      {activeVerb.infinitive}
                    </h2>
                  </div>
                  <p className="text-[17px] font-semibold text-slate-800 dark:text-slate-200">
                    {activeVerb.fa}
                  </p>
                  <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                    {[
                      activeVerb.type ? `نوع: ${activeVerb.type}` : null,
                      activeVerb.isSeparable ? 'فعل جداشدنی (trennbar)' : 'غیرجداشدنی',
                      activeVerb.perfect ? `پرفکت: ${activeVerb.perfect}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => speakGerman(activeVerb.infinitive)}
                  className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#2B4C7E] text-white hover:bg-[#1e3a63] dark:bg-[#6BA3FF] dark:text-slate-950 shrink-0"
                  aria-label="تلفظ فعل"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>

              {activeVerb.note && (
                <div className="rounded-xl border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] p-3.5 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-[#2B4C7E] dark:text-[#6BA3FF] shrink-0 mt-0.5" />
                  <p className="text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-300">
                    {activeVerb.note}
                  </p>
                </div>
              )}

              {/* Conjugation Tables */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {presentRows.length > 0 && (
                  <div className="rounded-xl border border-slate-200 dark:border-[#232C3F] overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#F7F8FA] dark:bg-[#0B0F17] border-b border-slate-200 dark:border-[#232C3F]">
                      <h3 className="text-[13px] font-bold text-slate-900 dark:text-slate-100">
                        زمان حال (Präsens)
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full" dir="ltr">
                        <tbody className="divide-y divide-slate-100 dark:divide-[#232C3F]/70">
                          {presentRows.map(([pron, form]) => (
                            <tr
                              key={pron}
                              onClick={() => speakGerman(`${pron.split('/')[0]} ${form}`)}
                              className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                            >
                              <td className="px-3 sm:px-4 py-2.5 font-mono-num text-[12px] sm:text-[12.5px] text-slate-500 dark:text-slate-400 w-20 sm:w-28 whitespace-nowrap">
                                {pron}
                              </td>
                              <td className="px-3 sm:px-4 py-2.5 font-de text-[14px] sm:text-[14.5px] font-semibold text-slate-900 dark:text-slate-50">
                                {form}
                              </td>
                              <td className="px-3 py-2.5 text-right w-8 text-slate-400">
                                <Volume2 className="w-3.5 h-3.5 inline" />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {pastRows.length > 0 && (
                  <div className="rounded-xl border border-slate-200 dark:border-[#232C3F] overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#F7F8FA] dark:bg-[#0B0F17] border-b border-slate-200 dark:border-[#232C3F]">
                      <h3 className="text-[13px] font-bold text-slate-900 dark:text-slate-100">
                        گذشته ساده (Präteritum)
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full" dir="ltr">
                        <tbody className="divide-y divide-slate-100 dark:divide-[#232C3F]/70">
                          {pastRows.map(([pron, form]) => (
                            <tr
                              key={pron}
                              onClick={() => speakGerman(`${pron.split('/')[0]} ${form}`)}
                              className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                            >
                              <td className="px-3 sm:px-4 py-2.5 font-mono-num text-[12px] sm:text-[12.5px] text-slate-500 dark:text-slate-400 w-20 sm:w-28 whitespace-nowrap">
                                {pron}
                              </td>
                              <td className="px-3 sm:px-4 py-2.5 font-de text-[14px] sm:text-[14.5px] font-semibold text-slate-900 dark:text-slate-50">
                                {form}
                              </td>
                              <td className="px-3 py-2.5 text-right w-8 text-slate-400">
                                <Volume2 className="w-3.5 h-3.5 inline" />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {activeVerb.perfect && (
                <div className="rounded-xl border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400">
                      گذشته نقلی (Perfekt)
                    </p>
                    <p dir="ltr" className="font-de text-[16px] font-bold text-slate-900 dark:text-slate-50 mt-0.5 text-right">
                      {activeVerb.perfect}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakGerman(activeVerb.perfect!)}
                    className="w-9 h-9 rounded-lg flex items-center justify-center border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-[#2B4C7E] dark:text-[#6BA3FF]"
                    aria-label="تلفظ پرفکت"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Examples */}
              {Array.isArray(activeVerb.examples) && activeVerb.examples.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                    مثال‌های کاربردی با تحلیل کامل
                  </h3>
                  <div className="space-y-2.5">
                    {activeVerb.examples.map((ex, i) => (
                      <SentenceRow
                        key={ex.id || i}
                        sentence={ex}
                        index={i}
                        sourceLabel={`فعل ${activeVerb.infinitive}`}
                        book={book}
                        lesson={lesson}
                        onAnalyze={onAnalyze}
                        onOpenWord={onOpenWord}
                        onBookmark={onBookmark}
                      />
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
};
