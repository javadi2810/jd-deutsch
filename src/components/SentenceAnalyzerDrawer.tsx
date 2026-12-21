'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Volume2,
  Bookmark,
  BookOpen,
  ArrowUpLeft,
  Sparkles,
  CheckCircle2,
  Layers,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Scale,
  Languages,
  Lightbulb,
  FolderPlus,
  Send,
  ArrowRight,
  ChevronDown,
} from 'lucide-react';
import type {
  BookData,
  GrammarItem,
  LessonData,
  RichSentenceAnalysis,
  SavedBookmarkItem,
  SentenceObj,
  SentenceStructure,
} from '../types';
import { findGrammarHit, normDe, resolveSentenceAnalysis } from '../lib/analyzer';
import { inferWbwType, speakGerman, wbwCardAccent } from '../lib/audio';
import { idbGet, idbSet } from '../lib/idb';

interface SentenceAnalyzerDrawerProps {
  sentence: SentenceObj | null;
  sourceLabel?: string;
  book: BookData | null;
  lesson: LessonData | null;
  onClose: () => void;
  onOpenGrammar: (grammar: GrammarItem, lesson: LessonData) => void;
  onBookmark: (item: Omit<SavedBookmarkItem, 'key'>) => void;
  onLookupWord?: (token: string) => void;
  onAnalyzeSentence?: (sentence: SentenceObj, sourceLabel?: string) => void;
  aiAutoAnalyze?: boolean;
}

const memoryAnalysisCache = new Map<string, RichSentenceAnalysis>();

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

const CASE_BADGE_STYLE: Record<string, string> = {
  nominativ: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
  akkusativ: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
  dativ: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  genitiv: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25',
};

function caseBadgeClass(caseName: string): string {
  const k = caseName.toLowerCase();
  if (k.includes('nom')) return CASE_BADGE_STYLE.nominativ;
  if (k.includes('akk')) return CASE_BADGE_STYLE.akkusativ;
  if (k.includes('dat')) return CASE_BADGE_STYLE.dativ;
  if (k.includes('gen')) return CASE_BADGE_STYLE.genitiv;
  return 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/25';
}

function renderStructure(structure: string | SentenceStructure | null | undefined) {
  if (!structure) return null;
  if (typeof structure === 'string') {
    return (
      <div
        dir="ltr"
        className="font-mono-num text-[13px] leading-relaxed text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#232C3F] rounded-xl px-3.5 py-2.5 overflow-x-auto"
      >
        {structure}
      </div>
    );
  }
  const rows: Array<{ label: string; value?: string; ltr?: boolean }> = [
    { label: 'نوع جمله', value: structure.type },
    { label: 'فاعل (Subjekt)', value: structure.subject, ltr: true },
    { label: 'فعل (Verb)', value: structure.verb, ltr: true },
    { label: 'جایگاه فعل', value: structure.verbPosition },
    { label: 'مفعول / متمم', value: structure.object, ltr: true },
    { label: 'قیدها و متمم‌های زمانی/مکانی', value: structure.modifiers, ltr: true },
  ].filter((r) => r.value && String(r.value).trim());

  return (
    <div className="space-y-3">
      {rows.length > 0 && (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-[#232C3F] rounded-xl p-3.5">
          {rows.map((r) => (
            <div key={r.label} className="min-w-0">
              <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{r.label}</dt>
              <dd
                dir={r.ltr ? 'ltr' : 'rtl'}
                className={`${r.ltr ? 'font-de text-left' : 'text-right'} text-[13px] font-semibold text-slate-800 dark:text-slate-100 mt-0.5 break-words`}
              >
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {structure.wordOrder && (
        <div
          dir="ltr"
          className="rounded-xl border border-indigo-500/20 bg-indigo-500/6 dark:bg-indigo-500/10 px-3.5 py-2.5 font-mono-num text-[12.5px] font-semibold text-indigo-800 dark:text-indigo-200 overflow-x-auto text-left"
        >
          {structure.wordOrder}
        </div>
      )}
      {Array.isArray(structure.clauses) && structure.clauses.length > 0 && (
        <div className="space-y-2">
          {structure.clauses.map((cl, i) => (
            <div
              key={`${cl.label}-${i}`}
              className="rounded-xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#0B0F17] p-3 space-y-1"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11.5px] font-bold text-indigo-600 dark:text-indigo-400">
                  {cl.label}
                </span>
                <span dir="ltr" className="font-de text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                  {cl.text}
                </span>
              </div>
              <p className="text-[12.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {cl.rule}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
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
  onAnalyzeSentence,
  aiAutoAnalyze = false,
}) => {
  const [aiAnalysis, setAiAnalysis] = useState<RichSentenceAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [customInput, setCustomInput] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const sentenceKey = sentence ? normDe(sentence.de) : '';

  const resolvedLocal = useMemo(() => {
    if (!sentence) return null;
    return resolveSentenceAnalysis(sentence.de, sentence, book, lesson);
  }, [sentence, book, lesson]);

  const ownerLesson = resolvedLocal?.ownerLesson || lesson;

  const { baseHits, bookGrammarContext } = useMemo(() => {
    if (!sentence || !book) {
      return {
        baseHits: [] as Array<{ refId: string; grammar: GrammarItem; lesson: LessonData }>,
        bookGrammarContext: [] as Array<{ id: string; title: string; explanation: string; rules: string[] }>,
      };
    }
    const rawIds: string[] = [];
    const pushIds = (arr?: string[]) => {
      if (!Array.isArray(arr)) return;
      for (const id of arr) {
        if (typeof id === 'string' && id.trim()) rawIds.push(id.trim());
      }
    };
    pushIds(resolvedLocal?.analysis.grammarPoints);
    pushIds(sentence.grammarPoints);

    const seenRef = new Set<string>();
    const seenGrammarId = new Set<string>();
    const hits: Array<{ refId: string; grammar: GrammarItem; lesson: LessonData }> = [];

    for (const gp of rawIds) {
      if (seenRef.has(gp)) continue;
      seenRef.add(gp);
      const hit = findGrammarHit(gp, book, ownerLesson || lesson);
      if (hit && !seenGrammarId.has(hit.grammar.id)) {
        seenGrammarId.add(hit.grammar.id);
        hits.push({ refId: gp, grammar: hit.grammar, lesson: hit.lesson });
      }
    }

    const ctx = hits.map((h) => ({
      id: h.grammar.id,
      title: h.grammar.title,
      explanation: h.grammar.explanation || '',
      rules: Array.isArray(h.grammar.rules) ? h.grammar.rules.slice(0, 4) : [],
    }));

    return {
      baseHits: hits,
      bookGrammarContext: ctx,
    };
  }, [sentence, book, ownerLesson, lesson, resolvedLocal]);

  const { matchedGrammarHits, unmatchedGrammarNotes } = useMemo(() => {
    if (!sentence) {
      return {
        matchedGrammarHits: [] as Array<{ refId: string; grammar: GrammarItem; lesson: LessonData }>,
        unmatchedGrammarNotes: [] as string[],
      };
    }
    const rawIds: string[] = [];
    const pushIds = (arr?: string[]) => {
      if (!Array.isArray(arr)) return;
      for (const id of arr) {
        if (typeof id === 'string' && id.trim()) rawIds.push(id.trim());
      }
    };
    pushIds(resolvedLocal?.analysis.grammarPoints);
    pushIds(sentence.grammarPoints);
    pushIds(aiAnalysis?.grammarPoints);

    const seenRef = new Set<string>();
    const seenGrammarId = new Set<string>();
    const hits: Array<{ refId: string; grammar: GrammarItem; lesson: LessonData }> = baseHits.slice();
    for (const h of baseHits) {
      seenRef.add(h.refId);
      seenGrammarId.add(h.grammar.id);
    }
    const unmatched: string[] = [];

    for (const gp of rawIds) {
      if (seenRef.has(gp)) continue;
      seenRef.add(gp);
      const hit = book ? findGrammarHit(gp, book, ownerLesson || lesson) : null;
      if (hit) {
        if (!seenGrammarId.has(hit.grammar.id)) {
          seenGrammarId.add(hit.grammar.id);
          hits.push({ refId: gp, grammar: hit.grammar, lesson: hit.lesson });
        }
      } else {
        unmatched.push(gp);
      }
    }

    return {
      matchedGrammarHits: hits,
      unmatchedGrammarNotes: unmatched,
    };
  }, [sentence, book, ownerLesson, lesson, resolvedLocal, aiAnalysis?.grammarPoints, baseHits]);

  const runAiAnalysis = useCallback(
    async (target: SentenceObj, forceRefresh = false) => {
      const key = normDe(target.de);
      if (!key) return;

      const cacheSuffix = bookGrammarContext.length > 0 ? 'ctx' : 'plain';
      const memKey = `v3:${key}:${cacheSuffix}`;
      const idbKey = `ai-analysis:v3:${key}:${cacheSuffix}`;

      if (abortRef.current) abortRef.current.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setAiError(null);

      if (!forceRefresh) {
        const mem = memoryAnalysisCache.get(memKey);
        if (mem) {
          setAiAnalysis(mem);
          setAiLoading(false);
          return;
        }
        const stored = await idbGet<RichSentenceAnalysis>(idbKey);
        if (stored && !ctrl.signal.aborted) {
          memoryAnalysisCache.set(memKey, stored);
          setAiAnalysis(stored);
          setAiLoading(false);
          return;
        }
      }

      if (ctrl.signal.aborted) return;
      setAiLoading(true);

      try {
        const res = await fetch('/api/analyze-sentence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sentence: target.de,
            persianHint: target.fa || '',
            level: book?.level || '',
            sourceLabel: sourceLabel || '',
            bookGrammarContext,
          }),
          signal: ctrl.signal,
        });
        const data = (await res.json().catch(() => null)) as {
          analysis?: RichSentenceAnalysis;
          error?: string;
        } | null;

        if (!res.ok || !data?.analysis) {
          throw new Error(data?.error || 'دریافت تحلیل کامل انجام نشد.');
        }
        if (ctrl.signal.aborted) return;
        memoryAnalysisCache.set(memKey, data.analysis);
        void idbSet(idbKey, data.analysis);
        setAiAnalysis(data.analysis);
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setAiError(err instanceof Error ? err.message : 'خطا در برقراری ارتباط با سرویس تحلیل.');
      } finally {
        if (!ctrl.signal.aborted) setAiLoading(false);
      }
    },
    [book?.level, sourceLabel, bookGrammarContext]
  );

  const hasCuratedJson = Boolean(
    (resolvedLocal?.analysis.wordByWord && resolvedLocal.analysis.wordByWord.length > 0) ||
      resolvedLocal?.analysis.structure ||
      (resolvedLocal?.analysis.grammarPoints && resolvedLocal.analysis.grammarPoints.length > 0)
  );

  useEffect(() => {
    if (!sentence) {
      setAiAnalysis(null);
      setAiError(null);
      setAiLoading(false);
      return;
    }
    setAiAnalysis(null);
    setAiError(null);
    // Instant JSON-first mode: if curated JSON exists, show it IMMEDIATELY (0ms)!
    // Check memory/IDB cache automatically; only hit live AI automatically when no JSON exists OR user enabled aiAutoAnalyze.
    if (!hasCuratedJson || aiAutoAnalyze) {
      void runAiAnalysis(sentence, false);
    } else {
      const key = normDe(sentence.de);
      const cacheSuffix = bookGrammarContext.length > 0 ? 'ctx' : 'plain';
      const memKey = `v3:${key}:${cacheSuffix}`;
      const mem = memoryAnalysisCache.get(memKey);
      if (mem) {
        setAiAnalysis(mem);
      } else {
        void idbGet<RichSentenceAnalysis>(`ai-analysis:v3:${key}:${cacheSuffix}`).then((stored) => {
          if (stored) {
            memoryAnalysisCache.set(memKey, stored);
            setAiAnalysis(stored);
          }
        });
      }
      setAiLoading(false);
    }
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [sentenceKey, sentence, hasCuratedJson, aiAutoAnalyze, runAiAnalysis, bookGrammarContext.length]);

  useEffect(() => {
    if (!sentence) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sentence, onClose]);

  if (!sentence || !resolvedLocal) return null;

  const activeAnalysis: RichSentenceAnalysis = aiAnalysis || resolvedLocal.analysis;
  const wbw = activeAnalysis.wordByWord || [];
  const verbList = activeAnalysis.verbAnalysis || [];
  const caseList = activeAnalysis.caseBreakdown || [];
  const contractions = activeAnalysis.contractions || [];
  const walkthrough = activeAnalysis.stepByStepWalkthrough || [];
  const grammarDetails = activeAnalysis.grammarDetails || [];
  const commonMistakes = activeAnalysis.commonMistakes || [];
  const similarExamples = activeAnalysis.similarExamples || [];
  const usedTypes = Array.from(new Set(wbw.map((item) => inferWbwType(item))));

  const renderInlineGrammarCard = (
    hit: { refId: string; grammar: GrammarItem; lesson: LessonData },
    compact = false
  ) => {
    const g = hit.grammar;
    const rules = Array.isArray(g.rules) ? g.rules.filter(Boolean) : [];
    const examples = Array.isArray(g.examples) ? g.examples.filter((ex) => ex?.de) : [];
    const mistakes = Array.isArray(g.commonMistakes) ? g.commonMistakes.filter(Boolean) : [];

    return (
      <div
        key={g.id}
        className={`rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#0B0F17] ${
          compact ? 'p-3.5' : 'p-4'
        } space-y-3`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <h4 className="text-[14px] font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
              {g.title}
            </h4>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
              {hit.lesson.title}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onOpenGrammar(g, hit.lesson);
              onClose();
            }}
            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer pt-0.5"
          >
            صفحه کامل
            <ArrowUpLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {g.explanation && (
          <p className="text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-line">
            {g.explanation}
          </p>
        )}

        {rules.length > 0 && (
          <ul className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-[#232C3F]/70">
            {rules.map((r, idx) => (
              <li
                key={idx}
                className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-200 flex items-start gap-2"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0 mt-2" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        )}

        {examples.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-[#232C3F]/70">
            <p className="text-[11.5px] font-bold text-slate-500 dark:text-slate-400">
              مثال‌های این قاعده
            </p>
            <div className="space-y-1.5">
              {examples.map((ex, idx) => (
                <div
                  key={`${g.id}-ex-${idx}`}
                  className="rounded-xl border border-slate-200/80 dark:border-[#232C3F] bg-slate-50/80 dark:bg-[#131926] px-3 py-2 flex items-start justify-between gap-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p
                      dir="ltr"
                      className="font-de text-[13.5px] font-semibold text-slate-900 dark:text-slate-50 text-left"
                    >
                      {ex.de}
                    </p>
                    {ex.fa && (
                      <p className="text-[12.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        {ex.fa}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => speakGerman(ex.de, ex.audio)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-500 cursor-pointer"
                      title="پخش صوتی"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    {onAnalyzeSentence && normDe(ex.de) !== sentenceKey && (
                      <button
                        type="button"
                        onClick={() => onAnalyzeSentence(ex, g.title)}
                        className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline px-1.5 cursor-pointer"
                      >
                        تحلیل
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {mistakes.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-[#232C3F]/70">
            <p className="text-[11.5px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              نکات و اشتباهات رایج
            </p>
            <ul className="space-y-1">
              {mistakes.map((m, idx) => (
                <li
                  key={idx}
                  className="text-[12.5px] leading-relaxed text-amber-900 dark:text-amber-200/90 bg-amber-500/8 border border-amber-500/20 rounded-xl px-3 py-1.5"
                >
                  {m}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customInput.trim();
    if (!cleaned || !onAnalyzeSentence) return;
    setCustomInput('');
    onAnalyzeSentence(
      { id: `custom-${Date.now()}`, de: cleaned, fa: '' },
      'تحلیل جمله دلخواه'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="تحلیل کامل جمله"
    >
      <div
        className="relative w-full max-w-3xl h-full bg-white dark:bg-[#131926] border-r border-slate-200 dark:border-[#232C3F] shadow-2xl flex flex-col animate-drawer-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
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
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-[14.5px] sm:text-[16px] font-bold text-slate-900 dark:text-slate-100 truncate">
                  تحلیل کامل جمله
                </h2>
                {activeAnalysis.grammarLevel && (
                  <span className="font-de text-[10.5px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20">
                    {activeAnalysis.grammarLevel}
                  </span>
                )}
                {activeAnalysis.isAiAnalyzed && (
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                    <Sparkles className="w-3 h-3" />
                    آموزش از صفر
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {[
                  sourceLabel,
                  activeAnalysis.sentenceType || null,
                  ownerLesson?.title || null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void runAiAnalysis(sentence, true)}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 h-9 rounded-lg text-[11.5px] font-semibold border border-slate-200 dark:border-[#232C3F] bg-slate-50 dark:bg-[#0B0F17] text-slate-700 dark:text-slate-200 hover:border-indigo-400 disabled:opacity-50 cursor-pointer"
              title="تحلیل مجدد و عمیق‌تر"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">تحلیل مجدد</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="بستن"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Optional Quick Input to analyze ANY sentence */}
        {onAnalyzeSentence && (
          <form
            onSubmit={handleCustomSubmit}
            className="px-3 py-2 sm:px-5 sm:py-2.5 border-b border-slate-200/80 dark:border-[#232C3F] bg-slate-50/70 dark:bg-[#0d1224] flex items-center gap-1.5 sm:gap-2 shrink-0"
          >
            <input
              type="text"
              dir="ltr"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="هر جمله آلمانی دیگری را اینجا بچسبانید تا کامل تحلیل شود..."
              className="flex-1 min-w-0 px-2.5 sm:px-3 py-1.5 rounded-lg text-[12.5px] sm:text-[13px] font-de border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/35"
            />
            <button
              type="submit"
              disabled={!customInput.trim()}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-45 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              تحلیل
            </button>
          </form>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-3 py-3 sm:px-5 sm:py-5 space-y-4 sm:space-y-6">
          {/* Sentence Display & Translations */}
          <section className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] p-3 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <p
                dir="ltr"
                className="font-de text-[19px] sm:text-[22px] font-bold leading-relaxed text-slate-900 dark:text-slate-50 flex-1 text-left"
              >
                {sentence.de}
              </p>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => speakGerman(sentence.de, sentence.audio)}
                  className="w-9 h-9 rounded-lg flex items-center justify-center border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-indigo-600 dark:text-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="پخش صوتی"
                  aria-label="پخش صوتی جمله"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => speakGerman(sentence.de, sentence.audio, 0.72)}
                  className="px-2.5 h-9 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                  title="پخش آهسته"
                >
                  آهسته
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onBookmark({
                      type: 'sentence',
                      refId: sentence.id,
                      bookId: book?.id || 'custom',
                      lessonId: ownerLesson?.id || lesson?.id || 'custom',
                      lessonTitle: ownerLesson?.title || lesson?.title || 'تحلیل جمله',
                      source: sourceLabel || 'جمله',
                      de: sentence.de,
                      fa: activeAnalysis.naturalFa || sentence.fa || '',
                    })
                  }
                  className="w-9 h-9 rounded-lg flex items-center justify-center border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="ذخیره در پوشه"
                  aria-label="ذخیره جمله در پوشه"
                >
                  <Bookmark className="w-4 h-4" />
                </button>
              </div>
            </div>

            {(activeAnalysis.naturalFa || sentence.fa) && (
              <div className="pt-3 border-t border-slate-200/80 dark:border-[#232C3F] space-y-1.5">
                <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  ترجمه روان فارسی
                </p>
                <p className="text-[15.5px] font-semibold leading-relaxed text-slate-900 dark:text-slate-100">
                  {activeAnalysis.naturalFa || sentence.fa}
                </p>
                {activeAnalysis.literalFa && (
                  <p className="text-[13px] text-slate-600 dark:text-slate-400 pt-1">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      ترجمه تحت‌اللفظی:{' '}
                    </span>
                    {activeAnalysis.literalFa}
                  </p>
                )}
              </div>
            )}

            {activeAnalysis.summaryFa && (
              <div className="rounded-xl bg-indigo-500/8 dark:bg-indigo-500/12 border border-indigo-500/15 px-3.5 py-2.5 text-[13px] leading-relaxed text-slate-700 dark:text-slate-200">
                {activeAnalysis.summaryFa}
              </div>
            )}
          </section>

          {/* Instant JSON badge + On-demand AI deep explanation trigger */}
          {!aiAnalysis && !aiLoading && hasCuratedJson && (
            <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/6 dark:bg-indigo-500/10 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="space-y-0.5 min-w-0">
                <p className="text-[12.5px] sm:text-[13px] font-bold text-indigo-800 dark:text-indigo-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  تحلیل فوری از داده‌های JSON کتاب نمایش داده شد
                </p>
                <p className="text-[11.5px] text-slate-600 dark:text-slate-300">
                  برای توضیح قدم‌به‌قدم و مثال‌های بیشتر (انگار از صفر آموزش می‌بینی)، روی دکمه هوش مصنوعی بزن.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void runAiAnalysis(sentence, false)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                توضیح عمیق با هوش مصنوعی
              </button>
            </div>
          )}

          {/* Inline Book Grammar Notes right under the sentence when AI lessons haven't been loaded yet */}
          {!aiLoading && grammarDetails.length === 0 && (matchedGrammarHits.length > 0 || unmatchedGrammarNotes.length > 0) && (
            <section className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="text-[14.5px] font-extrabold text-slate-900 dark:text-slate-100">
                    نکات گرامری همین جمله
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => void runAiAnalysis(sentence, false)}
                  className="inline-flex items-center gap-1 text-[11.5px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  توضیح ساده‌تر با هوش مصنوعی
                </button>
              </div>
              <div className="space-y-3">
                {matchedGrammarHits.map((hit) => renderInlineGrammarCard(hit))}
                {unmatchedGrammarNotes.map((note, idx) => (
                  <div
                    key={`${note}-${idx}`}
                    className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-[#232C3F] bg-slate-50 dark:bg-[#0B0F17] px-3.5 py-2.5 text-[13px] text-slate-700 dark:text-slate-300"
                  >
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{note}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* AI Loading / Error Banner */}
          {aiLoading && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/8 px-3.5 py-3.5 sm:px-4 sm:py-4 flex items-center gap-3 text-[13px] sm:text-[13.5px] text-indigo-800 dark:text-indigo-200">
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                <div className="space-y-0.5">
                  <p className="font-bold">در حال نوشتن آموزش ساده و کامل جمله از صفر...</p>
                  <p className="text-[11.5px] sm:text-[12px] opacity-85">
                    {bookGrammarContext.length > 0
                      ? `هم‌زمان ${bookGrammarContext.length} نکته گرامری مرتبط از درس کتاب هم باز و از صفر آموزش داده می‌شود.`
                      : 'ساخت جمله قدم‌به‌قدم، رمزگشایی کلمات ترکیبی، دلیل همه‌ی تغییرات و توضیح روان همه‌ی نکات گرامری در حال آماده شدن است.'}
                  </p>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-slate-50/70 dark:bg-[#0B0F17] p-4 space-y-2.5 animate-pulse">
                <div className="h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-full rounded bg-slate-200/80 dark:bg-slate-800/80" />
                <div className="h-3 w-5/6 rounded bg-slate-200/80 dark:bg-slate-800/80" />
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2">
                  <div className="h-16 rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
                  <div className="h-16 rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
                  <div className="h-16 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 hidden sm:block" />
                </div>
              </div>
            </div>
          )}

          {aiError && !aiLoading && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-3 text-[13px] text-amber-800 dark:text-amber-200">
              <span className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span className="break-words">{aiError}</span>
              </span>
              <button
                type="button"
                onClick={() => void runAiAnalysis(sentence, true)}
                className="px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 font-bold text-[12px] shrink-0 cursor-pointer"
              >
                تلاش مجدد
              </button>
            </div>
          )}

          {/* Step-by-step plain-Persian walkthrough */}
          {walkthrough.length > 0 && (
            <section className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 dark:bg-emerald-500/8 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-slate-100">
                  قدم‌به‌قدم: این جمله دقیقاً چطور ساخته شده؟
                </h3>
              </div>
              <ol className="space-y-2.5">
                {walkthrough.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl bg-white/85 dark:bg-[#0B0F17]/90 border border-emerald-500/15 px-3.5 py-2.5"
                  >
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-mono-num text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <p className="text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-100">
                      {step}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* Contractions / Fused words (e.g. ins = in + das) */}
          {contractions.length > 0 && (
            <section className="rounded-2xl border border-violet-500/25 bg-violet-500/6 dark:bg-violet-500/10 p-4 space-y-2.5">
              <h3 className="text-[14px] font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                کلمات ترکیبی و چسبیده (رمزگشایی کامل)
              </h3>
              <div className="space-y-2">
                {contractions.map((ct, idx) => (
                  <div
                    key={`${ct.combined}-${idx}`}
                    className="rounded-xl bg-white/85 dark:bg-[#0B0F17]/90 border border-violet-500/20 px-3.5 py-2.5 space-y-1"
                  >
                    <p dir="ltr" className="font-de text-[14.5px] font-extrabold text-violet-700 dark:text-violet-300 text-left">
                      {ct.combined} <span className="text-slate-400 font-normal">=</span> {ct.parts}
                    </p>
                    <p className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-200">
                      {ct.why}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Word-by-word cards */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                  تجزیه کامل کلمه‌به‌کلمه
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
              <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {wbw.map((item, idx) => {
                  const type = inferWbwType(item);
                  const metaParts = [
                    item.role || WBW_TYPE_LABEL[type],
                    item.tense || null,
                    item.form || null,
                  ].filter(Boolean);

                  return (
                    <div
                      key={`${item.word}-${idx}`}
                      className={`group rounded-xl border p-3 transition-colors flex flex-col justify-between gap-2 ${wbwCardAccent(type)}`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => speakGerman(item.word)}
                            className="font-de text-[15.5px] font-bold text-slate-900 dark:text-slate-50 hover:text-indigo-600 dark:hover:text-indigo-300 text-left break-words cursor-pointer"
                            title="شنیدن تلفظ"
                          >
                            {item.word}
                          </button>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => speakGerman(item.word)}
                              className="p-1 text-slate-500 hover:text-indigo-500 cursor-pointer"
                              aria-label={`تلفظ ${item.word}`}
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onBookmark({
                                  type: 'word',
                                  refId: `wbw-${item.lemma || item.word}`,
                                  bookId: book?.id || 'custom',
                                  lessonId: ownerLesson?.id || lesson?.id || 'custom',
                                  lessonTitle: ownerLesson?.title || lesson?.title || 'تحلیل جمله',
                                  source: sourceLabel || 'تحلیل جمله',
                                  de: item.lemma || item.word,
                                  fa: item.fa || '',
                                  art: item.article || '–',
                                  plural: item.plural || '–',
                                })
                              }
                              className="p-1 text-slate-400 hover:text-indigo-500 cursor-pointer"
                              title="ذخیره در پوشه شخصی"
                            >
                              <FolderPlus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {(item.lemma || item.article || item.plural) && (
                          <p className="font-de text-[11px] text-slate-500 dark:text-slate-400 text-left break-words">
                            {[
                              item.article ? `${item.article} ${item.lemma || item.word}` : item.lemma && item.lemma !== item.word ? `ریشه: ${item.lemma}` : null,
                              item.plural ? `Pl: ${item.plural}` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1 text-right" dir="rtl">
                        <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100 leading-snug">
                          {item.fa || '—'}
                        </p>
                        {metaParts.length > 0 && (
                          <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-400 break-words">
                            {metaParts.join(' · ')}
                          </p>
                        )}
                        {item.case && (
                          <span
                            dir="ltr"
                            className={`inline-block font-de text-[10.5px] font-bold px-1.5 py-0.5 rounded border ${caseBadgeClass(item.case)}`}
                          >
                            {item.case}
                          </span>
                        )}
                        {item.note && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
                            {item.note}
                          </p>
                        )}
                      </div>

                      {onLookupWord && (
                        <button
                          type="button"
                          onClick={() => onLookupWord(item.lemma || item.word)}
                          className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline text-right cursor-pointer"
                          dir="rtl"
                        >
                          جستجو در لغات درس
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Verb Analysis */}
          {verbList.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Languages className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                  تحلیل دقیق افعال
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {verbList.map((v, idx) => (
                  <div
                    key={`${v.infinitive}-${idx}`}
                    className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 dark:bg-indigo-500/8 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2" dir="ltr">
                      <span className="font-de text-[14.5px] font-bold text-slate-900 dark:text-white">
                        {v.conjugated} → <span className="text-indigo-600 dark:text-indigo-300">{v.infinitive}</span>
                      </span>
                      <span className="font-de text-[11px] font-semibold px-2 py-0.5 rounded bg-white/80 dark:bg-slate-900/60 text-indigo-700 dark:text-indigo-300">
                        {v.tense}
                      </span>
                    </div>
                    {v.meaningFa && (
                      <p className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">
                        {v.meaningFa}
                      </p>
                    )}
                    <p className="text-[11.5px] text-slate-600 dark:text-slate-400">
                      {[
                        v.person,
                        v.mood,
                        v.isSeparable ? `فعل جداشدنی (پیشوند: ${v.prefix || '—'})` : null,
                        v.auxiliary ? `کمکی: ${v.auxiliary}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {v.positionRule && (
                      <p className="text-[12px] text-slate-700 dark:text-slate-300 leading-relaxed pt-1 border-t border-indigo-500/15">
                        {v.positionRule}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Case Breakdown */}
          {caseList.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                  بررسی حالت‌های دستوری (Kasus)
                </h3>
              </div>
              <div className="space-y-2">
                {caseList.map((c, idx) => (
                  <div
                    key={`${c.phrase}-${idx}`}
                    className="rounded-xl border border-slate-200 dark:border-[#232C3F] bg-slate-50 dark:bg-[#0B0F17] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span dir="ltr" className="font-de text-[13.5px] font-bold text-slate-900 dark:text-white">
                          {c.phrase}
                        </span>
                        <span
                          dir="ltr"
                          className={`font-de text-[11px] font-bold px-2 py-0.5 rounded border ${caseBadgeClass(c.caseName)}`}
                        >
                          {c.caseName}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        {c.reason}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Structure */}
          {activeAnalysis.structure && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                  ساختار نحوی و ترتیب کلمات
                </h3>
              </div>
              {renderStructure(activeAnalysis.structure)}
            </section>
          )}

          {/* Rich Beginner-Friendly Grammar Mini-Lessons */}
          {grammarDetails.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-[15.5px] font-extrabold text-slate-900 dark:text-slate-100">
                  آموزش ساده و کامل همه‌ی نکات گرامری این جمله (از صفرِ صفر)
                </h3>
              </div>
              <div className="space-y-3.5">
                {grammarDetails.map((gd, idx) => (
                  <div
                    key={`${gd.title}-${idx}`}
                    className="rounded-2xl border border-indigo-500/20 bg-white dark:bg-[#0B0F17] p-4 sm:p-5 space-y-3 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-[14.5px] font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-indigo-600 text-white font-mono-num text-[12px] ml-2">
                          {idx + 1}
                        </span>
                        {gd.title.replace(/^[\d۰-۹٠-٩]+\s*[.)\-–:]\s*/, '')}
                      </h4>
                      {gd.level && (
                        <span className="font-de text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 shrink-0">
                          {gd.level}
                        </span>
                      )}
                    </div>

                    {gd.whatIsIt && (
                      <div className="rounded-xl bg-sky-500/7 dark:bg-sky-500/10 border border-sky-500/20 px-3.5 py-2.5 space-y-1">
                        <p className="text-[11.5px] font-extrabold text-sky-700 dark:text-sky-300">
                          اصلاً این موضوع چی هست؟
                        </p>
                        <p className="text-[13px] text-slate-800 dark:text-slate-100 leading-relaxed">
                          {gd.whatIsIt}
                        </p>
                      </div>
                    )}

                    {gd.howItWorksHere && (
                      <div className="rounded-xl bg-emerald-500/7 dark:bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2.5 space-y-1">
                        <p className="text-[11.5px] font-extrabold text-emerald-700 dark:text-emerald-300">
                          توی همین جمله دقیقاً چیکار کرده؟
                        </p>
                        <p className="text-[13px] text-slate-800 dark:text-slate-100 leading-relaxed">
                          {gd.howItWorksHere}
                        </p>
                      </div>
                    )}

                    <p className="text-[13.5px] text-slate-700 dark:text-slate-200 leading-relaxed">
                      {gd.explanation}
                    </p>

                    {gd.formula && (
                      <div
                        dir="ltr"
                        className="font-mono-num text-[12.5px] font-bold text-indigo-800 dark:text-indigo-200 bg-indigo-500/10 border border-indigo-500/20 rounded-xl px-3.5 py-2 text-left overflow-x-auto"
                      >
                        {gd.formula}
                      </div>
                    )}

                    {gd.miniExample && gd.miniExample.de && (
                      <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-[#131a30] border border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-[11px] font-semibold text-slate-400">
                            یک مثال ساده دیگر برای جا افتادن:
                          </p>
                          <p dir="ltr" className="font-de text-[13.5px] font-bold text-slate-900 dark:text-white text-left">
                            {gd.miniExample.de}
                          </p>
                          <p className="text-[12.5px] text-slate-600 dark:text-slate-300">
                            {gd.miniExample.fa}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => speakGerman(gd.miniExample!.de)}
                          className="p-2 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer shrink-0"
                          title="شنیدن مثال"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {gd.rule && (
                      <p className="text-[12.5px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                        قاعده طلایی: {gd.rule}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Inline AI fill prompt when sentence has NO grammar notes in JSON and NO AI grammar details yet */}
          {!aiLoading && grammarDetails.length === 0 && matchedGrammarHits.length === 0 && unmatchedGrammarNotes.length === 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-slate-50 dark:bg-[#0B0F17] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  نکات گرامری همین جمله
                </h3>
                <p className="text-[12.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  برای این جمله هنوز نکته گرامری در فایل کتاب ثبت نشده است. می‌توانید همین‌جا با هوش مصنوعی کاملش کنید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void runAiAnalysis(sentence, true)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                تکمیل با هوش مصنوعی
              </button>
            </section>
          )}

          {/* Common Mistakes */}
          {commonMistakes.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                  اشتباهات رایج فارسی‌زبانان
                </h3>
              </div>
              <ul className="space-y-2">
                {commonMistakes.map((m, idx) => (
                  <li
                    key={idx}
                    className="rounded-xl border border-amber-500/20 bg-amber-500/6 px-3.5 py-2.5 text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed"
                  >
                    {m}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Similar Examples */}
          {similarExamples.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-emerald-500" />
                <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                  مثال‌های مشابه با همین ساختار
                </h3>
              </div>
              <div className="space-y-2">
                {similarExamples.map((ex, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-[#232C3F] bg-slate-50 dark:bg-[#0B0F17] p-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <p dir="ltr" className="font-de text-[13.5px] font-semibold text-slate-900 dark:text-white text-left">
                        {ex.de}
                      </p>
                      <p className="text-[12.5px] text-slate-600 dark:text-slate-300">{ex.fa}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakGerman(ex.de)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-500 cursor-pointer"
                        title="تلفظ"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      {onAnalyzeSentence && (
                        <button
                          type="button"
                          onClick={() =>
                            onAnalyzeSentence(
                              { id: `sim-${Date.now()}-${idx}`, de: ex.de, fa: ex.fa },
                              'مثال مشابه'
                            )
                          }
                          className="text-[11.5px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline px-1.5 cursor-pointer"
                        >
                          تحلیل
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          {/* Collapsible full book grammar reference when AI mini-lessons are already displayed */}
          {!aiLoading && grammarDetails.length > 0 && (matchedGrammarHits.length > 0 || unmatchedGrammarNotes.length > 0) && (
            <details className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-slate-50/70 dark:bg-[#0B0F17] p-3.5">
              <summary className="flex items-center justify-between gap-2 text-[13px] font-bold text-slate-800 dark:text-slate-100 cursor-pointer list-none">
                <span className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  متن کامل نکته گرامری از کتاب ({matchedGrammarHits.length + unmatchedGrammarNotes.length})
                </span>
                <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
              </summary>
              <div className="pt-3 mt-3 border-t border-slate-200 dark:border-[#232C3F] space-y-3">
                {matchedGrammarHits.map((hit) => renderInlineGrammarCard(hit, true))}
                {unmatchedGrammarNotes.map((note, idx) => (
                  <div
                    key={`${note}-${idx}`}
                    className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] px-3.5 py-2.5 text-[13px] text-slate-700 dark:text-slate-300"
                  >
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{note}</span>
                  </div>
                ))}
              </div>
            </details>
          )}

          {/* Collapsible raw JSON analysis from book (keeps 100% of JSON capabilities accessible) */}
          {!aiLoading && hasCuratedJson && (
            <details className="rounded-xl border border-slate-200 dark:border-[#232C3F] bg-slate-50/70 dark:bg-[#0B0F17] p-3">
              <summary className="flex items-center justify-between gap-2 text-[12.5px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer list-none">
                <span>داده‌های خام ثبت‌شده در فایل کتاب (JSON)</span>
                <ChevronDown className="w-4 h-4 shrink-0" />
              </summary>
              <div className="pt-3 mt-2 border-t border-slate-200 dark:border-slate-800 space-y-2 text-[12px]">
                {resolvedLocal.analysis.structure && (
                  <p className="text-slate-700 dark:text-slate-300">
                    <span className="font-bold">ساختار کتاب: </span>
                    <span dir="ltr" className="font-de">
                      {typeof resolvedLocal.analysis.structure === 'string'
                        ? resolvedLocal.analysis.structure
                        : JSON.stringify(resolvedLocal.analysis.structure)}
                    </span>
                  </p>
                )}
                {resolvedLocal.analysis.lessonIntroduced && (
                  <p className="text-slate-600 dark:text-slate-400">
                    معرفی‌شده در درس: <span className="font-mono-num">{resolvedLocal.analysis.lessonIntroduced}</span>
                  </p>
                )}
                {resolvedLocal.analysis.wordByWord && resolvedLocal.analysis.wordByWord.length > 0 && (
                  <div className="flex flex-wrap gap-1.5" dir="ltr">
                    {resolvedLocal.analysis.wordByWord.map((w, i) => (
                      <span
                        key={`${w.word}-${i}`}
                        className="px-2 py-1 rounded-lg bg-white dark:bg-[#131a30] border border-slate-200 dark:border-slate-700 font-de text-[11.5px]"
                      >
                        <strong>{w.word}</strong> · {w.role || w.type} · {w.fa}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </details>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-5 sm:py-3.5 border-t border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] shrink-0">
          <p className="text-[11px] sm:text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
            روی هر واژه برای تلفظ یا افزودن به پوشه شخصی کلیک کنید.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg text-[13px] font-bold bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors whitespace-nowrap cursor-pointer shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            بازگشت
          </button>
        </div>
      </div>
    </div>
  );
};
