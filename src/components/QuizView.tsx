'use client';

import React, { useMemo, useState } from 'react';
import {
  ClipboardCheck,
  GraduationCap,
  Tag,
  Sparkles,
  Languages,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ArrowLeft,
  History,
} from 'lucide-react';
import type { BookData, LessonData, QuizHistoryEntry } from '../types';
import { uid } from '../lib/audio';

type QuizMode = 'lesson-quiz' | 'exercises' | 'gender' | 'conjugation' | 'vocab';

interface GeneratedQ {
  prompt: string;
  sub?: string;
  options: string[];
  answer: string;
  explanation?: string;
  isLtr?: boolean;
}

interface QuizViewProps {
  book: BookData | null;
  lesson: LessonData | null;
  quizHistory: QuizHistoryEntry[];
  onRecordResult: (entry: QuizHistoryEntry) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildQuestions(lesson: LessonData, mode: QuizMode): GeneratedQ[] {
  if (mode === 'lesson-quiz') {
    return (lesson.quiz?.questions || []).map((q) => ({
      prompt: q.question,
      options: q.options || [q.answer],
      answer: q.answer,
      explanation: q.explanation,
      isLtr: /[a-zA-ZäöüßÄÖÜ]/.test(q.question) && !/[\u0600-\u06FF]/.test(q.question),
    }));
  }

  if (mode === 'exercises') {
    return (lesson.exercises || []).map((ex) => ({
      prompt: ex.question,
      sub: ex.grammarId ? `گرامر مرتبط: ${ex.grammarId}` : undefined,
      options: ex.options || [ex.answer],
      answer: ex.answer,
      explanation: ex.explanation,
      isLtr: /[a-zA-ZäöüßÄÖÜ]/.test(ex.question) && !/[\u0600-\u06FF]/.test(ex.question),
    }));
  }

  if (mode === 'gender') {
    const nouns = (lesson.words || []).filter(
      (w) => ['der', 'die', 'das'].includes(String(w.art || '').toLowerCase())
    );
    return shuffle(nouns)
      .slice(0, 12)
      .map((w) => ({
        prompt: `___ ${w.de}`,
        sub: w.fa,
        options: ['der', 'die', 'das'],
        answer: w.art.toLowerCase(),
        explanation: `حرف تعریف درست: ${w.art} ${w.de}${w.plural && w.plural !== '–' ? ` (جمع: ${w.plural})` : ''}`,
        isLtr: true,
      }));
  }

  if (mode === 'conjugation') {
    const items: GeneratedQ[] = [];
    const verbs = (lesson.verbs || []).filter((v) => v.present && Object.keys(v.present).length > 0);
    const allForms = Array.from(
      new Set(verbs.flatMap((v) => Object.values(v.present || {}).filter(Boolean)))
    );
    for (const v of shuffle(verbs)) {
      const entries = Object.entries(v.present || {});
      if (!entries.length) continue;
      const [pron, correct] = entries[Math.floor(Math.random() * entries.length)];
      const distractors = shuffle(allForms.filter((f) => f !== correct)).slice(0, 3);
      if (distractors.length < 2) continue;
      items.push({
        prompt: `${pron} ___ (${v.infinitive})`,
        sub: v.fa,
        options: shuffle([correct, ...distractors]),
        answer: correct,
        explanation: `صرف درست فعل ${v.infinitive} برای ضمیر ${pron}: ${pron} ${correct}`,
        isLtr: true,
      });
      if (items.length >= 10) break;
    }
    return items;
  }

  // vocab quiz
  const words = lesson.words || [];
  return shuffle(words)
    .slice(0, 12)
    .map((w) => {
      const distractors = shuffle(words.filter((x) => x.id !== w.id).map((x) => x.fa)).slice(0, 3);
      return {
        prompt: w.art && w.art !== '–' ? `${w.art} ${w.de}` : w.de,
        sub: w.ex || undefined,
        options: shuffle([w.fa, ...distractors]),
        answer: w.fa,
        explanation: `معنی درست: ${w.fa}${w.exMean ? ` — ${w.exMean}` : ''}`,
        isLtr: true,
      };
    });
}

const MODE_LABELS: Record<QuizMode, string> = {
  'lesson-quiz': 'آزمون رسمی درس',
  exercises: 'تمرین‌های گرامر',
  gender: 'آزمون آرتیکل (der/die/das)',
  conjugation: 'آزمون صرف افعال',
  vocab: 'آزمون لغات',
};

export const QuizView: React.FC<QuizViewProps> = ({
  book,
  lesson,
  quizHistory,
  onRecordResult,
}) => {
  const [mode, setMode] = useState<QuizMode | null>(null);
  const [questions, setQuestions] = useState<GeneratedQ[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);

  const counts = useMemo(() => {
    if (!lesson) return { quiz: 0, exercises: 0, gender: 0, verbs: 0, words: 0 };
    return {
      quiz: lesson.quiz?.questions?.length || 0,
      exercises: lesson.exercises?.length || 0,
      gender: (lesson.words || []).filter((w) => ['der', 'die', 'das'].includes(w.art?.toLowerCase())).length,
      verbs: (lesson.verbs || []).filter((v) => v.present && Object.keys(v.present).length > 0).length,
      words: lesson.words?.length || 0,
    };
  }, [lesson]);

  if (!book || !lesson) return null;

  const startQuiz = (m: QuizMode) => {
    const qs = buildQuestions(lesson, m);
    if (!qs.length) return;
    setMode(m);
    setQuestions(qs);
    setIdx(0);
    setPicked(null);
    setCorrect(0);
    setFinished(false);
  };

  const handlePick = (opt: string) => {
    if (picked !== null) return;
    setPicked(opt);
    if (opt === questions[idx].answer) setCorrect((c) => c + 1);
  };

  const handleNext = () => {
    if (idx + 1 >= questions.length) {
      const pct = Math.round((correct / questions.length) * 100);
      setFinished(true);
      onRecordResult({
        id: uid(),
        date: Date.now(),
        bookId: book.id,
        lessonId: lesson.id,
        mode: mode ? MODE_LABELS[mode] : 'آزمون',
        correct,
        total: questions.length,
        pct,
      });
    } else {
      setIdx((i) => i + 1);
      setPicked(null);
    }
  };

  // Active Quiz Runner
  if (mode && questions.length > 0) {
    if (finished) {
      const pct = Math.round((correct / questions.length) * 100);
      return (
        <div className="max-w-xl mx-auto rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-full mx-auto flex items-center justify-center bg-[#2B4C7E]/10 dark:bg-[#6BA3FF]/15 text-[#2B4C7E] dark:text-[#6BA3FF]">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-[22px] font-bold text-slate-900 dark:text-slate-50">
              نتیجه {MODE_LABELS[mode]}
            </h2>
            <p className="font-mono-num text-[38px] font-bold text-[#2B4C7E] dark:text-[#6BA3FF] mt-2">
              {pct}%
            </p>
            <p className="text-[14px] text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
              {correct} پاسخ صحیح از {questions.length} سؤال
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => startQuiz(mode)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-semibold bg-[#2B4C7E] text-white dark:bg-[#6BA3FF] dark:text-slate-950"
            >
              <RotateCcw className="w-4 h-4" />
              شروع دوباره
            </button>
            <button
              type="button"
              onClick={() => setMode(null)}
              className="px-4 py-2.5 rounded-xl text-[13px] font-medium border border-slate-200 dark:border-[#232C3F] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              بازگشت به انتخاب آزمون
            </button>
          </div>
        </div>
      );
    }

    const q = questions[idx];
    const progressPct = Math.round(((idx + 1) / questions.length) * 100);

    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-4 space-y-3">
          <div className="flex items-center justify-between text-[13px]">
            <button
              type="button"
              onClick={() => setMode(null)}
              className="text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              خروج از آزمون
            </button>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {MODE_LABELS[mode]}
            </span>
            <span className="font-mono-num text-slate-500 dark:text-slate-400">
              {idx + 1}/{questions.length}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2B4C7E] dark:bg-[#6BA3FF] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p
              dir={q.isLtr ? 'ltr' : 'rtl'}
              className={`${q.isLtr ? 'font-de text-left' : 'text-right'} text-[21px] sm:text-[24px] font-bold text-slate-900 dark:text-slate-50 leading-relaxed`}
            >
              {q.prompt}
            </p>
            {q.sub && (
              <p className="text-[14px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {q.sub}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {q.options.map((opt) => {
              const isSelected = picked === opt;
              const isCorrect = opt === q.answer;
              let cls =
                'border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 hover:border-[#2B4C7E]/50 dark:hover:border-[#6BA3FF]/50';
              if (picked !== null) {
                if (isCorrect) {
                  cls =
                    'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-200';
                } else if (isSelected) {
                  cls =
                    'border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-500/60 dark:bg-rose-500/15 dark:text-rose-200';
                } else {
                  cls = 'border-slate-200/60 dark:border-[#232C3F]/60 opacity-60 text-slate-600 dark:text-slate-400';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => handlePick(opt)}
                  className={`rounded-xl border px-4 py-3.5 text-[14.5px] font-medium transition-colors flex items-center justify-between gap-2 text-right ${cls}`}
                >
                  <span dir={/[a-zA-ZäöüßÄÖÜ]/.test(opt) && !/[\u0600-\u06FF]/.test(opt) ? 'ltr' : 'rtl'} className="flex-1">
                    {opt}
                  </span>
                  {picked !== null && isCorrect && <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                  {picked !== null && isSelected && !isCorrect && <XCircle className="w-4.5 h-4.5 text-rose-600 dark:text-rose-400 shrink-0" />}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-[#232C3F]">
              {q.explanation && (
                <p className="text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-300">
                  {q.explanation}
                </p>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-[13.5px] font-semibold bg-[#2B4C7E] text-white hover:bg-[#1e3a63] dark:bg-[#6BA3FF] dark:text-slate-950"
                >
                  {idx + 1 >= questions.length ? 'مشاهده نتیجه' : 'سؤال بعدی'}
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Mode Picker View
  const cards: Array<{ id: QuizMode; title: string; desc: string; count: number; icon: React.ComponentType<{ className?: string }> }> = [
    {
      id: 'lesson-quiz',
      title: 'آزمون جامع درس',
      desc: lesson.quiz?.title || 'سؤالات رسمی ثبت‌شده در JSON درس',
      count: counts.quiz,
      icon: ClipboardCheck,
    },
    {
      id: 'exercises',
      title: 'تمرین‌های گرامر',
      desc: 'تمرین‌های تعاملی متصل به درس‌های گرامری',
      count: counts.exercises,
      icon: GraduationCap,
    },
    {
      id: 'gender',
      title: 'تست آرتیکل (der / die / das)',
      desc: 'تشخیص سریع جنسیت اسم‌های این درس',
      count: counts.gender,
      icon: Tag,
    },
    {
      id: 'conjugation',
      title: 'تست صرف افعال',
      desc: 'تمرین صرف زمان حال افعال این درس',
      count: counts.verbs,
      icon: Sparkles,
    },
    {
      id: 'vocab',
      title: 'آزمون لغات',
      desc: 'انتخاب معنی فارسی درست برای لغات درس',
      count: counts.words,
      icon: Languages,
    },
  ];

  const lessonHistory = quizHistory.filter(
    (h) => h.bookId === book.id && h.lessonId === lesson.id
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-5">
        <h1 className="text-[19px] font-bold text-slate-900 dark:text-slate-100">
          آزمون‌ها و تمرین‌ها
        </h1>
        <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
          ۵ حالت آزمون واقعی مستقیماً از داده‌های {lesson.title}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {cards.map((c) => {
          const Icon = c.icon;
          const disabled = c.count === 0;
          return (
            <button
              key={c.id}
              type="button"
              disabled={disabled}
              onClick={() => startQuiz(c.id)}
              className={`rounded-2xl border p-5 text-right flex flex-col justify-between gap-4 transition-colors ${
                disabled
                  ? 'border-slate-200/70 dark:border-[#232C3F]/60 bg-slate-50 dark:bg-[#0B0F17] opacity-60 cursor-not-allowed'
                  : 'border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] hover:border-[#2B4C7E]/50 dark:hover:border-[#6BA3FF]/50'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-[#2B4C7E] dark:text-[#6BA3FF]">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="font-mono-num text-[13px] font-semibold text-slate-500 dark:text-slate-400">
                    {c.count} مورد
                  </span>
                </div>
                <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-slate-100">
                  {c.title}
                </h2>
                <p className="text-[12.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {c.desc}
                </p>
              </div>
              <span className="text-[12.5px] font-semibold text-[#2B4C7E] dark:text-[#6BA3FF]">
                {disabled ? 'داده‌ای موجود نیست' : 'شروع آزمون'}
              </span>
            </button>
          );
        })}
      </div>

      {/* History */}
      {lessonHistory.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-5 space-y-3">
          <h2 className="text-[15px] font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <History className="w-4 h-4 text-[#2B4C7E] dark:text-[#6BA3FF]" />
            تاریخچه آزمون‌های این درس
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-[#232C3F]/70">
            {lessonHistory.slice(0, 8).map((h) => (
              <div key={h.id} className="py-2.5 flex items-center justify-between gap-3 text-[13px]">
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{h.mode}</p>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                    {new Date(h.date).toLocaleDateString('fa-IR')}
                  </p>
                </div>
                <p className="font-mono-num font-bold text-[#2B4C7E] dark:text-[#6BA3FF]">
                  {h.correct}/{h.total} ({h.pct}%)
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
