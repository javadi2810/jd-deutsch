'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, AlertCircle, BookOpen } from 'lucide-react';
import type { BookData, GrammarItem, LessonData, SavedBookmarkItem, SentenceObj, WordItem } from '../types';
import { SentenceRow } from './SentenceRow';

interface GrammarViewProps {
  book: BookData | null;
  lesson: LessonData | null;
  grammarSeen: Record<string, boolean>;
  focusedGrammarId: string | null;
  onClearFocus: () => void;
  onToggleSeen: (key: string) => void;
  onAnalyze: (sentence: SentenceObj, sourceLabel?: string) => void;
  onOpenWord: (word: WordItem, lesson: LessonData) => void;
  onBookmark: (item: Omit<SavedBookmarkItem, 'key'>) => void;
}

export const GrammarView: React.FC<GrammarViewProps> = ({
  book,
  lesson,
  grammarSeen,
  focusedGrammarId,
  onClearFocus,
  onToggleSeen,
  onAnalyze,
  onOpenWord,
  onBookmark,
}) => {
  const list = useMemo(() => {
    const raw = [...(lesson?.grammar || [])];
    return raw.sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99));
  }, [lesson]);

  const [selectedId, setSelectedId] = useState<string | null>(
    focusedGrammarId || list[0]?.id || null
  );

  useEffect(() => {
    if (focusedGrammarId && list.some((g) => g.id === focusedGrammarId)) {
      setSelectedId(focusedGrammarId);
      onClearFocus();
    } else if (!list.some((g) => g.id === selectedId)) {
      setSelectedId(list[0]?.id || null);
    }
  }, [focusedGrammarId, list, selectedId, onClearFocus]);

  if (!book || !lesson) return null;

  const activeGrammar: GrammarItem | null =
    list.find((g) => g.id === selectedId) || list[0] || null;

  const seenCount = list.filter((g) => grammarSeen[`${book.id}:${lesson.id}:${g.id}`]).length;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-bold text-slate-900 dark:text-slate-100">
            گرامر درس
          </h1>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {seenCount} از {list.length} مبحث مطالعه شده · مرتب‌شده بر اساس اولویت آموزشی
          </p>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-10 text-center text-[14px] text-slate-500 dark:text-slate-400">
          مبحث گرامری برای این درس ثبت نشده است.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Sidebar list */}
          <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] overflow-hidden divide-y divide-slate-100 dark:divide-[#232C3F]/70">
            {list.map((g, i) => {
              const seenKey = `${book.id}:${lesson.id}:${g.id}`;
              const seen = Boolean(grammarSeen[seenKey]);
              const active = activeGrammar?.id === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedId(g.id)}
                  className={`w-full px-4 py-3.5 text-right transition-colors flex items-start gap-3 ${
                    active
                      ? 'bg-[#2B4C7E]/[0.08] dark:bg-[#6BA3FF]/15'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <span className="mt-0.5 shrink-0">
                    {seen ? (
                      <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="w-4.5 h-4.5 text-slate-300 dark:text-slate-600" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold text-slate-900 dark:text-slate-100 leading-snug">
                      {g.title}
                    </p>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                      اولویت {g.priority ?? i + 1} · {g.rules?.length || 0} قانون · {g.examples?.length || 0} مثال
                    </p>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Detail panel */}
          {activeGrammar && (() => {
            const seenKey = `${book.id}:${lesson.id}:${activeGrammar.id}`;
            const isSeen = Boolean(grammarSeen[seenKey]);
            return (
              <section className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-5 sm:p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[#232C3F]">
                  <div className="space-y-1">
                    <p className="text-[12px] text-slate-500 dark:text-slate-400">
                      {lesson.title} · {activeGrammar.id}
                    </p>
                    <h2 className="text-[21px] font-bold text-slate-900 dark:text-slate-50 leading-snug">
                      {activeGrammar.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleSeen(seenKey)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-medium border transition-colors whitespace-nowrap ${
                      isSeen
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'border-slate-200 bg-[#F7F8FA] text-slate-700 hover:bg-slate-100 dark:border-[#232C3F] dark:bg-[#0B0F17] dark:text-slate-200'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {isSeen ? 'مطالعه شده' : 'علامت به‌عنوان مطالعه‌شده'}
                  </button>
                </div>

                {/* Explanation */}
                <div className="space-y-2">
                  <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-[#2B4C7E] dark:text-[#6BA3FF]" />
                    توضیح ساده
                  </h3>
                  <p className="text-[15px] leading-[1.9] text-slate-700 dark:text-slate-200 whitespace-pre-line">
                    {activeGrammar.explanation}
                  </p>
                </div>

                {/* Rules */}
                {Array.isArray(activeGrammar.rules) && activeGrammar.rules.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                      قواعد کلیدی
                    </h3>
                    <ol className="space-y-2">
                      {activeGrammar.rules.map((rule, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] px-4 py-3"
                        >
                          <span className="font-mono-num text-[12px] font-bold text-[#2B4C7E] dark:text-[#6BA3FF] pt-0.5 w-5 shrink-0">
                            {i + 1}.
                          </span>
                          <p className="text-[14px] leading-relaxed text-slate-800 dark:text-slate-200">
                            {rule}
                          </p>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* Common mistakes */}
                {Array.isArray(activeGrammar.commonMistakes) && activeGrammar.commonMistakes.length > 0 && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 p-4 space-y-2">
                    <h3 className="text-[14px] font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4" />
                      اشتباهات رایج
                    </h3>
                    <ul className="space-y-1.5 text-[13.5px] leading-relaxed text-amber-950 dark:text-amber-100 list-disc list-inside">
                      {activeGrammar.commonMistakes.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Examples */}
                {Array.isArray(activeGrammar.examples) && activeGrammar.examples.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                      مثال‌های تحلیل‌شده
                    </h3>
                    <div className="space-y-2.5">
                      {activeGrammar.examples.map((ex, i) => (
                        <SentenceRow
                          key={ex.id || i}
                          sentence={ex}
                          index={i}
                          sourceLabel={`گرامر: ${activeGrammar.title}`}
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
            );
          })()}
        </div>
      )}
    </div>
  );
};
