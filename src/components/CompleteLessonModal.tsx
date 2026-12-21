'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  X,
  Loader2,
  CheckCircle2,
  BookOpen,
  AlertCircle,
} from 'lucide-react';
import type {
  BookData,
  ChatItem,
  DialogueItem,
  ExerciseItem,
  GrammarItem,
  LessonData,
  LetterItem,
  SentenceObj,
  StoryItem,
  VerbItem,
} from '@/types';
import { uid } from '@/lib/audio';

interface CompleteLessonModalProps {
  open: boolean;
  book: BookData | null;
  lesson: LessonData | null;
  onClose: () => void;
  onApply: (lessonId: string, updater: (l: LessonData) => LessonData) => void;
  onNotify: (msg: string) => void;
}

const SECTION_OPTIONS = [
  { id: 'stories', label: 'داستان کوتاه (۶–۸ جمله با تحلیل کلمه‌به‌کلمه)' },
  { id: 'dialogues', label: 'مکالمه روزمره (با speaker و تحلیل)' },
  { id: 'chats', label: 'چت واقعی پیام‌رسان' },
  { id: 'letters', label: 'ایمیل / نامه کاربردی' },
  { id: 'grammar', label: 'تکمیل نکات گرامری' },
  { id: 'verbs', label: 'صرف افعال مهم درس (حال، گذشته، پرفکت)' },
  { id: 'exercises', label: 'تمرین‌های جای‌خالی و چهارگزینه‌ای' },
  { id: 'quiz', label: 'آزمون ۴گزینه‌ای پایان درس' },
  { id: 'genderTest', label: 'تست آرتیکل (der / die / das)' },
  { id: 'conjugationTest', label: 'تست صرف فعل' },
];

export const CompleteLessonModal: React.FC<CompleteLessonModalProps> = ({
  open,
  book,
  lesson,
  onClose,
  onApply,
  onNotify,
}) => {
  const [selected, setSelected] = useState<string[]>(SECTION_OPTIONS.map((s) => s.id));
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<Record<string, unknown> | null>(null);

  if (!open || !lesson) return null;

  const toggleSection = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleGenerate = async () => {
    if (selected.length === 0) {
      setErrorMsg('حداقل یک بخش را انتخاب کنید.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setPreview(null);
    try {
      const res = await fetch('/api/ai-complete-lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookName: book?.name || 'کتاب شخصی',
          level: book?.level || 'A1.2',
          lessonTitle: lesson.title,
          words: (lesson.words || []).map((w) => ({
            de: w.de,
            art: w.art,
            fa: w.fa,
            category: w.category,
          })),
          grammar: (lesson.grammar || []).map((g) => ({
            id: g.id,
            title: g.title,
            explanation: g.explanation,
          })),
          sections: selected,
          customInstructions: notes.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        generated?: Record<string, unknown>;
        error?: string;
      } | null;
      if (!res.ok || !data?.generated) {
        throw new Error(data?.error || 'ساخت محتوای درس انجام نشد.');
      }
      setPreview(data.generated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در برقراری ارتباط با سرور.');
    } finally {
      setLoading(false);
    }
  };

  const normalizeSentences = (arr: unknown, prefix: string): SentenceObj[] => {
    if (!Array.isArray(arr)) return [];
    return arr.map((raw, idx) => {
      const s = raw as Record<string, unknown>;
      return {
        id: `${prefix}-${uid()}-${idx}`,
        de: String(s.de || ''),
        fa: String(s.fa || ''),
        speaker: s.speaker ? String(s.speaker) : undefined,
        sender: s.sender ? String(s.sender) : undefined,
        structure: s.structure ? String(s.structure) : undefined,
        grammarPoints: Array.isArray(s.grammarPoints)
          ? s.grammarPoints.map((x) => String(x))
          : [],
        wordByWord: Array.isArray(s.wordByWord)
          ? (s.wordByWord as SentenceObj['wordByWord'])
          : [],
        heart: false,
        star: false,
        fire: false,
      };
    });
  };

  const handleApplyToLesson = () => {
    if (!preview || !lesson) return;
    const rawStories = Array.isArray(preview.stories) ? preview.stories : [];
    const rawDialogues = Array.isArray(preview.dialogues) ? preview.dialogues : [];
    const rawChats = Array.isArray(preview.chats) ? preview.chats : [];
    const rawLetters = Array.isArray(preview.letters) ? preview.letters : [];
    const rawGrammar = Array.isArray(preview.grammar) ? preview.grammar : [];
    const rawVerbs = Array.isArray(preview.verbs) ? preview.verbs : [];
    const rawExercises = Array.isArray(preview.exercises) ? preview.exercises : [];
    const rawQuiz = Array.isArray(preview.quizQuestions) ? preview.quizQuestions : [];
    const rawGender = Array.isArray(preview.genderTestItems) ? preview.genderTestItems : [];
    const rawConj = Array.isArray(preview.conjugationTestItems) ? preview.conjugationTestItems : [];

    const newStories: StoryItem[] = rawStories.map((x) => {
      const s = x as Record<string, unknown>;
      return {
        id: `st-${uid()}`,
        title: String(s.title || 'داستان هوشمند درس'),
        type: 'story',
        coverColor: String(s.coverColor || '#6366f1'),
        sentences: normalizeSentences(s.sentences, 'ss'),
      };
    });

    const newDialogues: DialogueItem[] = rawDialogues.map((x) => {
      const d = x as Record<string, unknown>;
      return {
        id: `dia-${uid()}`,
        title: String(d.title || 'مکالمه روزمره'),
        type: 'dialogue',
        coverColor: String(d.coverColor || '#0ea5e9'),
        lines: normalizeSentences(d.lines, 'dl'),
      };
    });

    const newChats: ChatItem[] = rawChats.map((x) => {
      const c = x as Record<string, unknown>;
      return {
        id: `ch-${uid()}`,
        title: String(c.title || 'چت واقعی'),
        type: 'chat',
        description: c.description ? String(c.description) : undefined,
        coverColor: String(c.coverColor || '#10b981'),
        lines: normalizeSentences(c.lines, 'cl'),
      };
    });

    const newLetters: LetterItem[] = rawLetters.map((x) => {
      const l = x as Record<string, unknown>;
      return {
        id: `lt-${uid()}`,
        title: String(l.title || 'ایمیل کاربردی'),
        type: l.type === 'letter-formal' ? 'letter-formal' : 'letter-informal',
        topic: l.topic ? String(l.topic) : undefined,
        de: String(l.de || ''),
        fa: String(l.fa || ''),
        sentences: normalizeSentences(l.sentences, 'ls'),
      };
    });

    const newGrammar: GrammarItem[] = rawGrammar.map((x, idx) => {
      const g = x as Record<string, unknown>;
      return {
        id: `g-ai-${uid()}-${idx}`,
        title: String(g.title || 'نکته گرامری'),
        priority: Number(g.priority || idx + 1),
        explanation: String(g.explanation || ''),
        rules: Array.isArray(g.rules) ? g.rules.map(String) : [],
        examples: Array.isArray(g.examples)
          ? (g.examples as Array<{ de?: string; fa?: string }>).map((ex, eIdx) => ({
              id: `gex-${uid()}-${eIdx}`,
              de: String(ex.de || ''),
              fa: String(ex.fa || ''),
            }))
          : [],
        commonMistakes: Array.isArray(g.commonMistakes)
          ? g.commonMistakes.map(String)
          : [],
      };
    });

    const newVerbs: VerbItem[] = rawVerbs.map((x) => {
      const v = x as Record<string, unknown>;
      return {
        id: `v-${uid()}`,
        infinitive: String(v.infinitive || ''),
        fa: String(v.fa || ''),
        type: String(v.type || 'regular'),
        isSeparable: Boolean(v.isSeparable),
        present: (v.present as Record<string, string>) || {},
        past: (v.past as Record<string, string>) || {},
        perfect: String(v.perfect || ''),
        note: v.note ? String(v.note) : undefined,
        examples: Array.isArray(v.examples)
          ? (v.examples as VerbItem['examples'])
          : [],
      };
    });

    const newExercises: ExerciseItem[] = rawExercises.map((x) => {
      const e = x as Record<string, unknown>;
      return {
        id: `ex-${uid()}`,
        type: String(e.type || 'fill-in-the-blank'),
        question: String(e.question || ''),
        answer: String(e.answer || ''),
        explanation: String(e.explanation || ''),
        options: Array.isArray(e.options) ? e.options.map(String) : undefined,
      };
    });

    const newQuizQs: ExerciseItem[] = rawQuiz.map((x) => {
      const q = x as Record<string, unknown>;
      return {
        id: `q-${uid()}`,
        type: 'multiple-choice',
        question: String(q.question || ''),
        options: Array.isArray(q.options) ? q.options.map(String) : [],
        answer: String(q.answer || ''),
        explanation: String(q.explanation || ''),
      };
    });

    onApply(lesson.id, (prev) => ({
      ...prev,
      stories: [...prev.stories, ...newStories],
      dialogues: [...prev.dialogues, ...newDialogues],
      chats: [...prev.chats, ...newChats],
      letters: [...prev.letters, ...newLetters],
      grammar: [...prev.grammar, ...newGrammar],
      verbs: [...prev.verbs, ...newVerbs],
      exercises: [...prev.exercises, ...newExercises],
      quiz:
        newQuizQs.length > 0
          ? {
              id: prev.quiz?.id || `quiz-${uid()}`,
              title: prev.quiz?.title || `آزمون ${prev.title}`,
              passScore: prev.quiz?.passScore || 70,
              questions: [...(prev.quiz?.questions || []), ...newQuizQs],
            }
          : prev.quiz,
      genderTest:
        rawGender.length > 0
          ? ({ items: rawGender } as unknown as LessonData['genderTest'])
          : prev.genderTest,
      conjugationTest:
        rawConj.length > 0
          ? ({ items: rawConj } as unknown as LessonData['conjugationTest'])
          : prev.conjugationTest,
    }));

    onNotify(`درس «${lesson.title}» با تمام بخش‌های جدید تکمیل شد!`);
    setPreview(null);
    onClose();
  };

  const countOf = (k: string) =>
    preview && Array.isArray(preview[k]) ? (preview[k] as unknown[]).length : 0;

  return (
    <div
      className="fixed inset-0 z-[88] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/65 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[16px] sm:text-[17px] font-extrabold text-slate-900 dark:text-white truncate">
                ساخت و تکمیل هوشمند درس «{lesson.title}»
              </h2>
              <p className="text-[11.5px] sm:text-[12px] text-slate-500 dark:text-slate-400">
                دقیقاً مطابق قالب غنی JSON درس 13/2 (بر اساس {lesson.words.length} لغت و {lesson.grammar.length} گرامر درس)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {!preview ? (
          <>
            <div className="space-y-2">
              <p className="text-[12.5px] font-bold text-slate-700 dark:text-slate-200">
                بخش‌هایی که می‌خواهی هوش مصنوعی بسازد:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {SECTION_OPTIONS.map((opt) => {
                  const checked = selected.includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-start gap-2 p-2.5 rounded-xl border text-[12px] cursor-pointer transition-colors ${
                        checked
                          ? 'border-indigo-500/50 bg-indigo-500/8 text-slate-900 dark:text-white font-semibold'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSection(opt.id)}
                        className="mt-0.5 accent-indigo-600"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="توضیح دلخواه (مثلاً داستان در رستوران یا فرودگاه اتفاق بیفتد، تمرین‌ها ساده‌تر باشند...)"
              className="w-full px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            />

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 flex items-center gap-2 text-[12.5px] text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-[13px] text-slate-500 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={loading || selected.length === 0}
                onClick={() => void handleGenerate()}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    در حال ساخت کل درس...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    تولید هوشمند درس کامل
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2">
              <p className="text-[14px] font-extrabold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                محتوای کامل درس با موفقیت تولید شد!
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-[12px]">
                <div className="rounded-lg bg-white/80 dark:bg-[#0d1224] px-2.5 py-1.5 tabular-nums">
                  داستان: <b>{countOf('stories')}</b>
                </div>
                <div className="rounded-lg bg-white/80 dark:bg-[#0d1224] px-2.5 py-1.5 tabular-nums">
                  مکالمه: <b>{countOf('dialogues')}</b>
                </div>
                <div className="rounded-lg bg-white/80 dark:bg-[#0d1224] px-2.5 py-1.5 tabular-nums">
                  چت: <b>{countOf('chats')}</b>
                </div>
                <div className="rounded-lg bg-white/80 dark:bg-[#0d1224] px-2.5 py-1.5 tabular-nums">
                  نامه: <b>{countOf('letters')}</b>
                </div>
                <div className="rounded-lg bg-white/80 dark:bg-[#0d1224] px-2.5 py-1.5 tabular-nums">
                  گرامر جدید: <b>{countOf('grammar')}</b>
                </div>
                <div className="rounded-lg bg-white/80 dark:bg-[#0d1224] px-2.5 py-1.5 tabular-nums">
                  افعال: <b>{countOf('verbs')}</b>
                </div>
                <div className="rounded-lg bg-white/80 dark:bg-[#0d1224] px-2.5 py-1.5 tabular-nums">
                  تمرین: <b>{countOf('exercises')}</b>
                </div>
                <div className="rounded-lg bg-white/80 dark:bg-[#0d1224] px-2.5 py-1.5 tabular-nums">
                  آزمون: <b>{countOf('quizQuestions')}</b>
                </div>
                <div className="rounded-lg bg-white/80 dark:bg-[#0d1224] px-2.5 py-1.5 tabular-nums">
                  تست آرتیکل/فعل: <b>{countOf('genderTestItems') + countOf('conjugationTestItems')}</b>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2">
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                بازگشت و تغییر تنظیمات
              </button>
              <button
                type="button"
                onClick={handleApplyToLesson}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-[13px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                تأیید و افزودن به درس
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
