'use client';

import React, { useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  BookOpen,
  Layers,
  MessageSquare,
  GraduationCap,
  Languages,
  ClipboardCheck,
  Sparkles,
  FileText,
  Mail,
  Volume2,
  SearchCheck,
  RefreshCw,
  Film,
  Zap,
  Flame,
  Trophy,
  Folder,
  Plus,
  Cloud,
  ShieldCheck,
  Settings,
  LogIn,
  CheckCircle2,
  Target,
} from 'lucide-react';
import type { ActiveRoute, AppState, BookData, LessonData, SentenceObj } from '../types';
import { collectLessonSentences, hasRichAnalysis } from '../lib/analyzer';
import { articleSoftBgClass, formatPluralDisplay, speakGerman } from '../lib/audio';

const HERO_IMG = '/images/berlin_study_hero_1797685575492.jpg';

interface OverviewViewProps {
  state: AppState;
  book: BookData | null;
  lesson: LessonData | null;
  user?: FirebaseUser | null;
  isAdmin?: boolean;
  totalXp?: number;
  dailyStreak?: number;
  reviewedToday?: number;
  cloudBooksCount?: number;
  onNavigate: (route: ActiveRoute, options?: { readingTab?: string; flashMode?: string }) => void;
  onOpenLibrary: () => void;
  onOpenAuth?: () => void;
  onOpenBookInLibrary?: (bookId: string) => void;
  onCreateBookQuick?: () => void;
  onOpenFolders?: () => void;
  onOpenCloudLibrary?: () => void;
  onOpenCustomAnalyzer?: () => void;
  onAnalyze?: (sentence: SentenceObj, sourceLabel?: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  state,
  book,
  lesson,
  user = null,
  isAdmin = false,
  totalXp = 0,
  dailyStreak = 1,
  reviewedToday = 0,
  cloudBooksCount = 0,
  onNavigate,
  onOpenLibrary,
  onOpenAuth,
  onOpenBookInLibrary,
  onCreateBookQuick,
  onOpenFolders,
  onOpenCloudLibrary,
  onOpenCustomAnalyzer,
  onAnalyze,
}) => {
  const [spotlightIdx, setSpotlightIdx] = useState(0);

  const spotlightPool = useMemo(() => {
    const words = lesson?.words || [];
    const withEx = words.filter((w) => w.ex);
    return withEx.length > 0 ? withEx : words;
  }, [lesson]);

  // Global personal statistics across ALL books & folders
  const personalStats = useMemo(() => {
    const totalBooks = state.books.length;
    const createdBooks = state.books.filter(
      (b) => b.source === 'created' || b.source === 'imported'
    ).length;
    const totalLessonsAll = state.books.reduce((s, b) => s + b.lessons.length, 0);
    const allWords = state.books.flatMap((b) => b.lessons.flatMap((l) => l.words || []));
    const masteredAll = allWords.filter((w) => w.status === 'mastered').length;
    const totalFolders = state.folders.length;
    const totalBookmarks = state.folders.reduce((s, f) => s + f.items.length, 0);
    const quizList = state.quizHistory || [];
    const avgQuizPct = quizList.length
      ? Math.round(quizList.reduce((s, q) => s + q.pct, 0) / quizList.length)
      : null;
    return {
      totalBooks,
      createdBooks,
      totalLessonsAll,
      totalWordsAll: allWords.length,
      masteredAll,
      totalFolders,
      totalBookmarks,
      avgQuizPct,
    };
  }, [state.books, state.folders, state.quizHistory]);

  const dailyGoal = Math.max(1, state.settings?.dailyGoal ?? 20);
  const dailyGoalPct = Math.min(100, Math.round((reviewedToday / dailyGoal) * 100));
  const displayName = user?.displayName || (user?.email ? user.email.split('@')[0] : 'کاربر مهمان');
  const initials = (user?.displayName || user?.email || 'JD').slice(0, 2).toUpperCase();

  const recentBooks = useMemo(() => {
    return [...state.books]
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))
      .slice(0, 4);
  }, [state.books]);

  const recentQuizzes = useMemo(() => (state.quizHistory || []).slice(0, 4), [state.quizHistory]);

  // Shared Personal Dashboard Header Section
  const personalHeader = (
    <div className="space-y-4">
      {/* Personal Profile Card */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-3.5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover border-2 border-indigo-500/30 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-de font-extrabold text-[20px] flex items-center justify-center shadow-md shadow-indigo-900/25 shrink-0">
                {initials}
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[20px] sm:text-[22px] font-extrabold text-slate-900 dark:text-white truncate">
                  سلام، {displayName}
                </h1>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    isAdmin
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                      : 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25'
                  }`}
                >
                  {isAdmin ? 'مدیر و ناشر' : user ? 'زبان‌آموز عضو' : 'حالت مهمان'}
                </span>
              </div>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400 truncate">
                {user?.email ? (
                  <span dir="ltr">{user.email}</span>
                ) : (
                  'برای همگام‌سازی پوشه‌ها، پیشرفت SRS و کتاب‌ها روی همه دستگاه‌ها وارد حساب گوگل شوید.'
                )}
              </p>
              <div className="flex items-center gap-4 pt-1 text-[12px] font-bold">
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 tabular-nums">
                  <Flame className="w-4 h-4" />
                  {dailyStreak} روز متوالی
                </span>
                <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-mono-num">
                  <Trophy className="w-4 h-4" />
                  {totalXp} XP
                </span>
              </div>
            </div>
          </div>

          {/* Daily Goal + Account Controls */}
          <div className="flex flex-col sm:flex-row lg:items-center gap-3 shrink-0">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] px-4 py-3 w-full sm:w-auto sm:min-w-[200px] space-y-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                  <Target className="w-3.5 h-3.5 text-emerald-500" />
                  هدف امروز
                </span>
                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                  {reviewedToday} / {dailyGoal}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${dailyGoalPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!user && onOpenAuth && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4" />
                  ورود / ثبت‌نام
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-[12.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck className="w-4 h-4" />
                  مدیریت کاتالوگ
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="w-10 h-10 rounded-xl flex items-center justify-center border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-600 dark:text-slate-300 hover:border-indigo-400 cursor-pointer"
                title="تنظیمات"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Personal Stats Strip */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          {
            label: 'کتاب‌های کتابخانه من',
            value: personalStats.totalBooks,
            sub: `${personalStats.createdBooks} ساخته شما · ${personalStats.totalLessonsAll} درس`,
            icon: BookOpen,
            tint: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
          },
          {
            label: 'لغات مسلط‌شده',
            value: personalStats.masteredAll,
            sub: `از مجموع ${personalStats.totalWordsAll} واژه`,
            icon: CheckCircle2,
            tint: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
          },
          {
            label: 'پوشه‌های شخصی',
            value: personalStats.totalFolders,
            sub: `${personalStats.totalBookmarks} مورد ذخیره‌شده`,
            icon: Folder,
            tint: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20',
          },
          {
            label: 'میانگین آزمون‌ها',
            value: personalStats.avgQuizPct !== null ? `${personalStats.avgQuizPct}%` : '—',
            sub: `${state.quizHistory.length} آزمون ثبت‌شده`,
            icon: ClipboardCheck,
            tint: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-4 flex items-start justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {item.label}
                </p>
                <p className="font-mono-num text-[22px] font-extrabold text-slate-900 dark:text-white leading-none">
                  {item.value}
                </p>
                <p className="text-[11px] text-slate-400 truncate">{item.sub}</p>
              </div>
              <span
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${item.tint}`}
              >
                <Icon className="w-4.5 h-4.5" />
              </span>
            </div>
          );
        })}
      </section>

      {/* Quick Action Bar */}
      <section className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => (onCreateBookQuick ? onCreateBookQuick() : onNavigate('library'))}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          ساخت کتاب جدید
        </button>
        <button
          type="button"
          onClick={() => (onOpenFolders ? onOpenFolders() : onNavigate('saved'))}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-800 dark:text-slate-100 hover:border-indigo-400 cursor-pointer"
        >
          <Folder className="w-4 h-4 text-amber-500" />
          مدیریت پوشه‌ها
        </button>
        {onOpenCustomAnalyzer && (
          <button
            type="button"
            onClick={onOpenCustomAnalyzer}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[12.5px] font-semibold border border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20 cursor-pointer"
          >
            <SearchCheck className="w-4 h-4" />
            تحلیل جمله جدید (هوشمند)
          </button>
        )}
        <button
          type="button"
          onClick={() => (onOpenCloudLibrary ? onOpenCloudLibrary() : onNavigate('library'))}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-800 dark:text-slate-100 hover:border-indigo-400 cursor-pointer"
        >
          <Cloud className="w-4 h-4 text-sky-500" />
          کاتالوگ کتاب‌های ابری ({cloudBooksCount})
        </button>
        <button
          type="button"
          onClick={() => onNavigate('flashcards', { flashMode: 'due' })}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-800 dark:text-slate-100 hover:border-emerald-400 cursor-pointer"
        >
          <Layers className="w-4 h-4 text-emerald-500" />
          مرور SRS
        </button>
      </section>

      {/* Personal Snapshots Row: Books + Folders + Recent Quizzes */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* My Books Snapshot */}
        <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-3.5 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-500" />
              کتاب‌های من
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="text-[12px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              همه ({state.books.length})
            </button>
          </div>
          {recentBooks.length === 0 ? (
            <p className="text-[12.5px] text-slate-500 py-4 text-center">
              هنوز کتابی ندارید.
            </p>
          ) : (
            <div className="space-y-2">
              {recentBooks.map((b) => {
                const bw = b.lessons.flatMap((l) => l.words || []);
                const bm = bw.filter((w) => w.status === 'mastered').length;
                const bp = bw.length ? Math.round((bm / bw.length) * 100) : 0;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() =>
                      onOpenBookInLibrary ? onOpenBookInLibrary(b.id) : onNavigate('library')
                    }
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1224] hover:border-indigo-400/50 text-right cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl text-white font-de text-[10.5px] font-extrabold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: b.coverColor || '#4f46e5' }}
                      >
                        {b.level}
                      </span>
                      <div className="min-w-0">
                        <p className="font-de text-[13px] font-bold text-slate-900 dark:text-white truncate">
                          {b.name}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {b.lessons.length} درس · {bw.length} لغت
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-num text-[12px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                      {bp}%
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* My Folders Snapshot */}
        <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-3.5 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Folder className="w-4 h-4 text-amber-500" />
              پوشه‌های شخصی من
            </h2>
            <button
              type="button"
              onClick={() => (onOpenFolders ? onOpenFolders() : onNavigate('saved'))}
              className="text-[12px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              مدیریت ({state.folders.length})
            </button>
          </div>
          {state.folders.length === 0 ? (
            <p className="text-[12.5px] text-slate-500 py-4 text-center">
              هنوز پوشه‌ای نساخته‌اید.
            </p>
          ) : (
            <div className="space-y-2">
              {state.folders.slice(0, 4).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() =>
                    f.items.length > 0
                      ? onNavigate('flashcards', { flashMode: `folder:${f.id}` })
                      : onOpenFolders?.()
                  }
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1224] hover:border-amber-400/50 text-right cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${f.color}20` }}
                    >
                      <Folder className="w-4 h-4" style={{ color: f.color }} />
                    </span>
                    <span className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                      {f.name}
                    </span>
                  </div>
                  <span className="font-mono-num text-[11.5px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                    {f.items.length} مورد
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recent Quiz Activity */}
        <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-3.5 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-rose-500" />
              آخرین آزمون‌ها
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('quiz')}
              className="text-[12px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              آزمون جدید
            </button>
          </div>
          {recentQuizzes.length === 0 ? (
            <p className="text-[12.5px] text-slate-500 py-4 text-center">
              هنوز آزمونی ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-2">
              {recentQuizzes.map((q) => (
                <div
                  key={q.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1224]"
                >
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold text-slate-800 dark:text-slate-100 truncate">
                      {q.mode}
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {q.correct} از {q.total} پاسخ درست
                    </p>
                  </div>
                  <span
                    className={`font-mono-num text-[13px] font-extrabold shrink-0 ${
                      q.pct >= 75
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : q.pct >= 50
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {q.pct}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );

  if (!book || !lesson) {
    return (
      <div className="space-y-6">
        {personalHeader}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-12 text-center space-y-4">
          <p className="text-[17px] font-bold text-slate-900 dark:text-slate-100">
            هنوز درسی برای مطالعه فعال نشده است.
          </p>
          <p className="text-[14px] text-slate-500 dark:text-slate-400">
            یک کتاب بسازید، فایل JSON وارد کنید یا از کاتالوگ ابری دانلود نمایید.
          </p>
          <button
            type="button"
            onClick={onOpenLibrary}
            className="px-5 py-2.5 rounded-xl text-[13.5px] font-semibold bg-indigo-600 text-white hover:bg-indigo-500 transition-colors cursor-pointer"
          >
            باز کردن کتابخانه
          </button>
        </div>
      </div>
    );
  }

  const now = Date.now();
  const words = lesson.words || [];
  const dueCount = words.filter((w) => !w.srs?.nextReview || w.srs.nextReview <= now).length;
  const masteredCount = words.filter((w) => w.status === 'mastered').length;
  const masteryPct = words.length ? Math.round((masteredCount / words.length) * 100) : 0;

  const derCount = words.filter((w) => w.art?.toLowerCase() === 'der').length;
  const dieCount = words.filter((w) => w.art?.toLowerCase() === 'die').length;
  const dasCount = words.filter((w) => w.art?.toLowerCase() === 'das').length;
  const otherCount = Math.max(0, words.length - derCount - dieCount - dasCount);
  const totalSafe = Math.max(1, words.length);

  const grammarList = lesson.grammar || [];
  const grammarStudied = grammarList.filter(
    (g) => state.grammarSeen[`${book.id}:${lesson.id}:${g.id}`]
  ).length;
  const verbsCount = lesson.verbs?.length || 0;
  const storiesCount = lesson.stories?.length || 0;
  const dialoguesCount = lesson.dialogues?.length || 0;
  const chatsCount = lesson.chats?.length || 0;
  const lettersCount = lesson.letters?.length || 0;
  const totalReading = storiesCount + dialoguesCount + chatsCount + lettersCount;
  const exercisesCount = (lesson.exercises?.length || 0) + (lesson.quiz?.questions?.length || 0);

  const allLessonSentences = collectLessonSentences(lesson);
  const analyzedSentences = allLessonSentences.filter((s) => hasRichAnalysis(s)).length;

  const lessonQuizzes = (state.quizHistory || []).filter(
    (q) => q.bookId === book.id && q.lessonId === lesson.id
  );
  const lastQuiz = lessonQuizzes[0];

  const spotlight = spotlightPool[spotlightIdx % Math.max(1, spotlightPool.length)] || null;

  const ringR = 40;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC - (masteryPct / 100) * ringC;

  return (
    <div className="space-y-6">
      {/* Personal User Dashboard Section */}
      {personalHeader}

      {/* Active Lesson Hero Launchpad */}
      <section className="relative overflow-hidden rounded-3xl border border-indigo-500/20 dark:border-indigo-400/20 bg-[#10162d] text-white min-h-[240px] flex flex-col justify-between">
        <img
          src={HERO_IMG}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-[#0b1024]/95 via-[#0f1632]/82 to-[#0b1024]/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b1024]/85 via-transparent to-transparent" />

        <div className="relative z-10 p-4 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6">
          <div className="space-y-3 max-w-2xl">
            <p className="text-[12.5px] font-medium text-indigo-200/90">
              درس فعال شما · {book.name} · سطح {book.level} · {analyzedSentences} جمله تحلیل‌شده
            </p>
            <h2 className="font-de text-[24px] sm:text-[32px] font-extrabold tracking-tight leading-tight text-white">
              {lesson.title}
            </h2>
            <p className="text-[13.5px] text-slate-200/90 leading-relaxed max-w-xl">
              همه‌ی لغات، صرف افعال، نکات گرامر، داستان‌ها و چت‌های واقعی این درس همراه با تحلیل کامل و هوشمند جملات آماده یادگیری است.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('flashcards', { flashMode: 'due' })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-[13.5px] font-bold bg-indigo-500 hover:bg-indigo-400 text-white shadow-lg shadow-indigo-950/50 transition-all cursor-pointer whitespace-nowrap"
              >
                <Layers className="w-4 h-4" />
                شروع مرور SRS
                <span className="font-mono-num text-[12px] bg-white/20 px-2 py-0.5 rounded-lg">
                  {dueCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reading', { readingTab: 'chat' })}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-[13.5px] font-semibold bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-white transition-all cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="w-4 h-4" />
                چت‌ها و داستان‌ها
              </button>
              <button
                type="button"
                onClick={() => onNavigate('media')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-[13px] font-semibold bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-white transition-all cursor-pointer whitespace-nowrap"
              >
                <Film className="w-4 h-4" />
                فیلم و صوت
              </button>
              <button
                type="button"
                onClick={() => onNavigate('practice')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-[13px] font-semibold bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-white transition-all cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-4 h-4" />
                آزمایشگاه تمرین
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4 bg-slate-950/45 backdrop-blur-md border border-white/12 rounded-2xl px-5 py-4 self-start lg:self-center shrink-0">
            <div className="relative w-24 h-24 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r={ringR}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={ringR}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringC}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-num text-[21px] font-extrabold text-white">
                  {masteryPct}%
                </span>
                <span className="text-[10px] text-emerald-300/90 font-medium">تسلط</span>
              </div>
            </div>
            <div className="space-y-1 text-right">
              <p className="text-[13px] font-bold text-white tabular-nums">
                {masteredCount} از {words.length} لغت
              </p>
              <p className="text-[12px] text-slate-300 tabular-nums">
                {grammarStudied} / {grammarList.length} گرامر
              </p>
              <p className="text-[12px] text-emerald-300/90 tabular-nums">
                هدف روزانه: {dailyGoal} کارت
              </p>
              <p className="text-[12px] text-slate-300 tabular-nums">
                {lastQuiz ? `آخرین آزمون: ${lastQuiz.pct}%` : `${exercisesCount} تمرین آماده`}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Row: Article DNA + Word Spotlight */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
                ترکیب لغات درس
              </h2>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                تفکیک جنسیت و نوع {words.length} واژه
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('words')}
              className="text-[12.5px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              همه لغات
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-3.5 rounded-full overflow-hidden flex gap-0.5 bg-slate-100 dark:bg-slate-800/80">
            {derCount > 0 && (
              <div
                className="bg-sky-500 h-full transition-all"
                style={{ width: `${(derCount / totalSafe) * 100}%` }}
                title={`der: ${derCount}`}
              />
            )}
            {dieCount > 0 && (
              <div
                className="bg-rose-500 h-full transition-all"
                style={{ width: `${(dieCount / totalSafe) * 100}%` }}
                title={`die: ${dieCount}`}
              />
            )}
            {dasCount > 0 && (
              <div
                className="bg-emerald-500 h-full transition-all"
                style={{ width: `${(dasCount / totalSafe) * 100}%` }}
                title={`das: ${dasCount}`}
              />
            )}
            {otherCount > 0 && (
              <div
                className="bg-indigo-400 h-full transition-all"
                style={{ width: `${(otherCount / totalSafe) * 100}%` }}
                title={`سایر: ${otherCount}`}
              />
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              {
                label: 'der',
                sub: 'مذکر',
                count: derCount,
                color: 'text-sky-600 dark:text-sky-400',
                dot: 'bg-sky-500',
              },
              {
                label: 'die',
                sub: 'مونث',
                count: dieCount,
                color: 'text-rose-600 dark:text-rose-400',
                dot: 'bg-rose-500',
              },
              {
                label: 'das',
                sub: 'خنثی',
                count: dasCount,
                color: 'text-emerald-600 dark:text-emerald-400',
                dot: 'bg-emerald-500',
              },
              {
                label: 'سایر',
                sub: 'بدون آرتیکل',
                count: otherCount,
                color: 'text-indigo-600 dark:text-indigo-400',
                dot: 'bg-indigo-400',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-slate-50 dark:bg-[#0d1224] border border-slate-200/70 dark:border-slate-800/80 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className={`font-de text-[12.5px] font-bold ${item.color}`}>
                    {item.label}
                  </span>
                  <span className={`w-2 h-2 rounded-full ${item.dot}`} />
                </div>
                <p className="font-mono-num text-[20px] font-extrabold text-slate-900 dark:text-white mt-1.5">
                  {item.count}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>

        {spotlight && (
          <div className="lg:col-span-7 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-gradient-to-br from-white via-indigo-50/40 to-white dark:from-[#161e38] dark:via-[#131a30] dark:to-[#11172b] p-4 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4.5 h-4.5 text-amber-500" />
                <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white">
                  پیشنهاد مرور سریع
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSpotlightIdx((i) => i + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                لغت بعدی
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5" dir="ltr">
                <div className="flex items-center gap-2.5 flex-wrap">
                  {spotlight.art && spotlight.art !== '–' && (
                    <span
                      className={`font-de text-[15px] font-bold px-2.5 py-0.5 rounded-lg ${articleSoftBgClass(
                        spotlight.art
                      )}`}
                    >
                      {spotlight.art}
                    </span>
                  )}
                  <span className="font-de text-[28px] sm:text-[32px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {spotlight.de}
                  </span>
                  {(state.settings?.showPlural ?? true) &&
                    (() => {
                      const pluralText = formatPluralDisplay(spotlight.plural);
                      if (!pluralText) return null;
                      return (
                        <span
                          dir="rtl"
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[12.5px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25"
                        >
                          <span className="text-[11px] opacity-80">جمع:</span>
                          <span dir="ltr" className="font-de font-bold">
                            {pluralText}
                          </span>
                        </span>
                      );
                    })()}
                </div>
                <p
                  dir="rtl"
                  className="text-[19px] font-bold text-indigo-700 dark:text-indigo-300 text-right"
                >
                  {spotlight.fa}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  speakGerman(
                    spotlight.speak ||
                      (spotlight.art && spotlight.art !== '–'
                        ? `${spotlight.art} ${spotlight.de}`
                        : spotlight.de),
                    spotlight.audioUrl
                  )
                }
                className="w-12 h-12 rounded-2xl flex items-center justify-center bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-900/30 transition-all cursor-pointer shrink-0"
                aria-label="تلفظ"
              >
                <Volume2 className="w-5.5 h-5.5" />
              </button>
            </div>

            {spotlight.ex && (
              <div className="rounded-2xl bg-slate-100/80 dark:bg-[#0d1224]/85 border border-slate-200/80 dark:border-slate-800/80 p-4 space-y-2">
                <p
                  dir="ltr"
                  className="font-de text-[15px] font-medium text-slate-900 dark:text-slate-100 text-left"
                >
                  {spotlight.ex}
                </p>
                {spotlight.exMean && (
                  <p className="text-[13.5px] text-slate-600 dark:text-slate-300">
                    {spotlight.exMean}
                  </p>
                )}
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => speakGerman(spotlight.ex!, spotlight.exAudio)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-500 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    شنیدن جمله
                  </button>
                  {onAnalyze && (
                    <button
                      type="button"
                      onClick={() =>
                        onAnalyze(
                          {
                            id: `${spotlight.id}-ex`,
                            de: spotlight.ex!,
                            fa: spotlight.exMean || '',
                            audio: spotlight.exAudio,
                            ...(spotlight.exAnalysis || {}),
                          },
                          `مثال ${spotlight.de}`
                        )
                      }
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      <SearchCheck className="w-3.5 h-3.5" />
                      تحلیل کامل جمله
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Rich Module Bento Grid */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-slate-900 dark:text-white">
            بخش‌های آموزشی درس
          </h2>
          <span className="text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums">
            {totalReading} متن · {grammarList.length} گرامر · {verbsCount} فعل
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              title: 'داستان‌ها',
              count: storiesCount,
              unit: 'داستان',
              desc: 'متون روایی سطح‌بندی‌شده با تحلیل کامل هر جمله',
              icon: FileText,
              tint: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/20',
              action: () => onNavigate('reading', { readingTab: 'story' }),
            },
            {
              title: 'چت‌های روزمره',
              count: chatsCount,
              unit: 'چت واقعی',
              desc: 'مکالمات طبیعی واتساپی آلمانی با تحلیل واژه‌به‌واژه',
              icon: MessageSquare,
              tint: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
              action: () => onNavigate('reading', { readingTab: 'chat' }),
            },
            {
              title: 'دیالوگ‌ها و نامه‌ها',
              count: dialoguesCount + lettersCount,
              unit: 'متن',
              desc: `${dialoguesCount} دیالوگ روزمره · ${lettersCount} نامه رسمی و غیررسمی`,
              icon: Mail,
              tint: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/20',
              action: () => onNavigate('reading', { readingTab: 'dialogue' }),
            },
            {
              title: 'گرامر و قواعد',
              count: grammarList.length,
              unit: 'درس',
              desc: 'توضیح روان فارسی، قواعد کلیدی و اشتباهات رایج',
              icon: GraduationCap,
              tint: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
              action: () => onNavigate('grammar'),
            },
            {
              title: 'استودیوی افعال',
              count: verbsCount,
              unit: 'فعل',
              desc: 'جدول صرف حال، گذشته، پرفکت و تلفظ تک‌تک صیغه‌ها',
              icon: Languages,
              tint: 'bg-violet-500/12 text-violet-600 dark:text-violet-400 border-violet-500/20',
              action: () => onNavigate('verbs'),
            },
            {
              title: 'آزمون و تمرین',
              count: exercisesCount,
              unit: 'سؤال',
              desc: '۵ حالت آزمون: رسمی، گرامر، آرتیکل، صرف و لغت',
              icon: ClipboardCheck,
              tint: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/20',
              action: () => onNavigate('quiz'),
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={card.action}
                className="card-lift rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] hover:border-indigo-400/50 dark:hover:border-indigo-400/40 p-3.5 sm:p-5 text-right flex flex-col justify-between gap-3 sm:gap-4 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${card.tint}`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="text-left">
                    <span className="font-mono-num text-[24px] font-extrabold text-slate-900 dark:text-white leading-none">
                      {card.count}
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      {card.unit}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
                    {card.title}
                  </h3>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
