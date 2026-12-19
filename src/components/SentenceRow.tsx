'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Volume2, Bookmark, SearchCheck, Heart, Star, Flame, X, ArrowUpLeft } from 'lucide-react';
import type { BookData, LessonData, SavedBookmarkItem, SentenceObj, WordItem } from '../types';
import { cleanToken, findWordAnywhere, hasRichAnalysis } from '../lib/analyzer';
import { articleColorClass, speakGerman } from '../lib/audio';

interface SentenceRowProps {
  sentence: SentenceObj;
  index?: number;
  sourceLabel?: string;
  showFa?: boolean;
  book: BookData | null;
  lesson: LessonData | null;
  onAnalyze: (sentence: SentenceObj, sourceLabel?: string) => void;
  onOpenWord?: (word: WordItem, lesson: LessonData) => void;
  onBookmark?: (item: Omit<SavedBookmarkItem, 'key'>) => void;
  onToggleMark?: (mark: 'heart' | 'star' | 'fire') => void;
  compact?: boolean;
  hideBorder?: boolean;
}

export const SentenceRow: React.FC<SentenceRowProps> = ({
  sentence,
  index,
  sourceLabel,
  showFa = true,
  book,
  lesson,
  onAnalyze,
  onOpenWord,
  onBookmark,
  onToggleMark,
  compact = false,
  hideBorder = false,
}) => {
  const [popover, setPopover] = useState<{
    token: string;
    word: WordItem | null;
    wordLesson: LessonData | null;
    faHint?: string;
    roleHint?: string;
  } | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popover) return;
    const handleOutside = (e: MouseEvent) => {
      if (rowRef.current && !rowRef.current.contains(e.target as Node)) {
        setPopover(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [popover]);

  const tokens = String(sentence.de || '').split(/(\s+)/);
  const rich = hasRichAnalysis(sentence);

  const handleTokenClick = (raw: string) => {
    const cleaned = cleanToken(raw);
    if (!cleaned) return;
    speakGerman(cleaned);
    const dictHit = findWordAnywhere(cleaned, book, lesson);
    const wbwHit = (sentence.wordByWord || []).find(
      (w) => cleanToken(w.word).toLowerCase() === cleaned.toLowerCase()
    );
    setPopover({
      token: cleaned,
      word: dictHit?.word || null,
      wordLesson: dictHit?.lesson || null,
      faHint: wbwHit?.fa,
      roleHint: wbwHit?.role,
    });
  };

  return (
    <div
      ref={rowRef}
      className={`relative group ${
        hideBorder
          ? ''
          : compact
            ? 'py-2.5 border-b border-slate-100 dark:border-[#232C3F]/70 last:border-b-0'
            : 'py-3.5 px-4 rounded-xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926]'
      }`}
    >
      <div className="flex items-start gap-3">
        {typeof index === 'number' && (
          <span className="font-mono-num text-[12px] font-medium text-slate-400 dark:text-slate-500 pt-1 w-6 shrink-0 text-center">
            {index + 1}
          </span>
        )}

        <div className="flex-1 min-w-0">
          {/* German clickable sentence */}
          <p
            dir="ltr"
            className={`font-de text-left text-slate-900 dark:text-slate-50 leading-relaxed ${
              compact ? 'text-[14.5px] font-medium' : 'text-[16px] font-medium'
            }`}
          >
            {tokens.map((tok, i) => {
              if (/^\s+$/.test(tok)) return <React.Fragment key={i}>{tok}</React.Fragment>;
              const cleaned = cleanToken(tok);
              if (!cleaned) return <React.Fragment key={i}>{tok}</React.Fragment>;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleTokenClick(tok)}
                  className="inline rounded px-0.5 -mx-0.5 hover:bg-[#2B4C7E]/10 dark:hover:bg-[#6BA3FF]/20 hover:text-[#2B4C7E] dark:hover:text-[#6BA3FF] transition-colors cursor-pointer"
                >
                  {tok}
                </button>
              );
            })}
          </p>

          {/* Persian translation */}
          {showFa && sentence.fa && (
            <p
              className={`mt-1.5 text-slate-600 dark:text-slate-300 leading-relaxed ${
                compact ? 'text-[13px]' : 'text-[14px]'
              }`}
            >
              {sentence.fa}
            </p>
          )}

          {/* Action row */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <button
              type="button"
              onClick={() => speakGerman(sentence.de, sentence.audio)}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-600 dark:text-slate-400 hover:text-[#2B4C7E] dark:hover:text-[#6BA3FF] transition-colors whitespace-nowrap"
              title="پخش صوتی"
            >
              <Volume2 className="w-3.5 h-3.5" />
              شنیدن
            </button>

            <button
              type="button"
              onClick={() => onAnalyze(sentence, sourceLabel)}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2B4C7E] dark:text-[#6BA3FF] hover:underline transition-colors whitespace-nowrap"
            >
              <SearchCheck className="w-3.5 h-3.5" />
              {rich ? 'تحلیل کامل' : 'تحلیل جمله'}
            </button>

            {onBookmark && book && lesson && (
              <button
                type="button"
                onClick={() =>
                  onBookmark({
                    type: 'sentence',
                    refId: sentence.id,
                    bookId: book.id,
                    lessonId: lesson.id,
                    lessonTitle: lesson.title,
                    source: sourceLabel || 'جمله',
                    de: sentence.de,
                    fa: sentence.fa || '',
                  })
                }
                className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
                title="ذخیره در پوشه"
              >
                <Bookmark className="w-3.5 h-3.5" />
                ذخیره
              </button>
            )}

            {onToggleMark && (
              <div className="inline-flex items-center gap-1 mr-auto">
                <button
                  type="button"
                  onClick={() => onToggleMark('heart')}
                  className={`p-1 rounded transition-colors ${
                    sentence.heart
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-400 hover:text-rose-500'
                  }`}
                  title="علاقه‌مندی"
                  aria-label="نشان قلب"
                >
                  <Heart className="w-3.5 h-3.5" fill={sentence.heart ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleMark('star')}
                  className={`p-1 rounded transition-colors ${
                    sentence.star
                      ? 'text-amber-500 dark:text-amber-400'
                      : 'text-slate-400 hover:text-amber-500'
                  }`}
                  title="ستاره‌دار"
                  aria-label="نشان ستاره"
                >
                  <Star className="w-3.5 h-3.5" fill={sentence.star ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleMark('fire')}
                  className={`p-1 rounded transition-colors ${
                    sentence.fire
                      ? 'text-orange-600 dark:text-orange-400'
                      : 'text-slate-400 hover:text-orange-500'
                  }`}
                  title="نیاز به تمرین"
                  aria-label="نشان آتش"
                >
                  <Flame className="w-3.5 h-3.5" fill={sentence.fire ? 'currentColor' : 'none'} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Word Lookup Popover */}
      {popover && (
        <div className="mt-2.5 rounded-lg border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] p-3 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              {popover.word?.art && popover.word.art !== '–' && (
                <span className={`font-de text-[13px] font-bold ${articleColorClass(popover.word.art)}`}>
                  {popover.word.art}
                </span>
              )}
              <span dir="ltr" className="font-de text-[14.5px] font-bold text-slate-900 dark:text-slate-50">
                {popover.word ? popover.word.de : popover.token}
              </span>
              {popover.word?.plural && popover.word.plural !== '–' && (
                <span dir="ltr" className="font-de text-[12px] text-slate-500 dark:text-slate-400">
                  Pl. {popover.word.plural}
                </span>
              )}
            </div>

            <p className="text-[13px] text-slate-700 dark:text-slate-200">
              {popover.word?.fa || popover.faHint || 'در فرهنگ لغت این کتاب پیدا نشد.'}
            </p>

            {popover.roleHint && (
              <p dir="ltr" className="text-[11px] text-slate-500 dark:text-slate-400 text-left">
                {popover.roleHint}
              </p>
            )}

            {popover.word && popover.wordLesson && onOpenWord && (
              <button
                type="button"
                onClick={() => {
                  onOpenWord(popover.word!, popover.wordLesson!);
                  setPopover(null);
                }}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2B4C7E] dark:text-[#6BA3FF] hover:underline pt-1"
              >
                مشاهده کارت کامل لغت
                <ArrowUpLeft className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setPopover(null)}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
            aria-label="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
