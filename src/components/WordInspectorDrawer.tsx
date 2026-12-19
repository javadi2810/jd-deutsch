'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Volume2,
  Heart,
  Star,
  Flame,
  Bookmark,
  Trash2,
  AlertCircle,
  BookMarked,
  Video,
  Headphones,
  ExternalLink,
  Link2,
  Pencil,
  ArrowRight,
} from 'lucide-react';
import type { BookData, LessonData, SavedBookmarkItem, SentenceObj, WordItem } from '../types';
import {
  articleColorClass,
  articleSoftBgClass,
  formatPluralDisplay,
  isNounArticle,
  speakGerman,
} from '../lib/audio';
import { SentenceRow } from './SentenceRow';

interface WordInspectorDrawerProps {
  word: WordItem | null;
  book: BookData | null;
  lesson: LessonData | null;
  onClose: () => void;
  onToggleMark: (wordId: string, lessonId: string, mark: 'heart' | 'star' | 'fire') => void;
  onDeleteWord: (wordId: string, lessonId: string) => void;
  onUpdateWord?: (wordId: string, lessonId: string, patch: Partial<WordItem>) => void;
  onUpdateWordAudio?: (wordId: string, lessonId: string, audioUrl: string) => void;
  onBookmark: (item: Omit<SavedBookmarkItem, 'key'>) => void;
  onAnalyze: (sentence: SentenceObj, sourceLabel?: string) => void;
  onOpenWord: (word: WordItem, lesson: LessonData) => void;
}

const STATUS_LABEL: Record<string, string> = {
  new: 'جدید',
  learning: 'در حال یادگیری',
  bad: 'نیاز به تکرار',
  medium: 'متوسط',
  good: 'خوب',
  mastered: 'مسلط',
};

export const WordInspectorDrawer: React.FC<WordInspectorDrawerProps> = ({
  word,
  book,
  lesson,
  onClose,
  onToggleMark,
  onDeleteWord,
  onUpdateWord,
  onUpdateWordAudio,
  onBookmark,
  onAnalyze,
  onOpenWord,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingWord, setEditingWord] = useState(false);
  const [draftArt, setDraftArt] = useState(word?.art || '–');
  const [draftPlural, setDraftPlural] = useState(word?.plural && word.plural !== '–' ? word.plural : '');
  const [draftFa, setDraftFa] = useState(word?.fa || '');
  const [draftNote, setDraftNote] = useState(word?.note || '');
  const [draftAudio, setDraftAudio] = useState(word?.audioUrl || '');

  useEffect(() => {
    setConfirmDelete(false);
    setEditingWord(false);
    setDraftArt(word?.art || '–');
    setDraftPlural(word?.plural && word.plural !== '–' ? word.plural : '');
    setDraftFa(word?.fa || '');
    setDraftNote(word?.note || '');
    setDraftAudio(word?.audioUrl || '');
  }, [word?.id, word?.art, word?.plural, word?.fa, word?.note, word?.audioUrl]);

  useEffect(() => {
    if (!word) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [word, onClose]);

  if (!word || !lesson) return null;

  const fullWord = word.art && word.art !== '–' ? `${word.art} ${word.de}` : word.de;
  const srs = word.srs || { box: 1, nextReview: Date.now(), correctCount: 0, wrongCount: 0, streak: 0 };
  const notesList = [
    ...(word.note ? [word.note] : []),
    ...(Array.isArray(word.notes) ? word.notes : []),
  ].filter(Boolean);
  const formsEntries = word.forms ? Object.entries(word.forms).filter(([, v]) => v) : [];
  const nextReviewLabel = srs.nextReview
    ? new Date(srs.nextReview).toLocaleDateString('fa-IR')
    : 'امروز';

  const mainExObj: SentenceObj | null = word.ex
    ? {
        id: `${word.id}-ex`,
        de: word.ex,
        fa: word.exMean || '',
        audio: word.exAudio,
        ...(word.exAnalysis || {}),
      }
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="جزئیات کامل لغت"
    >
      <div
        className="relative w-full max-w-xl h-full bg-white dark:bg-[#131926] border-r border-slate-200 dark:border-[#232C3F] shadow-2xl flex flex-col animate-drawer-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-5 sm:py-4 border-b border-slate-200 dark:border-[#232C3F] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 h-9 rounded-xl text-[12px] font-bold border border-slate-200 dark:border-[#232C3F] bg-slate-50 dark:bg-[#0B0F17] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              aria-label="بازگشت"
            >
              <ArrowRight className="w-4 h-4" />
              <span>بازگشت</span>
            </button>
            <div className="min-w-0">
              <h2 className="text-[14.5px] sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                جزئیات کامل لغت
              </h2>
              <p className="text-[11px] sm:text-[12px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {[lesson.title, word.category, word.difficulty].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-3 py-3 sm:px-5 sm:py-5 space-y-4 sm:space-y-6">
          {/* Hero Word Card */}
          <section className="rounded-xl border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] p-3.5 sm:p-5">
            {word.image && (
              <img
                src={word.image}
                alt={word.de}
                className="w-full h-44 object-cover rounded-lg mb-4 border border-slate-200 dark:border-[#232C3F]"
              />
            )}

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0" dir="ltr">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  {word.art && word.art !== '–' && (
                    <span
                      className={`font-de text-[17px] font-bold px-2 py-0.5 rounded-md ${articleSoftBgClass(word.art)}`}
                    >
                      {word.art}
                    </span>
                  )}
                  <h3 className="font-de text-[26px] font-bold text-slate-900 dark:text-slate-50 tracking-tight break-words">
                    {word.de}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-2.5">
                  {(() => {
                    const pluralText = formatPluralDisplay(word.plural);
                    if (pluralText) {
                      return (
                        <button
                          type="button"
                          dir="rtl"
                          onClick={() => speakGerman(pluralText)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[13px] font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 cursor-pointer"
                          title="شنیدن حالت جمع"
                        >
                          <span className="text-[11.5px] opacity-80">جمع:</span>
                          <span dir="ltr" className="font-de font-bold">{pluralText}</span>
                          <Volume2 className="w-3.5 h-3.5 opacity-80" />
                        </button>
                      );
                    }
                    if (isNounArticle(word.art)) {
                      return (
                        <span dir="rtl" className="inline-flex items-center px-2.5 py-1 rounded-xl text-[12px] bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          بدون جمع ثبت‌شده (می‌توانید ویرایش کنید)
                        </span>
                      );
                    }
                    return null;
                  })()}
                  {word.ipa && (
                    <span className="font-mono-num text-[13px] text-slate-500 dark:text-slate-400">
                      /{word.ipa.replace(/^\/|\/$/g, '')}/
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => speakGerman(word.speak || fullWord, word.audioUrl)}
                className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#2B4C7E] text-white hover:bg-[#1e3a63] dark:bg-[#6BA3FF] dark:text-slate-950 dark:hover:bg-[#8bb8ff] transition-colors shrink-0"
                aria-label="پخش تلفظ لغت"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            <p className="mt-4 pt-4 border-t border-slate-200/80 dark:border-[#232C3F] text-[19px] font-semibold text-slate-900 dark:text-slate-100">
              {word.fa}
            </p>

            {/* Quick actions */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleMark(word.id, lesson.id, 'heart')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors ${
                  word.heart
                    ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#232C3F] dark:bg-[#131926] dark:text-slate-300'
                }`}
              >
                <Heart className="w-3.5 h-3.5" fill={word.heart ? 'currentColor' : 'none'} />
                علاقه‌مندی
              </button>
              <button
                type="button"
                onClick={() => onToggleMark(word.id, lesson.id, 'star')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors ${
                  word.star
                    ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#232C3F] dark:bg-[#131926] dark:text-slate-300'
                }`}
              >
                <Star className="w-3.5 h-3.5" fill={word.star ? 'currentColor' : 'none'} />
                مهم
              </button>
              <button
                type="button"
                onClick={() => onToggleMark(word.id, lesson.id, 'fire')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors ${
                  word.fire
                    ? 'border-orange-300 bg-orange-50 text-orange-700 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#232C3F] dark:bg-[#131926] dark:text-slate-300'
                }`}
              >
                <Flame className="w-3.5 h-3.5" fill={word.fire ? 'currentColor' : 'none'} />
                تمرین بیشتر
              </button>
              {book && (
                <button
                  type="button"
                  onClick={() =>
                    onBookmark({
                      type: 'word',
                      refId: word.id,
                      bookId: book.id,
                      lessonId: lesson.id,
                      lessonTitle: lesson.title,
                      source: 'لغت',
                      de: word.de,
                      fa: word.fa,
                      art: word.art,
                      plural: word.plural,
                      ex: word.ex,
                      exMean: word.exMean,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#232C3F] dark:bg-[#131926] dark:text-slate-200 transition-colors"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  ذخیره در پوشه
                </button>
              )}
            </div>

            {(onUpdateWord || onUpdateWordAudio) && (
              <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800/80">
                {!editingWord ? (
                  <button
                    type="button"
                    onClick={() => setEditingWord(true)}
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    ویرایش لغت (افزودن یا اصلاح حالت جمع، معنی، یادداشت و لینک صوتی)
                  </button>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const cleanedAudio = draftAudio.trim();
                      if (onUpdateWord) {
                        onUpdateWord(word.id, lesson.id, {
                          art: draftArt || '–',
                          plural: draftPlural.trim() || '–',
                          fa: draftFa.trim() || word.fa,
                          note: draftNote.trim() || undefined,
                          audioUrl: cleanedAudio || undefined,
                        });
                      } else if (onUpdateWordAudio) {
                        onUpdateWordAudio(word.id, lesson.id, cleanedAudio);
                      }
                      setEditingWord(false);
                    }}
                    className="space-y-2.5 pt-1"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={draftArt}
                        onChange={(e) => setDraftArt(e.target.value)}
                        className="px-3 py-2 rounded-lg text-[13px] font-de border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white"
                      >
                        <option value="der">der</option>
                        <option value="die">die</option>
                        <option value="das">das</option>
                        <option value="–">بدون آرتیکل</option>
                      </select>
                      <input
                        type="text"
                        dir="ltr"
                        value={draftPlural}
                        onChange={(e) => setDraftPlural(e.target.value)}
                        placeholder="حالت جمع (مثل Bahnhöfe)"
                        className="sm:col-span-2 px-3 py-2 rounded-lg text-[13px] font-de border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white"
                      />
                    </div>
                    <input
                      type="text"
                      value={draftFa}
                      onChange={(e) => setDraftFa(e.target.value)}
                      placeholder="معنی فارسی"
                      className="w-full px-3 py-2 rounded-lg text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      placeholder="یادداشت شخصی (اختیاری)"
                      className="w-full px-3 py-2 rounded-lg text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white"
                    />
                    <div className="flex items-center gap-2">
                      <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="url"
                        dir="ltr"
                        value={draftAudio}
                        onChange={(e) => setDraftAudio(e.target.value)}
                        placeholder="لینک فایل صوتی MP3 (اختیاری)"
                        className="flex-1 px-3 py-2 rounded-lg text-[12.5px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingWord(false)}
                        className="px-3 py-1.5 text-[12px] text-slate-500 cursor-pointer"
                      >
                        انصراف
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-lg text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                      >
                        ذخیره تغییرات
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </section>

          {/* SRS Stats */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-lg border border-slate-200 dark:border-[#232C3F] px-3 py-2.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">وضعیت</p>
              <p className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {STATUS_LABEL[word.status] || word.status}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#232C3F] px-3 py-2.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">جعبه SRS</p>
              <p className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                {srs.box} از 5
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#232C3F] px-3 py-2.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">صحیح / غلط</p>
              <p className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                {srs.correctCount || 0} / {srs.wrongCount || 0}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#232C3F] px-3 py-2.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">مرور بعدی</p>
              <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                {nextReviewLabel}
              </p>
            </div>
          </section>

          {/* Tags */}
          {Array.isArray(word.tags) && word.tags.length > 0 && (
            <section className="space-y-1.5">
              <h4 className="text-[13px] font-bold text-slate-900 dark:text-slate-100">برچسب‌ها</h4>
              <p className="text-[13px] text-slate-600 dark:text-slate-300">
                {word.tags.join(' · ')}
              </p>
            </section>
          )}

          {/* Main Example */}
          {mainExObj && (
            <section className="space-y-2.5">
              <h4 className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100">
                مثال اصلی
              </h4>
              <SentenceRow
                sentence={mainExObj}
                sourceLabel={`مثال ${word.de}`}
                book={book}
                lesson={lesson}
                onAnalyze={onAnalyze}
                onOpenWord={onOpenWord}
                onBookmark={onBookmark}
              />
            </section>
          )}

          {/* Extra Examples */}
          {Array.isArray(word.extraExamples) && word.extraExamples.length > 0 && (
            <section className="space-y-2.5">
              <h4 className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100">
                مثال‌های تکمیلی
              </h4>
              <div className="space-y-2">
                {word.extraExamples.map((ex, i) => (
                  <SentenceRow
                    key={ex.id || i}
                    sentence={ex}
                    index={i}
                    sourceLabel={`مثال تکمیلی ${word.de}`}
                    book={book}
                    lesson={lesson}
                    onAnalyze={onAnalyze}
                    onOpenWord={onOpenWord}
                    onBookmark={onBookmark}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Context Examples */}
          {Array.isArray(word.contextExamples) && word.contextExamples.length > 0 && (
            <section className="space-y-2.5">
              <h4 className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100">
                مثال در بافت واقعی
              </h4>
              <div className="space-y-2">
                {word.contextExamples.map((ex, i) => (
                  <SentenceRow
                    key={ex.id || i}
                    sentence={ex}
                    index={i}
                    sourceLabel={`مثال بافتی ${word.de}`}
                    book={book}
                    lesson={lesson}
                    onAnalyze={onAnalyze}
                    onOpenWord={onOpenWord}
                    onBookmark={onBookmark}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Forms */}
          {formsEntries.length > 0 && (
            <section className="space-y-2.5">
              <h4 className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100">
                اشکال و صرف واژه
              </h4>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {formsEntries.map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded-lg border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <dt dir="ltr" className="text-[12px] text-slate-500 dark:text-slate-400">
                      {k}
                    </dt>
                    <dd
                      dir="ltr"
                      className={`font-de text-[13.5px] font-semibold ${articleColorClass(
                        typeof v === 'string' ? v.split(' ')[0] : ''
                      )}`}
                    >
                      <button
                        type="button"
                        onClick={() => speakGerman(String(v))}
                        className="hover:underline"
                      >
                        {String(v)}
                      </button>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* Notes */}
          {notesList.length > 0 && (
            <section className="space-y-2">
              <h4 className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <BookMarked className="w-4 h-4 text-[#2B4C7E] dark:text-[#6BA3FF]" />
                نکات آموزشی
              </h4>
              <ul className="space-y-1.5 text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-300 list-disc list-inside">
                {notesList.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Collocations, Synonyms, Related */}
          {Array.isArray(word.collocations) && word.collocations.length > 0 && (
            <section className="space-y-2">
              <h4 className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100">
                هم‌نشین‌ها و ترکیب‌های رایج
              </h4>
              <ul className="space-y-1.5">
                {word.collocations.map((col, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-[#232C3F] px-3 py-2 text-[13.5px]"
                  >
                    <span dir="ltr" className="font-de font-medium text-slate-800 dark:text-slate-200">
                      {col}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakGerman(col)}
                      className="text-slate-400 hover:text-[#2B4C7E] dark:hover:text-[#6BA3FF] shrink-0"
                      aria-label="تلفظ"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(Array.isArray(word.synonyms) && word.synonyms.length > 0) ||
          (Array.isArray(word.related) && word.related.length > 0) ? (
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {Array.isArray(word.synonyms) && word.synonyms.length > 0 && (
                <div>
                  <h4 className="text-[13px] font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                    مترادف‌ها
                  </h4>
                  <p dir="ltr" className="font-de text-[13.5px] text-slate-700 dark:text-slate-300 text-left">
                    {word.synonyms.join(' · ')}
                  </p>
                </div>
              )}
              {Array.isArray(word.related) && word.related.length > 0 && (
                <div>
                  <h4 className="text-[13px] font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                    واژه‌های مرتبط
                  </h4>
                  <p dir="ltr" className="font-de text-[13.5px] text-slate-700 dark:text-slate-300 text-left">
                    {word.related.join(' · ')}
                  </p>
                </div>
              )}
            </section>
          ) : null}

          {/* Common Mistakes */}
          {Array.isArray(word.commonMistakes) && word.commonMistakes.length > 0 && (
            <section className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 p-4 space-y-2">
              <h4 className="text-[13.5px] font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" />
                اشتباهات رایج
              </h4>
              <ul className="space-y-1.5 text-[13px] leading-relaxed text-amber-950 dark:text-amber-100 list-disc list-inside">
                {word.commonMistakes.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Attached media */}
          {((Array.isArray(word.videos) && word.videos.length > 0) ||
            (Array.isArray(word.audios) && word.audios.length > 0)) && (
            <section className="space-y-2.5">
              <h4 className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100">
                رسانه‌های پیوست‌شده
              </h4>
              <div className="space-y-2">
                {(word.videos || []).map((v, i) => (
                  <a
                    key={`v-${i}`}
                    href={v.url || '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-[#232C3F] px-3 py-2 text-[13px] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Video className="w-4 h-4 text-[#2B4C7E] dark:text-[#6BA3FF] shrink-0" />
                      {v.title || 'ویدیوی آموزشی'}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </a>
                ))}
                {(word.audios || []).map((a, i) => (
                  <a
                    key={`a-${i}`}
                    href={a.url || '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-[#232C3F] px-3 py-2 text-[13px] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Headphones className="w-4 h-4 text-[#2B4C7E] dark:text-[#6BA3FF] shrink-0" />
                      {a.title || 'فایل صوتی'}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] shrink-0">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              حذف لغت
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onDeleteWord(word.id, lesson.id);
                  onClose();
                }}
                className="px-3 py-1 rounded-lg text-[12px] font-semibold bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap"
              >
                تأیید حذف
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1 rounded-lg text-[12px] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                انصراف
              </button>
            </div>
          )}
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
