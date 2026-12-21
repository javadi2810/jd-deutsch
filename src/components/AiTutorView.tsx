'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  Loader2,
  Trash2,
  Bot,
  User,
  Lightbulb,
  BookOpen,
  Wand2,
  FileText,
  ImagePlus,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import type {
  BookData,
  ChatItem,
  DialogueItem,
  GrammarItem,
  LessonData,
  LetterItem,
  StoryItem,
  UserSettings,
} from '@/types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  ts: number;
}

type TutorTab = 'chat' | 'complete-lesson' | 'grammar' | 'reading';

interface AiTutorViewProps {
  book: BookData | null;
  lesson: LessonData | null;
  settings: UserSettings;
  onOpenSettings: () => void;
  onApplyLessonCompletion?: (generated: Record<string, unknown>, sections: string[]) => void;
  onAddGrammarItems?: (items: GrammarItem[]) => void;
  onAddReadingEntry?: (
    kind: 'story' | 'dialogue' | 'chat' | 'letter',
    entry: StoryItem | DialogueItem | ChatItem | LetterItem
  ) => void;
}

const STORAGE_KEY = 'jd_ai_tutor_history_v1';

const QUICK_PROMPTS = [
  'تفاوت Dativ و Akkusativ را انگار از صفر توضیح بده.',
  'با ۵ لغت مهم این درس چند جمله کوتاه روزمره بساز.',
  'یه تمرین کوتاه ۴گزینه‌ای از گرامر این درس برام طرح کن.',
  'جایگاه فعل در جمله‌های آلمانی را در مقایسه با فارسی توضیح بده.',
];

const COMPLETE_SECTION_OPTIONS = [
  { id: 'stories', label: 'داستان' },
  { id: 'dialogues', label: 'دیالوگ' },
  { id: 'chats', label: 'چت' },
  { id: 'letters', label: 'نامه' },
  { id: 'grammar', label: 'گرامر' },
  { id: 'verbs', label: 'افعال و صرف' },
  { id: 'exercises', label: 'تمرین‌ها' },
  { id: 'quiz', label: 'آزمون ۴گزینه‌ای' },
];

export const AiTutorView: React.FC<AiTutorViewProps> = ({
  book,
  lesson,
  settings,
  onOpenSettings,
  onApplyLessonCompletion,
  onAddGrammarItems,
  onAddReadingEntry,
}) => {
  const [tab, setTab] = useState<TutorTab>('chat');

  // Chat state (preserved 100%)
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  // Full lesson completion state
  const [selectedSections, setSelectedSections] = useState<string[]>([
    'stories',
    'dialogues',
    'chats',
    'grammar',
    'verbs',
    'quiz',
  ]);
  const [completeNotes, setCompleteNotes] = useState('');
  const [completeLoading, setCompleteLoading] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Quick grammar state
  const [gramTopic, setGramTopic] = useState('');
  const [gramNotes, setGramNotes] = useState('');
  const [gramImage, setGramImage] = useState<string | null>(null);
  const [gramMime, setGramMime] = useState('image/jpeg');
  const [gramLoading, setGramLoading] = useState(false);
  const gramFileRef = useRef<HTMLInputElement | null>(null);

  // Quick reading state
  const [readKind, setReadKind] = useState<'story' | 'dialogue' | 'chat' | 'letter'>('story');
  const [readTopic, setReadTopic] = useState('');
  const [readRawText, setReadRawText] = useState('');
  const [readMode, setReadMode] = useState<'generate' | 'complete'>('generate');
  const [readLoading, setReadLoading] = useState(false);

  const unusedWordCount = useMemo(() => {
    if (!lesson) return 0;
    const allDe = [
      ...(lesson.stories || []).flatMap((s) => s.sentences.map((x) => x.de)),
      ...(lesson.dialogues || []).flatMap((d) => d.lines.map((x) => x.de)),
      ...(lesson.chats || []).flatMap((c) => c.lines.map((x) => x.de)),
      ...(lesson.letters || []).map((l) => l.de || ''),
    ]
      .join(' ')
      .toLowerCase();
    return (lesson.words || []).filter((w) => !allDe.includes((w.de || '').toLowerCase())).length;
  }, [lesson]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ChatMessage[];
        if (Array.isArray(parsed)) setMessages(parsed.slice(-40));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // ignore
    }
    if (tab === 'chat') {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, tab]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      ts: Date.now(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.slice(-14).map((m) => ({ role: m.role, text: m.text })),
          aiStyle: settings.aiStyle || 'beginner',
          context: {
            bookName: book?.name,
            level: book?.level,
            lessonTitle: lesson?.title,
            sampleWords: (lesson?.words || []).slice(0, 20).map((w) =>
              w.art && w.art !== '–' ? `${w.art} ${w.de} (${w.fa})` : `${w.de} (${w.fa})`
            ),
            grammarTitles: (lesson?.grammar || []).map((g) => g.title),
          },
        }),
      });
      const data = (await res.json().catch(() => null)) as { reply?: string; error?: string } | null;
      if (!res.ok || !data?.reply) {
        throw new Error(data?.error || 'دریافت پاسخ از هوش مصنوعی انجام نشد.');
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply!,
          ts: Date.now(),
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارتباط با سرور.');
    } finally {
      setLoading(false);
    }
  };

  const runLessonCompletion = async () => {
    if (!lesson || !onApplyLessonCompletion || selectedSections.length === 0) return;
    setErrorMsg(null);
    setStatusBanner(null);
    setCompleteLoading(true);
    try {
      const res = await fetch('/api/ai-complete-lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookName: book?.name,
          level: book?.level || 'A1.2',
          lessonTitle: lesson.title,
          words: lesson.words.map((w) => ({ de: w.de, art: w.art, fa: w.fa, category: w.category })),
          grammar: lesson.grammar.map((g) => ({ id: g.id, title: g.title, explanation: g.explanation })),
          sections: selectedSections,
          customInstructions: completeNotes.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { generated?: Record<string, unknown>; error?: string };
      if (!res.ok || !data.generated) {
        throw new Error(data.error || 'خطا در تکمیل هوشمند درس.');
      }
      onApplyLessonCompletion(data.generated, selectedSections);
      setStatusBanner('بخش‌های انتخاب‌شده با موفقیت تولید و به درس فعلی اضافه شدند!');
      setCompleteNotes('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارتباط با هوش مصنوعی.');
    } finally {
      setCompleteLoading(false);
    }
  };

  const runQuickGrammar = async () => {
    if (!onAddGrammarItems || (!gramTopic.trim() && !gramNotes.trim() && !gramImage)) return;
    setErrorMsg(null);
    setStatusBanner(null);
    setGramLoading(true);
    try {
      const res = await fetch('/api/ai-grammar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: gramTopic.trim() || undefined,
          notes: gramNotes.trim() || undefined,
          imageBase64: gramImage || undefined,
          imageMimeType: gramMime,
          level: book?.level || 'A1.2',
          lessonTitle: lesson?.title,
          aiStyle: settings.aiStyle,
        }),
      });
      const data = (await res.json()) as { grammarItems?: GrammarItem[]; error?: string };
      if (!res.ok || !data.grammarItems?.length) {
        throw new Error(data.error || 'خطا در تولید گرامر.');
      }
      onAddGrammarItems(data.grammarItems);
      setStatusBanner(`${data.grammarItems.length} نکته گرامری جدید به بخش گرامر درس اضافه شد!`);
      setGramTopic('');
      setGramNotes('');
      setGramImage(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارتباط با هوش مصنوعی.');
    } finally {
      setGramLoading(false);
    }
  };

  const runQuickReading = async () => {
    if (!lesson || !onAddReadingEntry) return;
    if (readMode === 'complete' && !readRawText.trim()) {
      setErrorMsg('لطفاً متن اولیه فارسی یا آلمانی را بنویسید.');
      return;
    }
    setErrorMsg(null);
    setStatusBanner(null);
    setReadLoading(true);
    try {
      const allDe = [
        ...(lesson.stories || []).flatMap((s) => s.sentences.map((x) => x.de)),
        ...(lesson.dialogues || []).flatMap((d) => d.lines.map((x) => x.de)),
        ...(lesson.chats || []).flatMap((c) => c.lines.map((x) => x.de)),
        ...(lesson.letters || []).map((l) => l.de || ''),
      ]
        .join(' ')
        .toLowerCase();
      const unused = lesson.words.filter((w) => !allDe.includes((w.de || '').toLowerCase()));
      const targetPool = unused.length > 0 ? unused.slice(0, 18) : lesson.words.slice(0, 18);

      const res = await fetch('/api/ai-reading', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: readMode,
          kind: readKind,
          topic: readTopic.trim() || undefined,
          rawText: readMode === 'complete' ? readRawText.trim() : undefined,
          level: book?.level || 'A1.2',
          lessonTitle: lesson.title,
          targetWords: targetPool.map((w) => ({ id: w.id, de: w.de, fa: w.fa, art: w.art })),
          allLessonWords: lesson.words.map((w) => ({ id: w.id, de: w.de, fa: w.fa, art: w.art })),
          aiStyle: settings.aiStyle,
        }),
      });
      const data = (await res.json()) as {
        entry?: StoryItem | DialogueItem | ChatItem | LetterItem;
        usedCount?: number;
        error?: string;
      };
      if (!res.ok || !data.entry) {
        throw new Error(data.error || 'خطا در تولید متن.');
      }
      onAddReadingEntry(readKind, data.entry);
      setStatusBanner(`«${data.entry.title}» ساخته شد (${data.usedCount || 0} لغت درس پوشش داده شد) و به درس اضافه گردید!`);
      setReadTopic('');
      setReadRawText('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارتباط با هوش مصنوعی.');
    } finally {
      setReadLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col min-h-[520px] rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] overflow-hidden shadow-sm">
      {/* Header */}
      <div className="px-3.5 py-3 sm:px-5 sm:py-4 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-[#0d1224] shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-[15px] sm:text-[16.5px] font-extrabold text-slate-900 dark:text-white truncate">
                دستیار و معلم هوش مصنوعی آلمانی
              </h1>
              <p className="text-[11px] sm:text-[12px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                <BookOpen className="w-3 h-3 shrink-0" />
                {book && lesson
                  ? `متصل به ${book.name} · ${lesson.title}`
                  : 'آماده پاسخ به هر سؤال درباره زبان آلمانی'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400 cursor-pointer"
            >
              سبک پاسخ
            </button>
            {tab === 'chat' && messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  localStorage.removeItem(STORAGE_KEY);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                title="پاک کردن گفتگو"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Action Hub Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {[
            { id: 'chat' as const, label: 'گفتگو با معلم', icon: Bot },
            { id: 'complete-lesson' as const, label: 'تکمیل کل درس', icon: Layers },
            { id: 'grammar' as const, label: 'گرامر از متن/عکس', icon: Wand2 },
            { id: 'reading' as const, label: 'متن با لغات درس', icon: FileText },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setErrorMsg(null);
                  setStatusBanner(null);
                }}
                className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-[12px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-[#131a30] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {statusBanner && (
        <div className="mx-4 mt-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-[12.5px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {statusBanner}
        </div>
      )}

      {errorMsg && (
        <div className="mx-4 mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* === TAB 1: CHAT === */}
      {tab === 'chat' && (
        <>
          <div className="flex-1 overflow-y-auto px-3 py-3 sm:px-5 sm:py-4 space-y-3 max-h-[55dvh] min-h-[260px] sm:min-h-[340px]">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-2 space-y-4 py-8">
                <span className="w-14 h-14 rounded-2xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Bot className="w-7 h-7" />
                </span>
                <div className="space-y-1 max-w-md">
                  <h2 className="text-[16px] font-extrabold text-slate-900 dark:text-white">
                    هر سؤالی درباره آلمانی داری بپرس!
                  </h2>
                  <p className="text-[12.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    یا از تب‌های بالا مستقیم داستان، گرامر، چت و کل بخش‌های درس فعلی را بساز.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-xl">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      className="text-right rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] hover:border-indigo-400 px-3 py-2.5 text-[12.5px] font-medium text-slate-700 dark:text-slate-200 flex items-start gap-2 cursor-pointer transition-colors"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      <span>{q}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex items-start gap-2 ${
                    m.role === 'user' ? 'flex-row' : 'flex-row-reverse'
                  }`}
                >
                  <span
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      m.role === 'user'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25'
                    }`}
                  >
                    {m.role === 'user' ? <User className="w-3.5 h-3.5" /> : <Bot className="w-4 h-4" />}
                  </span>
                  <div
                    className={`max-w-[86%] sm:max-w-[78%] rounded-2xl px-3.5 py-2.5 text-[13px] sm:text-[13.5px] leading-relaxed whitespace-pre-wrap break-words ${
                      m.role === 'user'
                        ? 'bg-indigo-600 text-white rounded-tr-sm'
                        : 'bg-slate-100 dark:bg-[#0d1224] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-tl-sm'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))
            )}
            {loading && (
              <div className="flex items-center gap-2 text-[12.5px] text-indigo-600 dark:text-indigo-300 px-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                معلم هوشمند در حال نوشتن پاسخ...
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-2.5 sm:p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1224] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="سؤال یا جمله آلمانی‌ات را بنویس..."
              className="flex-1 min-w-0 px-3 py-2.5 rounded-xl text-[13px] sm:text-[13.5px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/35"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 h-10.5 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-45 cursor-pointer shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span className="hidden sm:inline">ارسال</span>
            </button>
          </form>
        </>
      )}

      {/* === TAB 2: COMPLETE WHOLE LESSON === */}
      {tab === 'complete-lesson' && (
        <div className="p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-[16px] font-extrabold text-slate-900 dark:text-white">
              تکمیل خودکار بخش‌های درس فعلی
            </h2>
            <p className="text-[12.5px] text-slate-500 mt-1">
              {lesson
                ? `بر اساس ${lesson.words.length} لغت و ${lesson.grammar.length} گرامر درس «${lesson.title}»، بخش‌های انتخابی را پر می‌کند.`
                : 'ابتدا یک درس را انتخاب کنید.'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {COMPLETE_SECTION_OPTIONS.map((opt) => {
              const checked = selectedSections.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setSelectedSections((prev) =>
                      checked ? prev.filter((x) => x !== opt.id) : [...prev, opt.id]
                    )
                  }
                  className={`p-3 rounded-2xl border text-[13px] font-bold cursor-pointer transition-all ${
                    checked
                      ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-500'
                  }`}
                >
                  {checked ? '✓ ' : ''}
                  {opt.label}
                </button>
              );
            })}
          </div>

          <textarea
            rows={2}
            value={completeNotes}
            onChange={(e) => setCompleteNotes(e.target.value)}
            placeholder="توضیح اضافه برای لحن یا موضوع داستان‌ها و تمرین‌ها (اختیاری)..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-[13px]"
          />

          <button
            type="button"
            disabled={!lesson || !onApplyLessonCompletion || completeLoading || selectedSections.length === 0}
            onClick={() => void runLessonCompletion()}
            className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white font-extrabold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
          >
            {completeLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            ساخت و افزودن مستقیم به درس
          </button>
        </div>
      )}

      {/* === TAB 3: GRAMMAR FROM TEXT / PHOTO === */}
      {tab === 'grammar' && (
        <div className="p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-[16px] font-extrabold text-slate-900 dark:text-white">
              افزودن سریع گرامر از موضوع یا عکس صفحه کتاب
            </h2>
            <p className="text-[12.5px] text-slate-500 mt-1">
              موضوع را بنویسید یا عکس بگیرید تا نکته گرامری کامل مستقیم در بخش گرامر این درس ذخیره شود.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={gramTopic}
              onChange={(e) => setGramTopic(e.target.value)}
              placeholder="موضوع گرامر (مثلاً: افعال جداشدنی)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-[13px]"
            />
            <div>
              <input
                ref={gramFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setGramMime(file.type || 'image/jpeg');
                  const r = new FileReader();
                  r.onload = () => typeof r.result === 'string' && setGramImage(r.result);
                  r.readAsDataURL(file);
                }}
              />
              <button
                type="button"
                onClick={() => gramFileRef.current?.click()}
                className="w-full py-2.5 px-3 rounded-xl border border-dashed border-indigo-400 bg-indigo-500/8 text-indigo-700 dark:text-indigo-300 text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                {gramImage ? 'عکس انتخاب شد (تغییر)' : 'آپلود عکس کتاب'}
              </button>
            </div>
          </div>

          {gramImage && (
            <img src={gramImage} alt="پیش‌نمایش" className="max-h-40 rounded-xl border border-slate-200 dark:border-slate-700" />
          )}

          <textarea
            rows={2}
            value={gramNotes}
            onChange={(e) => setGramNotes(e.target.value)}
            placeholder="توضیح یا نکته اضافه (اختیاری)..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-[13px]"
          />

          <button
            type="button"
            disabled={!onAddGrammarItems || gramLoading || (!gramTopic.trim() && !gramNotes.trim() && !gramImage)}
            onClick={() => void runQuickGrammar()}
            className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white font-extrabold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
          >
            {gramLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
            ساخت و ذخیره مستقیم در گرامر درس
          </button>
        </div>
      )}

      {/* === TAB 4: READING FROM UNUSED WORDS === */}
      {tab === 'reading' && (
        <div className="p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-[16px] font-extrabold text-slate-900 dark:text-white">
              ساخت داستان، دیالوگ، چت یا نامه با لغات درس
            </h2>
            <p className="text-[12.5px] text-slate-500 mt-1">
              در حال حاضر <strong className="text-amber-600 dark:text-amber-400">{unusedWordCount}</strong> لغت از این درس هنوز در متون به کار نرفته است.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'story', label: 'داستان' },
                { id: 'dialogue', label: 'دیالوگ' },
                { id: 'chat', label: 'چت' },
                { id: 'letter', label: 'نامه' },
              ] as const
            ).map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setReadKind(k.id)}
                className={`px-3 py-1.5 rounded-xl text-[12.5px] font-bold border cursor-pointer ${
                  readKind === k.id
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setReadMode('generate')}
              className={`p-2.5 rounded-xl border text-[12.5px] font-bold cursor-pointer ${
                readMode === 'generate' ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              تولید از لغات باقیمانده درس
            </button>
            <button
              type="button"
              onClick={() => setReadMode('complete')}
              className={`p-2.5 rounded-xl border text-[12.5px] font-bold cursor-pointer ${
                readMode === 'complete' ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              تکمیل متن فارسی یا آلمانی من
            </button>
          </div>

          {readMode === 'generate' ? (
            <input
              type="text"
              value={readTopic}
              onChange={(e) => setReadTopic(e.target.value)}
              placeholder="موضوع دلخواه (مثلاً: رفتن به کافه — اختیاری)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-[13px]"
            />
          ) : (
            <textarea
              rows={4}
              value={readRawText}
              onChange={(e) => setReadRawText(e.target.value)}
              placeholder="متن خام فارسی یا آلمانی خودتان را بنویسید..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-[13px]"
            />
          )}

          <button
            type="button"
            disabled={!lesson || !onAddReadingEntry || readLoading}
            onClick={() => void runQuickReading()}
            className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white font-extrabold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
          >
            {readLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            ساخت و ذخیره مستقیم در بخش متون درس
          </button>
        </div>
      )}
    </div>
  );
};
