'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  Loader2,
  Trash2,
  Bot,
  User,
  Lightbulb,
  BookOpen,
} from 'lucide-react';
import type { BookData, LessonData, UserSettings } from '@/types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  ts: number;
}

interface AiTutorViewProps {
  book: BookData | null;
  lesson: LessonData | null;
  settings: UserSettings;
  onOpenSettings: () => void;
}

const STORAGE_KEY = 'jd_ai_tutor_history_v1';

const QUICK_PROMPTS = [
  'تفاوت Dativ و Akkusativ را انگار از صفر توضیح بده.',
  'با ۵ لغت مهم این درس چند جمله کوتاه روزمره بساز.',
  'یه تمرین کوتاه ۴گزینه‌ای از گرامر این درس برام طرح کن.',
  'جایگاه فعل در جمله‌های آلمانی را در مقایسه با فارسی توضیح بده.',
];

export const AiTutorView: React.FC<AiTutorViewProps> = ({
  book,
  lesson,
  settings,
  onOpenSettings,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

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
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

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

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-11.5rem)] sm:h-[calc(100vh-10.5rem)] min-h-[460px] rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] overflow-hidden shadow-sm">
      {/* Header */}
      <div className="px-3.5 py-3 sm:px-5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#0d1224] shrink-0">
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
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                localStorage.removeItem(STORAGE_KEY);
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
              title="پاک کردن گفتگو"
              aria-label="پاک کردن گفتگو"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-3 sm:px-5 sm:py-4 space-y-3">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-2 space-y-4">
            <span className="w-14 h-14 rounded-2xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Bot className="w-7 h-7" />
            </span>
            <div className="space-y-1 max-w-md">
              <h2 className="text-[16px] font-extrabold text-slate-900 dark:text-white">
                هر سؤالی درباره آلمانی داری بپرس!
              </h2>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
                از گرامر و مقایسه با فارسی تا نوشتن ایمیل، تمرین مکالمه و مثال‌زدن با لغات همین درس.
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
                {m.role === 'user' ? (
                  <User className="w-3.5 h-3.5" />
                ) : (
                  <Bot className="w-4 h-4" />
                )}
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

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[12.5px] text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input */}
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
    </div>
  );
};
