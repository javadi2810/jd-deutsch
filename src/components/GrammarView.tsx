'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  AlertCircle,
  BookOpen,
  Sparkles,
  Plus,
  ImagePlus,
  Loader2,
  X,
  Trash2,
  Send,
} from 'lucide-react';
import type { BookData, GrammarItem, LessonData, SavedBookmarkItem, SentenceObj, WordItem } from '../types';
import { SentenceRow } from './SentenceRow';
import { uid } from '../lib/audio';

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
  onAddGrammar?: (items: GrammarItem[]) => void;
  onDeleteGrammar?: (id: string) => void;
  aiStyle?: 'beginner' | 'balanced' | 'advanced';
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
  onAddGrammar,
  onDeleteGrammar,
  aiStyle,
}) => {
  const list = useMemo(() => {
    const raw = [...(lesson?.grammar || [])];
    return raw.sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99));
  }, [lesson]);

  const [selectedId, setSelectedId] = useState<string | null>(
    focusedGrammarId || list[0]?.id || null
  );

  // Builder state
  const [builderMode, setBuilderMode] = useState<'none' | 'ai' | 'manual'>('none');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>('image/jpeg');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [draftItems, setDraftItems] = useState<GrammarItem[]>([]);
  const [refineMsg, setRefineMsg] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Manual form state
  const [manTitle, setManTitle] = useState('');
  const [manExplanation, setManExplanation] = useState('');
  const [manRules, setManRules] = useState('');
  const [manExamples, setManExamples] = useState('');
  const [manMistakes, setManMistakes] = useState('');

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

  const handleImageSelect = (file: File | null) => {
    if (!file) return;
    setAiError('');
    setImageMime(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const runAiGrammar = async (editInstruction?: string) => {
    if (!editInstruction && !topic.trim() && !notes.trim() && !imagePreview) {
      setAiError('لطفاً موضوع گرامر، یادداشت یا عکس صفحه کتاب را وارد کنید.');
      return;
    }
    setAiError('');
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai-grammar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim() || undefined,
          notes: notes.trim() || undefined,
          imageBase64: !editInstruction ? imagePreview || undefined : undefined,
          imageMimeType: imageMime,
          level: book.level || 'A1.2',
          lessonTitle: lesson.title,
          existingGrammar: editInstruction ? draftItems : undefined,
          editInstruction: editInstruction || undefined,
          aiStyle,
        }),
      });
      const data = (await res.json()) as { grammarItems?: GrammarItem[]; error?: string };
      if (!res.ok || !Array.isArray(data.grammarItems) || data.grammarItems.length === 0) {
        throw new Error(data.error || 'خطا در ساخت گرامر با هوش مصنوعی.');
      }
      setDraftItems(data.grammarItems);
      if (editInstruction) setRefineMsg('');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'خطا در ارتباط با هوش مصنوعی.');
    } finally {
      setAiLoading(false);
    }
  };

  const saveDraftItems = () => {
    if (!draftItems.length || !onAddGrammar) return;
    onAddGrammar(draftItems);
    setSelectedId(draftItems[0].id);
    setDraftItems([]);
    setTopic('');
    setNotes('');
    setImagePreview(null);
    setRefineMsg('');
    setBuilderMode('none');
  };

  const handleManualSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manTitle.trim() || !manExplanation.trim() || !onAddGrammar) return;
    const item: GrammarItem = {
      id: `g-man-${uid()}`,
      title: manTitle.trim(),
      priority: list.length + 1,
      explanation: manExplanation.trim(),
      rules: manRules.split('\n').map((l) => l.trim()).filter(Boolean),
      commonMistakes: manMistakes.split('\n').map((l) => l.trim()).filter(Boolean),
      examples: manExamples
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line, i) => {
          const [de, fa] = line.split('|').map((s) => s.trim());
          return { id: `g-ex-${uid()}-${i}`, de: de || line, fa: fa || '' };
        }),
    };
    onAddGrammar([item]);
    setSelectedId(item.id);
    setManTitle('');
    setManExplanation('');
    setManRules('');
    setManExamples('');
    setManMistakes('');
    setBuilderMode('none');
  };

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

        {onAddGrammar && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBuilderMode(builderMode === 'ai' ? 'none' : 'ai')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              ساخت گرامر با هوش مصنوعی / عکس
            </button>
            <button
              type="button"
              onClick={() => setBuilderMode(builderMode === 'manual' ? 'none' : 'manual')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              افزودن دستی
            </button>
          </div>
        )}
      </div>

      {/* === AI / PHOTO GRAMMAR BUILDER === */}
      {builderMode === 'ai' && (
        <div className="rounded-2xl border border-indigo-500/35 bg-white dark:bg-[#131926] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                تولید هوشمند درسنامه گرامری از متن یا عکس کتاب
              </h2>
              <p className="text-[12px] text-slate-500 mt-0.5">
                موضوع گرامر را بنویسید یا از صفحه کتاب عکس بگیرید تا توضیح ساده، قواعد، اشتباهات رایج و مثال‌ها ساخته شود.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBuilderMode('none')}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="موضوع گرامر (مثلاً: حروف اضافه مکانی با Dativ)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-[13.5px]"
            />
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageSelect(e.target.files?.[0] || null)}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-indigo-400 bg-indigo-500/8 text-indigo-700 dark:text-indigo-300 text-[13px] font-bold cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                {imagePreview ? 'تغییر عکس صفحه کتاب' : 'آپلود عکس از صفحه کتاب'}
              </button>
              {imagePreview && (
                <button
                  type="button"
                  onClick={() => setImagePreview(null)}
                  className="p-2.5 rounded-xl border border-rose-500/30 text-rose-500 cursor-pointer"
                  title="حذف عکس"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {imagePreview && (
            <img
              src={imagePreview}
              alt="پیش‌نمایش عکس گرامر"
              className="max-h-48 rounded-xl border border-slate-200 dark:border-slate-700 object-contain"
            />
          )}

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="توضیح یا نکته دلخواه شما (اختیاری)..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-[13px]"
          />

          {aiError && <p className="text-[12.5px] font-semibold text-rose-500">{aiError}</p>}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void runAiGrammar()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[13px] disabled:opacity-50 cursor-pointer"
            >
              {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              تولید پیش‌نویس گرامر
            </button>
          </div>

          {/* Preview + Conversational Refinement */}
          {draftItems.length > 0 && (
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-4 space-y-4">
              {draftItems.map((d) => (
                <div key={d.id} className="space-y-2 border-b border-emerald-500/20 last:border-b-0 pb-3 last:pb-0">
                  <h3 className="text-[16px] font-extrabold text-slate-900 dark:text-white">{d.title}</h3>
                  <p className="text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-line">
                    {d.explanation}
                  </p>
                  {d.rules.length > 0 && (
                    <ul className="list-disc list-inside text-[12.5px] text-slate-600 dark:text-slate-300 space-y-1">
                      {d.rules.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[11.5px] font-bold text-emerald-600">
                    {d.examples.length} مثال تحلیل‌شده · {d.commonMistakes?.length || 0} اشتباه رایج
                  </p>
                </div>
              ))}

              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-emerald-500/20">
                <input
                  type="text"
                  value={refineMsg}
                  onChange={(e) => setRefineMsg(e.target.value)}
                  placeholder="درخواست اصلاح (مثلاً: ساده‌تر توضیح بده / دو مثال بیشتر اضافه کن)"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0F17] text-[12.5px]"
                />
                <button
                  type="button"
                  disabled={aiLoading || !refineMsg.trim()}
                  onClick={() => void runAiGrammar(refineMsg)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-indigo-500/40 text-indigo-600 dark:text-indigo-300 text-[12.5px] font-bold disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  اصلاح با هوش مصنوعی
                </button>
                <button
                  type="button"
                  onClick={saveDraftItems}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-extrabold cursor-pointer"
                >
                  ذخیره در درس
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* === MANUAL GRAMMAR BUILDER === */}
      {builderMode === 'manual' && (
        <form
          onSubmit={handleManualSave}
          className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">افزودن دستی نکته گرامری</h2>
            <button type="button" onClick={() => setBuilderMode('none')} className="text-slate-400 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <input
            type="text"
            required
            value={manTitle}
            onChange={(e) => setManTitle(e.target.value)}
            placeholder="عنوان مبحث گرامری"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-[13px]"
          />
          <textarea
            rows={3}
            required
            value={manExplanation}
            onChange={(e) => setManExplanation(e.target.value)}
            placeholder="توضیح ساده فارسی..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-[13px]"
          />
          <textarea
            rows={2}
            value={manRules}
            onChange={(e) => setManRules(e.target.value)}
            placeholder="قواعد کلیدی (هر خط یک قاعده)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-[13px]"
          />
          <textarea
            rows={2}
            value={manExamples}
            onChange={(e) => setManExamples(e.target.value)}
            placeholder="مثال‌ها (هر خط: جمله آلمانی | ترجمه فارسی)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-[13px]"
          />
          <textarea
            rows={2}
            value={manMistakes}
            onChange={(e) => setManMistakes(e.target.value)}
            placeholder="اشتباهات رایج (هر خط یک مورد — اختیاری)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-[13px]"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBuilderMode('none')} className="px-3 py-1.5 text-[13px] text-slate-500 cursor-pointer">
              انصراف
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-[13px] font-bold cursor-pointer">
              ذخیره نکته گرامری
            </button>
          </div>
        </form>
      )}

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
                  className={`w-full px-4 py-3.5 text-right transition-colors flex items-start gap-3 cursor-pointer ${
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

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleSeen(seenKey)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                        isSeen
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'border-slate-200 bg-[#F7F8FA] text-slate-700 hover:bg-slate-100 dark:border-[#232C3F] dark:bg-[#0B0F17] dark:text-slate-200'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {isSeen ? 'مطالعه شده' : 'علامت به‌عنوان مطالعه‌شده'}
                    </button>
                    {onDeleteGrammar && (
                      <button
                        type="button"
                        onClick={() => onDeleteGrammar(activeGrammar.id)}
                        title="حذف این نکته گرامری"
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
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
