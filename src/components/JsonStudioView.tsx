'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  Download,
  RefreshCw,
  FileJson,
  CheckCircle2,
  AlertCircle,
  Archive,
  Sun,
  Moon,
} from 'lucide-react';
import type { AppState, BookData } from '../types';
import { normalizeBookPayload } from '../lib/storage';
import { canExportBookJson, DOWNLOADED_LOCK_NOTICE } from '../lib/bookPermissions';

interface JsonStudioViewProps {
  state: AppState;
  activeBook: BookData | null;
  isAdmin?: boolean;
  onImportBook: (book: BookData, mode: 'new' | 'merge') => void;
  onResetDefault: () => Promise<void>;
  onToggleTheme: () => void;
}

export const JsonStudioView: React.FC<JsonStudioViewProps> = ({
  state,
  activeBook,
  isAdmin = false,
  onImportBook,
  onResetDefault,
  onToggleTheme,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rawText, setRawText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const preview = useMemo(() => {
    if (!rawText.trim()) return null;
    try {
      const parsed = JSON.parse(rawText);
      const book = normalizeBookPayload(parsed);
      if (!book) return { book: null, err: 'ساختار JSON با قالب کتاب یا درس سازگار نیست.' };
      const stats = book.lessons.reduce(
        (acc, l) => ({
          words: acc.words + (l.words?.length || 0),
          stories: acc.stories + (l.stories?.length || 0),
          dialogues: acc.dialogues + (l.dialogues?.length || 0),
          chats: acc.chats + (l.chats?.length || 0),
          letters: acc.letters + (l.letters?.length || 0),
          grammar: acc.grammar + (l.grammar?.length || 0),
          verbs: acc.verbs + (l.verbs?.length || 0),
          exercises: acc.exercises + (l.exercises?.length || 0) + (l.quiz?.questions?.length || 0),
        }),
        { words: 0, stories: 0, dialogues: 0, chats: 0, letters: 0, grammar: 0, verbs: 0, exercises: 0 }
      );
      return { book, stats, err: null };
    } catch {
      return { book: null, err: 'خطای نگارشی در JSON. لطفاً سینتکس فایل را بررسی کنید.' };
    }
  }, [rawText]);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setRawText(String(reader.result || ''));
    };
    reader.onerror = () => setError('خواندن فایل با خطا مواجه شد.');
    reader.readAsText(file);
  };

  const canExportActive = canExportBookJson(activeBook, isAdmin);

  const handleExport = () => {
    // Protect downloaded books from raw JSON extraction in personal backup
    const safeState: AppState = {
      ...state,
      books: isAdmin ? state.books : state.books.filter((b) => b.source !== 'downloaded'),
    };
    const blob = new Blob([JSON.stringify(safeState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `JD-Deutsch-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportActiveBook = () => {
    if (!activeBook || !canExportActive) return;
    const blob = new Blob([JSON.stringify(activeBook, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBook.name.replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await onResetDefault();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[19px] font-bold text-slate-900 dark:text-slate-100">
            استودیوی JSON و پشتیبان‌گیری
          </h1>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
            ورود کتاب یا درس جدید با پیش‌نمایش زنده ساختار، خروجی کامل و دانلود نسخه بایگانی
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[13px] font-medium border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {state.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          {state.theme === 'dark' ? 'تم روشن' : 'تم تیره'}
        </button>
      </div>

      {/* Import Zone */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileJson className="w-4.5 h-4.5 text-[#2B4C7E] dark:text-[#6BA3FF]" />
            ورود فایل یا متن JSON
          </h2>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-medium border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Upload className="w-4 h-4" />
              انتخاب فایل JSON
            </button>
          </div>
        </div>

        <textarea
          rows={7}
          dir="ltr"
          value={rawText}
          onChange={(e) => {
            setError(null);
            setRawText(e.target.value);
          }}
          placeholder='{"name": "Menschen A2.1", "level": "A2.1", "lessons": [...]}'
          className="w-full rounded-xl border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] p-3.5 font-mono-num text-[12.5px] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2B4C7E]/30"
        />

        {(error || preview?.err) && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 flex items-center gap-2 text-[13px] text-rose-800 dark:text-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error || preview?.err}</span>
          </div>
        )}

        {preview?.book && preview.stats && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-500/10 p-4 space-y-4">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-de text-[15px] font-bold text-slate-900 dark:text-slate-50">
                  {preview.book.name} · سطح {preview.book.level}
                </p>
                <p className="text-[12.5px] text-slate-700 dark:text-slate-300 mt-1 tabular-nums">
                  {preview.book.lessons.length} درس · {preview.stats.words} لغت · {preview.stats.stories} داستان · {preview.stats.dialogues} دیالوگ · {preview.stats.chats} چت · {preview.stats.letters} نامه · {preview.stats.grammar} گرامر · {preview.stats.verbs} فعل · {preview.stats.exercises} سؤال/تمرین
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onImportBook(preview.book!, 'new');
                  setRawText('');
                }}
                className="px-4 py-2 rounded-xl text-[13px] font-semibold bg-[#2B4C7E] text-white hover:bg-[#1e3a63] dark:bg-[#6BA3FF] dark:text-slate-950"
              >
                افزودن به‌عنوان کتاب جدید
              </button>
              {activeBook && (
                <button
                  type="button"
                  onClick={() => {
                    onImportBook(preview.book!, 'merge');
                    setRawText('');
                  }}
                  className="px-4 py-2 rounded-xl text-[13px] font-medium border border-slate-300 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  ادغام درس‌ها در {activeBook.name}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Export & Backup Actions */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={handleExport}
          className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] hover:border-[#2B4C7E]/50 dark:hover:border-[#6BA3FF]/50 p-5 text-right space-y-2 transition-colors"
        >
          <Download className="w-5 h-5 text-[#2B4C7E] dark:text-[#6BA3FF]" />
          <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
            دانلود پشتیبان کامل (JSON)
          </h3>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
            شامل کتاب‌های ساخته‌شده شما، پیشرفت SRS، پوشه‌ها و تاریخچه آزمون‌ها (کتاب‌های دانلودشده شامل نمی‌شوند)
          </p>
        </button>

        <button
          type="button"
          disabled={!activeBook || !canExportActive}
          onClick={handleExportActiveBook}
          className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] hover:border-[#2B4C7E]/50 dark:hover:border-[#6BA3FF]/50 p-5 text-right space-y-2 transition-colors disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
        >
          <FileJson className="w-5 h-5 text-[#2B4C7E] dark:text-[#6BA3FF]" />
          <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
            خروجی کتاب فعال
          </h3>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
            {!activeBook
              ? 'کتابی انتخاب نشده'
              : canExportActive
                ? `دانلود فایل JSON کتاب ${activeBook.name}`
                : DOWNLOADED_LOCK_NOTICE}
          </p>
        </button>

        <a
          href="/download-zip"
          className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] hover:border-[#2B4C7E]/50 dark:hover:border-[#6BA3FF]/50 p-5 text-right space-y-2 transition-colors block"
        >
          <Archive className="w-5 h-5 text-[#2B4C7E] dark:text-[#6BA3FF]" />
          <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
            دانلود نسخه قبلی (ZIP)
          </h3>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
            فایل بایگانی نسخه استاتیک با تمام تحلیل‌ها و ۴ چت
          </p>
        </a>
      </section>

      {/* Reload default dataset */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
            بازنشانی یا همگام‌سازی با فایل اصلی Menschen A1.2
          </h3>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
            اگر تغییری در فایل JSON اصلی داده‌اید، با این دکمه دوباره بارگذاری می‌شود.
          </p>
        </div>
        <button
          type="button"
          disabled={resetting}
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium border border-slate-300 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
        >
          <RefreshCw className={`w-4 h-4 ${resetting ? 'animate-spin' : ''}`} />
          {resetting ? 'در حال بارگذاری...' : 'بارگذاری مجدد کتاب اصلی'}
        </button>
      </section>
    </div>
  );
};
