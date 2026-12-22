'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  Plus,
  FolderOpen,
  Crown,
  Settings,
  FileJson,
  Bot,
  BookOpen,
  Globe,
  Lock,
  Zap,
  Brain,
  Star,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Play,
  Layers,
} from 'lucide-react';
import type { ActiveRoute, AppState, BookData } from '@/types';
import type { CatalogBookMeta } from '@/lib/cloudCatalog';
import { getBookSourceLabel, isDownloadedBook } from '@/lib/bookPermissions';
import { isNounArticle } from '@/lib/audio';
import {
  computeSrsDashboardStats,
  formatIntervalFa,
  getLessonStageIds,
  loadDuolingoProgress,
  type DuolingoProgressMap,
} from '@/lib/srsEngine';

interface UserDashboardViewProps {
  state: AppState;
  cloudBooks: CatalogBookMeta[];
  user: FirebaseUser | null;
  isAdmin: boolean;
  hasActiveSubscription: boolean;
  subscriptionPlanName?: string;
  subscriptionExpiresAt?: number;
  totalXp: number;
  dailyStreak: number;
  reviewedToday: number;
  onNavigate: (
    route: ActiveRoute,
    options?: { readingTab?: string; flashMode?: string; practiceTab?: string }
  ) => void;
  onOpenBook: (bookId: string, lessonId?: string, subRoute?: ActiveRoute) => void;
  onCreateBook: () => void;
  onOpenSubscription: () => void;
  onOpenAuth: () => void;
}

function getBookProgress(book: BookData) {
  const words = book.lessons.flatMap((l) => l.words || []);
  const mastered = words.filter((w) => w.status === 'mastered').length;
  const pct = words.length ? Math.round((mastered / words.length) * 100) : 0;
  return { totalWords: words.length, mastered, pct };
}

function tierLabel(tier?: string, price?: number): string {
  if (tier === 'paid') {
    return price ? `فروشی (${price.toLocaleString('fa-IR')} تومان)` : 'فروشی';
  }
  if (tier === 'subscription') return 'ویژه اشتراک';
  return 'رایگان';
}

export const UserDashboardView: React.FC<UserDashboardViewProps> = ({
  state,
  cloudBooks,
  user,
  isAdmin,
  hasActiveSubscription,
  subscriptionPlanName,
  subscriptionExpiresAt,
  totalXp,
  dailyStreak,
  reviewedToday,
  onNavigate,
  onOpenBook,
  onCreateBook,
  onOpenSubscription,
  onOpenAuth,
}) => {
  const displayName =
    user?.displayName || (user?.email ? user.email.split('@')[0] : 'کاربر مهمان');

  const stats = useMemo(() => {
    const allWords = state.books.flatMap((b) => b.lessons.flatMap((l) => l.words || []));
    const mastered = allWords.filter((w) => w.status === 'mastered').length;
    const quizList = state.quizHistory || [];
    const avgQuiz = quizList.length
      ? Math.round(quizList.reduce((s, q) => s + q.pct, 0) / quizList.length)
      : null;
    const savedCount = state.folders.reduce((s, f) => s + f.items.length, 0);
    return {
      totalBooks: state.books.length,
      totalWords: allWords.length,
      mastered,
      avgQuiz,
      savedCount,
    };
  }, [state.books, state.folders, state.quizHistory]);

  const recentBooks = useMemo(() => {
    return [...state.books]
      .sort((a, b) => {
        if (a.id === state.activeBookId) return -1;
        if (b.id === state.activeBookId) return 1;
        return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
      })
      .slice(0, 4);
  }, [state.books, state.activeBookId]);

  const myCreatedBooks = useMemo(
    () =>
      state.books.filter(
        (b) => b.source === 'created' || b.source === 'imported' || b.source === 'default'
      ),
    [state.books]
  );

  const myPublishedBooks = useMemo(() => {
    if (!user?.uid) return [];
    return cloudBooks.filter((cb) => cb.authorUid === user.uid);
  }, [cloudBooks, user?.uid]);

  const dailyGoal = Math.max(1, state.settings?.dailyGoal ?? 20);
  const dailyPct = Math.min(100, Math.round((reviewedToday / dailyGoal) * 100));

  const expiresLabel = useMemo(() => {
    if (!subscriptionExpiresAt) return null;
    try {
      return new Date(subscriptionExpiresAt).toLocaleDateString('fa-IR');
    } catch {
      return null;
    }
  }, [subscriptionExpiresAt]);

  const remainingSubLabel = useMemo(() => {
    if (!hasActiveSubscription || !subscriptionExpiresAt) return null;
    const msLeft = subscriptionExpiresAt - Date.now();
    if (msLeft <= 0) return 'منقضی‌شده';
    const dayMs = 24 * 60 * 60 * 1000;
    if (msLeft < dayMs) {
      const hours = Math.max(1, Math.ceil(msLeft / (60 * 60 * 1000)));
      return `${hours} ساعت مانده`;
    }
    return `${Math.ceil(msLeft / dayMs)} روز مانده`;
  }, [hasActiveSubscription, subscriptionExpiresAt]);

  const [duoProgress, setDuoProgress] = useState<DuolingoProgressMap>({});
  useEffect(() => {
    setDuoProgress(loadDuolingoProgress());
  }, [state.activeBookId, state.activeLessonId]);

  const activeBook = useMemo(
    () => state.books.find((b) => b.id === state.activeBookId) || state.books[0] || null,
    [state.books, state.activeBookId]
  );

  const activeLesson = useMemo(() => {
    if (!activeBook) return null;
    return (
      activeBook.lessons.find((l) => l.id === state.activeLessonId) ||
      activeBook.lessons[0] ||
      null
    );
  }, [activeBook, state.activeLessonId]);

  const duoStats = useMemo(() => {
    let totalStages = 0;
    let completedStages = 0;
    let totalStars = 0;
    let accSum = 0;
    let accCount = 0;
    let activeStages = 0;
    let activeCompleted = 0;
    let activeStars = 0;

    for (const book of state.books) {
      for (const lesson of book.lessons || []) {
        const ids = getLessonStageIds(book.id, lesson);
        const isActive = book.id === activeBook?.id && lesson.id === activeLesson?.id;
        for (const id of ids) {
          totalStages += 1;
          if (isActive) activeStages += 1;
          const p = duoProgress[id];
          if (p && p.stars > 0) {
            completedStages += 1;
            totalStars += p.stars;
            accSum += p.bestAccuracy || 0;
            accCount += 1;
            if (isActive) {
              activeCompleted += 1;
              activeStars += p.stars;
            }
          }
        }
      }
    }

    return {
      totalStages,
      completedStages,
      totalStars,
      maxStars: totalStages * 3,
      overallPct: totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0,
      avgAccuracy: accCount > 0 ? Math.round(accSum / accCount) : null,
      activeStages,
      activeCompleted,
      activePct: activeStages > 0 ? Math.round((activeCompleted / activeStages) * 100) : 0,
      activeStars,
    };
  }, [state.books, duoProgress, activeBook?.id, activeLesson?.id]);

  const srsStats = useMemo(() => computeSrsDashboardStats(state.books), [state.books]);
  const totalDueNow = srsStats.lapsedCount + srsStats.dueCount;
  const maxForecast = Math.max(1, ...srsStats.forecast.map((d) => d.count));

  return (
    <div className="space-y-10 pb-8">
      {/* 1. Profile & Subscription Header */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-7 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5 min-w-0">
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {isAdmin ? 'مدیر و ناشر' : user ? 'حساب کاربری همگام‌شده' : 'حالت مهمان'}
            {user?.email ? ` · ${user.email}` : ''}
          </p>
          <h1 className="text-[26px] sm:text-[30px] font-extrabold text-slate-900 dark:text-white truncate">
            سلام، {displayName}
          </h1>
          <p className="text-[14px] text-slate-600 dark:text-slate-300">
            هدف امروز: {reviewedToday} از {dailyGoal} لغت ({dailyPct}%) · مجموع امتیاز:{' '}
            <span className="font-mono-num font-bold text-slate-900 dark:text-white">
              {totalXp} XP
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2.5 rounded-xl text-[13.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer transition-colors whitespace-nowrap"
            >
              ورود با گوگل برای ذخیره ابری
            </button>
          )}
          <button
            type="button"
            onClick={onCreateBook}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            ساخت کتاب جدید
          </button>
          <button
            type="button"
            onClick={onOpenSubscription}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] text-slate-800 dark:text-slate-100 hover:border-indigo-400 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Crown className="w-4 h-4 text-amber-500" />
            {isAdmin
              ? 'دسترسی کامل مدیر'
              : hasActiveSubscription
                ? `${subscriptionPlanName || 'اشتراک فعال'}${
                    remainingSubLabel
                      ? ` · ${remainingSubLabel}`
                      : expiresLabel
                        ? ` تا ${expiresLabel}`
                        : ''
                  }`
                : 'اشتراک ویژه'}
          </button>
        </div>
      </section>

      {/* 2. Clean 4-Column KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-5 space-y-1">
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400">کتاب‌های شما</p>
          <p className="font-mono-num text-[26px] font-extrabold text-slate-900 dark:text-white">
            {stats.totalBooks}
          </p>
          <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
            {myCreatedBooks.length} کتاب قابل ویرایش
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-5 space-y-1">
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400">لغات مسلط‌شده</p>
          <p className="font-mono-num text-[26px] font-extrabold text-slate-900 dark:text-white">
            {stats.mastered}
          </p>
          <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
            از {stats.totalWords} لغت کل
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-5 space-y-1">
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400">تداوم روزانه</p>
          <p className="font-mono-num text-[26px] font-extrabold text-slate-900 dark:text-white">
            {dailyStreak}
          </p>
          <p className="text-[12px] text-slate-500 dark:text-slate-400">روز پیاپی مطالعه</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-5 space-y-1">
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400">میانگین آزمون</p>
          <p className="font-mono-num text-[26px] font-extrabold text-slate-900 dark:text-white">
            {stats.avgQuiz !== null ? `${stats.avgQuiz}%` : '—'}
          </p>
          <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
            {(state.quizHistory || []).length} آزمون ثبت‌شده
          </p>
        </div>
      </section>

      {/* 2.5 Duolingo Practice Quick Launch & Progress */}
      <section className="relative overflow-hidden rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-[#0f2922] via-[#102033] to-[#161936] text-white p-6 sm:p-7 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-[12px] font-bold">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                <Zap className="w-3.5 h-3.5" />
                مسیر تمرین دولینگویی
              </span>
              {activeBook && activeLesson && (
                <span className="text-slate-200/85 truncate">
                  {activeBook.name} · {activeLesson.title}
                </span>
              )}
            </div>

            <h2 className="text-[22px] sm:text-[26px] font-extrabold leading-snug">
              ادامه یادگیری گام‌به‌گام و مرور هوشمند انکی
            </h2>

            <p className="text-[13.5px] text-slate-200/85 leading-relaxed">
              هر لغتی که در تمرین دولینگویی کار می‌کنید، خودکار وارد سیستم تکرار فاصله‌دار انکی می‌شود تا دقیقاً قبل از فراموشی دوباره یادآوری شود.
            </p>

            {/* Quick Progress Bars */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="rounded-2xl bg-black/25 border border-white/10 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-emerald-200 font-bold">پیشرفت درس فعال</span>
                  <span className="font-mono-num font-bold text-white">
                    {duoStats.activeCompleted} / {duoStats.activeStages} مرحله ({duoStats.activePct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-teal-300 transition-all"
                    style={{ width: `${duoStats.activePct}%` }}
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-black/25 border border-white/10 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-amber-200 font-bold flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-amber-400" fill="currentColor" />
                    کل مسیر و ستاره‌ها
                  </span>
                  <span className="font-mono-num font-bold text-white">
                    {duoStats.totalStars} ★ · {duoStats.overallPct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-amber-400 to-orange-400 transition-all"
                    style={{ width: `${duoStats.overallPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Direct Action Buttons */}
          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0 lg:min-w-[230px]">
            <button
              type="button"
              onClick={() => onNavigate('practice', { practiceTab: 'lesson-path' })}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-[14px] font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white shadow-lg shadow-emerald-950/40 cursor-pointer transition-all"
            >
              <Play className="w-4 h-4" fill="currentColor" />
              ادامه تمرین دولینگویی
            </button>
            <button
              type="button"
              onClick={() => onNavigate('practice', { practiceTab: 'anki-review' })}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-[13.5px] font-extrabold bg-indigo-500 hover:bg-indigo-400 text-white cursor-pointer transition-all"
            >
              <Brain className="w-4 h-4" />
              مرور انکی
              {totalDueNow > 0 && (
                <span className="font-mono-num text-[11.5px] px-2 py-0.5 rounded-lg bg-rose-500 text-white">
                  {totalDueNow}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('practice', { practiceTab: 'all-books' })}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-[12.5px] font-bold bg-white/10 hover:bg-white/20 border border-white/15 text-white cursor-pointer transition-all"
            >
              <BookOpen className="w-4 h-4" />
              مسیر جامع همه کتاب‌ها
            </button>
          </div>
        </div>
      </section>

      {/* 2.75 Anki Spaced Repetition Monitor & 7-Day Forecast */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-[19px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Brain className="w-5 h-5 text-indigo-500" />
              پایش حافظه و یادآوری هوشمند (انکی)
            </h2>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
              نظارت کامل روی لغاتی که در تمرین دولینگویی و فلش‌کارت کار کرده‌اید تا هیچ واژه‌ای فراموش نشود.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('practice', { practiceTab: 'anki-review' })}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer self-start sm:self-auto"
          >
            <Layers className="w-4 h-4" />
            باز کردن صف مرور انکی
          </button>
        </div>

        {/* Memory Lifecycle Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
          {[
            {
              label: 'فراموش‌شده / سخت',
              value: srsStats.lapsedCount,
              sub: 'اولویت اول مرور',
              cls: 'border-rose-500/25 bg-rose-500/8 text-rose-600 dark:text-rose-300',
            },
            {
              label: 'سررسید امروز',
              value: srsStats.dueCount,
              sub: 'موعد مرور رسیده',
              cls: 'border-amber-500/25 bg-amber-500/8 text-amber-700 dark:text-amber-300',
            },
            {
              label: 'در حال یادگیری',
              value: srsStats.learningCount,
              sub: `${srsStats.duolingoTrackedCount} از دولینگو`,
              cls: 'border-indigo-500/25 bg-indigo-500/8 text-indigo-700 dark:text-indigo-300',
            },
            {
              label: 'تثبیت‌شده',
              value: srsStats.matureCount,
              sub: 'حافظه بلندمدت',
              cls: 'border-emerald-500/25 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300',
            },
            {
              label: 'ضریب ماندگاری',
              value: srsStats.retentionRate !== null ? `${srsStats.retentionRate}%` : '—',
              sub: duoStats.avgAccuracy !== null ? `دقت دولینگو ${duoStats.avgAccuracy}%` : 'از کل مرورها',
              cls: 'border-sky-500/25 bg-sky-500/8 text-sky-700 dark:text-sky-300',
            },
          ].map((item) => (
            <div key={item.label} className={`rounded-2xl border p-3.5 sm:p-4 space-y-1 last:col-span-2 sm:last:col-span-1 ${item.cls}`}>
              <p className="text-[11.5px] font-bold opacity-85 truncate">{item.label}</p>
              <p className="font-mono-num text-[22px] sm:text-[24px] font-extrabold leading-none">{item.value}</p>
              <p className="text-[11px] opacity-75 truncate">{item.sub}</p>
            </div>
          ))}
        </div>

        {/* Forecast Chart + Priority Review Queue */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* 7-Day Anki Forecast */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white">
                  پیش‌بینی مرور ۷ روز آینده
                </h3>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                  تعداد لغاتی که در هر روز موعد مرورشان می‌رسد
                </p>
              </div>
              <Clock className="w-4.5 h-4.5 text-indigo-500 shrink-0" />
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-2 items-end h-36 pt-2">
              {srsStats.forecast.map((day) => {
                const heightPct = day.count > 0 ? Math.max(12, Math.round((day.count / maxForecast) * 100)) : 4;
                const isToday = day.dayIndex === 0;
                return (
                  <div key={day.dayIndex} className="flex flex-col items-center gap-1.5 h-full justify-end min-w-0">
                    <span className="font-mono-num text-[10.5px] sm:text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      {day.count > 0 ? day.count : '۰'}
                    </span>
                    <div className="w-full max-w-[34px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-lg transition-all ${
                          day.count === 0
                            ? 'bg-slate-200/70 dark:bg-slate-800'
                            : isToday
                            ? 'bg-gradient-to-t from-rose-500 to-amber-400'
                            : 'bg-gradient-to-t from-indigo-600 to-sky-400'
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`${day.label}: ${day.count} لغت`}
                      />
                    </div>
                    <span className="text-[9.5px] sm:text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {day.shortLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Priority Words Needing Attention */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white">
                  لغاتی که باید مرور شوند ({totalDueNow})
                </h3>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                  اولویت با لغات اشتباه‌شده و تمرین‌های دولینگویی است
                </p>
              </div>
              {srsStats.duolingoDueCount > 0 && (
                <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 shrink-0">
                  {srsStats.duolingoDueCount} مورد از دولینگو
                </span>
              )}
            </div>

            {srsStats.urgentWords.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto" />
                <p className="text-[13.5px] font-bold text-slate-700 dark:text-slate-200">
                  همه لغات مرور شده‌اند و فعلاً هیچ موردی در خطر فراموشی نیست.
                </p>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  با ادامه مسیر دولینگویی یا فلش‌کارت، زمان‌بندی مرورها خودکار این‌جا نمایش داده می‌شود.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {srsStats.urgentWords.slice(0, 6).map((item) => {
                  const realArt = isNounArticle(item.word.art) ? item.word.art : null;
                  const srcLabel =
                    item.word.srs?.lastSource === 'duolingo'
                      ? 'دولینگو'
                      : item.word.srs?.lastSource === 'review'
                      ? 'انکی'
                      : 'فلش‌کارت';
                  return (
                    <div
                      key={`${item.bookId}:${item.lessonId}:${item.word.id}`}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        {item.memoryState === 'lapsed' ? (
                          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                        ) : (
                          <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span dir="ltr" className="font-de text-[14px] font-extrabold text-slate-900 dark:text-white">
                              {realArt ? `${realArt} ${item.word.de}` : item.word.de}
                            </span>
                            <span className="text-[12.5px] text-slate-500 dark:text-slate-400 truncate">
                              {item.word.fa}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 truncate">
                            {item.bookName} · {item.lessonTitle} · منبع: {srcLabel}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`hidden sm:inline-block px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${
                            item.memoryState === 'lapsed'
                              ? 'bg-rose-500/12 text-rose-600 dark:text-rose-300 border-rose-500/25'
                              : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
                          }`}
                        >
                          {item.memoryState === 'lapsed' ? 'فراموش‌شده' : item.nextReviewLabel}
                        </span>
                        <span className="hidden md:inline-block font-mono-num text-[11px] text-slate-400">
                          {item.word.srs?.intervalDays
                            ? formatIntervalFa(item.word.srs.intervalDays * 24 * 60)
                            : 'جدید'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Continue Studying / Recent Books */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[19px] font-bold text-slate-900 dark:text-white">
            آخرین کتاب‌های در حال مطالعه
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            رفتن به کتابخانه
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentBooks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-8 text-center space-y-3">
            <BookOpen className="w-7 h-7 mx-auto text-slate-400" />
            <p className="text-[14px] text-slate-600 dark:text-slate-300">
              هنوز کتابی در حساب تو نیست. از کتابخانه دانلود کن یا اولین کتابت را بساز.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentBooks.map((book) => {
              const p = getBookProgress(book);
              const downloaded = isDownloadedBook(book);
              return (
                <div
                  key={book.id}
                  onClick={() => onOpenBook(book.id)}
                  className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] hover:border-indigo-500/60 p-5 space-y-4 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-[12px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <span>سطح {book.level}</span>
                        <span aria-hidden="true">·</span>
                        <span>{book.lessons.length} درس</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          {downloaded && <Lock className="w-3 h-3" />}
                          {getBookSourceLabel(book)}
                        </span>
                      </p>
                      <h3 className="font-de text-[17px] font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 truncate transition-colors">
                        {book.name}
                      </h3>
                    </div>
                    {book.coverImage ? (
                      <img
                        src={book.coverImage}
                        alt={book.name}
                        className="w-10 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <span
                        className="w-3 h-10 rounded-full shrink-0"
                        style={{ backgroundColor: book.coverColor || '#4f46e5' }}
                      />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>
                        {p.mastered} از {p.totalWords} لغت مسلط
                      </span>
                      <span className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                        {p.pct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400 transition-all"
                        style={{ width: `${p.pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Published Books Monitor + Personal Folders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-4 border-t border-slate-200 dark:border-slate-800">
        {/* Published Books */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[18px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400" />
              کتاب‌های منتشرشده شما
            </h2>
            <span className="text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums">
              {myPublishedBooks.length} کتاب عمومی
            </span>
          </div>

          {myPublishedBooks.length === 0 ? (
            <p className="text-[13.5px] text-slate-500 dark:text-slate-400 leading-relaxed py-4">
              {user
                ? 'هنوز کتابی از طرف شما در کتابخانه عمومی منتشر نشده است. از داخل محیط هر کتاب شخصی‌ات می‌توانی آن را رایگان یا فروشی منتشر کنی.'
                : 'برای مدیریت و نظارت بر کتاب‌های منتشرشده ابتدا با حساب گوگل وارد شو.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border-y border-slate-200/80 dark:border-slate-800">
              {myPublishedBooks.map((cb) => {
                const localMatch = state.books.find(
                  (b) => b.id === cb.id || b.cloudBookId === cb.id
                );
                return (
                  <div
                    key={cb.id}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-de text-[15px] font-bold text-slate-900 dark:text-white truncate">
                        {cb.name}
                      </p>
                      <p className="text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                        سطح {cb.level} · {cb.lessonCount} درس · {cb.wordCount} لغت ·{' '}
                        {tierLabel(cb.accessTier, cb.priceToman)}
                      </p>
                    </div>
                    {localMatch && (
                      <button
                        type="button"
                        onClick={() => onOpenBook(localMatch.id)}
                        className="text-[13px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        مدیریت
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Saved Folders */}
        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[18px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FolderOpen className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400" />
              پوشه‌های ذخیره
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('saved')}
              className="text-[13px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              مدیریت ({stats.savedCount})
            </button>
          </div>

          <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border-y border-slate-200/80 dark:border-slate-800">
            {state.folders.slice(0, 5).map((folder) => (
              <button
                key={folder.id}
                type="button"
                onClick={() => onNavigate('saved')}
                className="w-full py-3 flex items-center justify-between gap-3 text-right hover:opacity-80 cursor-pointer transition-opacity"
              >
                <span className="flex items-center gap-2.5 text-[14px] font-medium text-slate-800 dark:text-slate-100 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: folder.color }}
                  />
                  {folder.name}
                </span>
                <span className="font-mono-num text-[12.5px] text-slate-500 dark:text-slate-400 shrink-0">
                  {folder.items.length} مورد
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* 5. Quiet Tools & Settings Row */}
      <section className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="text-[14px] font-semibold text-slate-500 dark:text-slate-400">
          ابزارها و تنظیمات حساب
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('ai')}
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] hover:border-indigo-400 text-[13.5px] font-semibold text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
          >
            <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            معلم هوش مصنوعی
          </button>

          <button
            type="button"
            onClick={() => onNavigate('json')}
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] hover:border-indigo-400 text-[13.5px] font-semibold text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
          >
            <FileJson className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            ورود و پشتیبان JSON
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] hover:border-indigo-400 text-[13.5px] font-semibold text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
          >
            <Settings className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            تنظیمات
          </button>
        </div>
      </section>
    </div>
  );
};
