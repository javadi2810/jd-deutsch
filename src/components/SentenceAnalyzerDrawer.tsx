import React, { useEffect } from 'react';
import {
  X,
  Volume2,
  Bookmark,
  BookOpen,
  ArrowUpLeft,
  Sparkles,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import type {
  BookData,
  GrammarItem,
  LessonData,
  SavedBookmarkItem,
  SentenceObj,
  SentenceStructure,
} from '../types';
import { findGrammarHit, resolveSentenceAnalysis } from '../lib/analyzer';
import { inferWbwType, speakGerman, wbwCardAccent } from '../lib/audio';

interface SentenceAnalyzerDrawerProps {
  sentence: SentenceObj | null;
  sourceLabel?: string;
  book: BookData | null;
  lesson: LessonData | null;
  onClose: () => void;
  onOpenGrammar: (grammar: GrammarItem, lesson: LessonData) => void;
  onBookmark: (item: Omit<SavedBookmarkItem, 'key'>) => void;
  onLookupWord?: (token: string) => void;
}

const WBW_TYPE_LABEL: Record<string, string> = {
  verb: 'فعل',
  noun: 'اسم',
  prep: 'حرف اضافه',
  pronoun: 'ضمیر',
  article: 'حرف تعریف',
  prefix: 'پیشوند',
  conj: 'حرف ربط',
  adj: 'صفت / قید',
  other: 'سایر',
};

function renderStructure(structure: string | SentenceStructure | null | undefined) {
  if (!structure) return null;
  if (typeof structure === 'string') {
    return (
      <div
        dir="ltr"
        className="font-mono-num text-[13px] leading-relaxed text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#232C3F] rounded-lg px-3.5 py-2.5 overflow-x-auto"
      >
        {structure}
      </div>
    );
  }
  const rows: Array<{ label: string; value?: string }> = [
    { label: 'نوع جمله', value: structure.type },
    { label: 'فاعل (Subjekt)', value: structure.subject },
    { label: 'فعل (Verb)', value: structure.verb },
    { label: 'مفعول / متمم', value: structure.object },
    { label: 'ترتیب اجزا', value: structure.wordOrder },
  ].filter((r) => r.value && String(r.value).trim());

  if (!rows.length) return null;
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#232C3F] rounded-lg p-3.5">
      {rows.map((r) => (
        <div key={r.label} className="min-w-0">
          <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{r.label}</dt>
          <dd dir="ltr" className="font-de text-[13px] font-medium text-slate-800 dark:text-slate-100 mt-0.5 text-right break-words">
            {r.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export const SentenceAnalyzerDrawer: React.FC<SentenceAnalyzerDrawerProps> = ({
  sentence,
  sourceLabel,
  book,
  lesson,
  onClose,
  onOpenGrammar,
  onBookmark,
  onLookupWord,
}) => {
  useEffect(() => {
    if (!sentence) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sentence, onClose]);

  if (!sentence) return null;

  const { analysis, isCurated, ownerLesson } = resolveSentenceAnalysis(
    sentence.de,
    sentence,
    book,
    lesson
  );
  const wbw = analysis.wordByWord || [];
  const grammarPoints = analysis.grammarPoints || [];
  const usedTypes = Array.from(new Set(wbw.map((item) => inferWbwType(item))));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="تحلیل کامل جمله"
    >
      <div
        className="relative w-full max-w-2xl h-full bg-white dark:bg-[#131926] border-r border-slate-200 dark:border-[#232C3F] shadow-2xl flex flex-col animate-drawer-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-[#232C3F] shrink-0">
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold text-slate-900 dark:text-slate-100 truncate">
              تحلیل کلمه‌به‌کلمه جمله
            </h2>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {[
                sourceLabel,
                analysis.grammarLevel ? `سطح ${analysis.grammarLevel}` : null,
                analysis.lessonIntroduced || ownerLesson?.title || null,
                isCurated ? 'تحلیل دقیق کتاب' : 'تحلیل هوشمند خودکار',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Sentence Display */}
          <section className="rounded-xl border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <p
                dir="ltr"
                className="font-de text-[19px] sm:text-[21px] font-semibold leading-relaxed text-slate-900 dark:text-slate-50 flex-1 text-left"
              >
                {sentence.de}
              </p>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => speakGerman(sentence.de, sentence.audio)}
                  className="w-9 h-9 rounded-lg flex items-center justify-center border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-[#2B4C7E] dark:text-[#6BA3FF] hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  title="پخش صوتی"
                  aria-label="پخش صوتی جمله"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => speakGerman(sentence.de, sentence.audio, 0.72)}
                  className="px-2.5 h-9 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  title="پخش آهسته"
                >
                  آهسته
                </button>
                {book && lesson && (
                  <button
                    type="button"
                    onClick={() =>
                      onBookmark({
                        type: 'sentence',
                        refId: sentence.id,
                        bookId: book.id,
                        lessonId: ownerLesson?.id || lesson.id,
                        lessonTitle: ownerLesson?.title || lesson.title,
                        source: sourceLabel || 'جمله',
                        de: sentence.de,
                        fa: sentence.fa || '',
                      })
                    }
                    className="w-9 h-9 rounded-lg flex items-center justify-center border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-slate-600 dark:text-slate-300 hover:text-[#2B4C7E] dark:hover:text-[#6BA3FF] hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    title="ذخیره در پوشه"
                    aria-label="ذخیره جمله در پوشه"
                  >
                    <Bookmark className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {sentence.fa && (
              <p className="mt-3 pt-3 border-t border-slate-200/80 dark:border-[#232C3F] text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
                {sentence.fa}
              </p>
            )}
          </section>

          {/* Word-by-word cards */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#2B4C7E] dark:text-[#6BA3FF]" />
                <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                  تجزیه کلمه‌به‌کلمه
                </h3>
                <span className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                  ({wbw.length} واژه)
                </span>
              </div>
              {usedTypes.length > 0 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {usedTypes.map((t) => WBW_TYPE_LABEL[t] || t).join(' · ')}
                </p>
              )}
            </div>

            {wbw.length === 0 ? (
              <p className="text-[13px] text-slate-500 dark:text-slate-400 py-4">
                اطلاعات کلمه‌به‌کلمه برای این جمله ثبت نشده است.
              </p>
            ) : (
              <div
                dir="ltr"
                className="grid grid-cols-2 sm:grid-cols-3 gap-2.5"
              >
                {wbw.map((item, idx) => {
                  const type = inferWbwType(item);
                  const metaLine = [
                    item.role || WBW_TYPE_LABEL[type],
                    item.article || null,
                    item.case || null,
                    item.form || null,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <div
                      key={`${item.word}-${idx}`}
                      className={`group rounded-lg border p-3 transition-colors flex flex-col justify-between gap-2 ${wbwCardAccent(type)}`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => speakGerman(item.word)}
                          className="font-de text-[15px] font-semibold text-slate-900 dark:text-slate-50 hover:text-[#2B4C7E] dark:hover:text-[#6BA3FF] text-left break-words transition-colors"
                          title="شنیدن تلفظ"
                        >
                          {item.word}
                        </button>
                        <button
                          type="button"
                          onClick={() => speakGerman(item.word)}
                          className="opacity-50 group-hover:opacity-100 text-slate-600 dark:text-slate-300 shrink-0 mt-0.5 transition-opacity"
                          aria-label={`تلفظ ${item.word}`}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1 text-right" dir="rtl">
                        <p className="text-[13px] font-medium text-slate-800 dark:text-slate-200 leading-snug">
                          {item.fa || '—'}
                        </p>
                        {metaLine && (
                          <p
                            dir="ltr"
                            className="text-[10.5px] leading-snug text-slate-600 dark:text-slate-400 text-left break-words"
                          >
                            {metaLine}
                          </p>
                        )}
                      </div>

                      {onLookupWord && (
                        <button
                          type="button"
                          onClick={() => onLookupWord(item.word)}
                          className="text-[11px] font-medium text-[#2B4C7E] dark:text-[#6BA3FF] hover:underline text-right mt-0.5"
                          dir="rtl"
                        >
                          جستجو در لغات
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Structure */}
          {analysis.structure && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#2B4C7E] dark:text-[#6BA3FF]" />
                <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                  ساختار نحوی جمله
                </h3>
              </div>
              {renderStructure(analysis.structure)}
            </section>
          )}

          {/* Grammar Points */}
          {grammarPoints.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#2B4C7E] dark:text-[#6BA3FF]" />
                <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                  نکات گرامری مرتبط
                </h3>
              </div>
              <div className="space-y-2">
                {grammarPoints.map((gp, idx) => {
                  const hit = findGrammarHit(gp, book, ownerLesson || lesson);
                  if (hit) {
                    return (
                      <button
                        key={`${gp}-${idx}`}
                        type="button"
                        onClick={() => {
                          onOpenGrammar(hit.grammar, hit.lesson);
                          onClose();
                        }}
                        className="w-full flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#0B0F17] hover:border-[#2B4C7E]/50 dark:hover:border-[#6BA3FF]/50 px-3.5 py-3 text-right transition-colors group"
                      >
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {hit.grammar.title}
                          </p>
                          <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {hit.lesson.title} · {gp}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#2B4C7E] dark:text-[#6BA3FF] shrink-0 whitespace-nowrap">
                          باز کردن درس
                          <ArrowUpLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                        </span>
                      </button>
                    );
                  }
                  return (
                    <div
                      key={`${gp}-${idx}`}
                      className="flex items-start gap-2.5 rounded-lg border border-slate-200 dark:border-[#232C3F] bg-slate-50 dark:bg-[#0B0F17] px-3.5 py-2.5 text-[13px] text-slate-700 dark:text-slate-300"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#2B4C7E] dark:text-[#6BA3FF] shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{gp}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] shrink-0">
          <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
            روی هر کلمه کلیک کنید تا تلفظ آن پخش شود.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-[13px] font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors whitespace-nowrap"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
};
