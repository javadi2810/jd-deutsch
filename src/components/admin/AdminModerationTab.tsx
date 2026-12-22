'use client';

import React, { useState } from 'react';
import {
  BookOpen,
  UploadCloud,
  Database,
  Eye,
  EyeOff,
  Trash2,
  Check,
  X,
  Sparkles,
  Loader2,
  AlertTriangle,
  Clock,
  Layers,
  Languages,
  User as UserIcon,
  ShoppingBag,
  BookOpenCheck,
} from 'lucide-react';
import {
  deleteCatalogBook,
  publishBookToCatalog,
  reviewBookDecision,
  runAiBookReview,
  toggleCatalogBookPublished,
  updateCatalogBookAccess,
  type CatalogBookMeta,
} from '@/lib/cloudCatalog';
import { normalizeBookPayload } from '@/lib/storage';
import { formatToman } from '@/lib/receiptUpload';
import { BookCoverThumb } from '@/components/BookCoverThumb';
import type { BookAccessTier, BookAiReviewReport, BookData } from '@/types';

interface AdminModerationTabProps {
  userUid: string;
  userDisplayName?: string;
  localBooks: BookData[];
  cloudBooks: CatalogBookMeta[];
  onRefresh: () => Promise<void>;
  onCatalogChanged: () => void;
  onNotify: (msg: string) => void;
  onOpenBookForModeration: (meta: CatalogBookMeta) => Promise<void>;
}

const TIER_LABEL: Record<BookAccessTier, string> = {
  free: 'رایگان',
  subscription: 'ویژه اشتراک',
  paid: 'فروشی',
};

const TIER_STYLE: Record<BookAccessTier, string> = {
  free: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  subscription: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
  paid: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25',
};

export const AdminModerationTab: React.FC<AdminModerationTabProps> = ({
  userUid,
  userDisplayName,
  localBooks,
  cloudBooks,
  onRefresh,
  onCatalogChanged,
  onNotify,
  onOpenBookForModeration,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [aiBusyId, setAiBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CatalogBookMeta | null>(null);
  const [bookCategory, setBookCategory] = useState('کتاب درسی');
  const [bookTier, setBookTier] = useState<BookAccessTier>('subscription');
  const [bookPrice, setBookPrice] = useState('');
  const [bookOfficial, setBookOfficial] = useState(true);
  const [jsonInput, setJsonInput] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  const pendingBooks = cloudBooks.filter((b) => b.reviewStatus === 'pending');
  const visibleBooks = cloudBooks.filter((b) => {
    if (filterMode === 'all') return true;
    return (b.reviewStatus || 'approved') === filterMode;
  });

  const handleOpenBook = async (meta: CatalogBookMeta) => {
    setOpeningId(meta.id);
    try {
      await onOpenBookForModeration(meta);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در باز کردن کتاب');
    } finally {
      setOpeningId(null);
    }
  };

  const handleRunAiReview = async (bookId: string) => {
    setAiBusyId(bookId);
    try {
      await runAiBookReview(bookId);
      onNotify('بررسی هوشمند کتاب انجام و ذخیره شد.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'بررسی هوشمند ناموفق بود.');
    } finally {
      setAiBusyId(null);
    }
  };

  const handleDecision = async (bookId: string, decision: 'approved' | 'rejected') => {
    setBusyId(bookId);
    try {
      await reviewBookDecision(
        bookId,
        decision,
        decision === 'approved' ? 'تأیید شده توسط مدیر' : 'نیاز به اصلاح دارد'
      );
      onNotify(
        decision === 'approved' ? 'کتاب تأیید و در کتابخانه عمومی منتشر شد.' : 'کتاب رد شد.'
      );
      onCatalogChanged();
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setBusyId(target.id);
    try {
      await deleteCatalogBook(target.id);
      onNotify(`کتاب «${target.name}» فقط از کتابخانه عمومی حذف شد.`);
      setDeleteTarget(null);
      onCatalogChanged();
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'حذف کتاب ناموفق بود.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishLocal = async (book: BookData) => {
    setBusyId(book.id);
    try {
      await publishBookToCatalog(book, userUid, {
        category: bookCategory,
        isPublished: true,
        authorName: userDisplayName || 'تیم JD Deutsch',
        accessTier: bookTier,
        priceToman: bookTier === 'paid' ? Number(bookPrice) || 0 : 0,
        isOfficial: bookOfficial,
        termsAccepted: true,
      });
      onNotify(`کتاب «${book.name}» منتشر شد.`);
      onCatalogChanged();
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishJson = async (e: React.FormEvent) => {
    e.preventDefault();
    let parsed: BookData | null = null;
    try {
      parsed = normalizeBookPayload(JSON.parse(jsonInput));
    } catch {
      onNotify('ساختار متنی داده نامعتبر است.');
      return;
    }
    if (!parsed) {
      onNotify('فرمت کتاب معتبر نیست.');
      return;
    }
    setBusyId('json');
    try {
      await publishBookToCatalog(parsed, userUid, {
        category: bookCategory,
        isPublished: true,
        authorName: userDisplayName || 'تیم JD Deutsch',
        accessTier: bookTier,
        priceToman: bookTier === 'paid' ? Number(bookPrice) || 0 : 0,
        isOfficial: bookOfficial,
        termsAccepted: true,
      });
      setJsonInput('');
      onNotify(`کتاب «${parsed.name}» مستقیم منتشر شد.`);
      onCatalogChanged();
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const renderAiBadge = (report?: BookAiReviewReport | null) => {
    if (!report) return null;
    const style =
      report.verdict === 'safe'
        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
        : report.verdict === 'reject'
        ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25'
        : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25';
    const label =
      report.verdict === 'safe'
        ? 'سالم'
        : report.verdict === 'reject'
        ? 'پرخطر'
        : 'نیازمند دقت';
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${style}`}
      >
        <Sparkles className="w-3 h-3 shrink-0" />
        <span>
          هوشمند: {label} ({report.score}/۱۰۰)
        </span>
      </span>
    );
  };

  const renderCatalogCard = (b: CatalogBookMeta, highlightPending = false) => {
    const isOpening = openingId === b.id;
    const isBusy = busyId === b.id;
    const isAiBusy = aiBusyId === b.id;

    return (
      <article
        key={b.id}
        className={`group flex flex-col rounded-2xl border overflow-hidden transition-all ${
          highlightPending
            ? 'border-amber-500/40 bg-white dark:bg-[#131a30] shadow-xs hover:border-amber-500'
            : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0f1629] hover:border-indigo-500/60 hover:shadow-md hover:shadow-indigo-950/10'
        }`}
      >
        {/* Book Cover — Click to open real book reader */}
        <button
          type="button"
          disabled={isOpening}
          onClick={() => void handleOpenBook(b)}
          className="relative w-full text-right cursor-pointer overflow-hidden disabled:opacity-75"
          title="ورود و مطالعه کامل کتاب"
        >
          <BookCoverThumb
            name={b.name}
            level={b.level}
            coverImage={b.coverImage}
            coverColor={b.coverColor || '#3b5bdb'}
            className="aspect-[4/3] w-full"
          />

          {/* Top overlay badges */}
          <div className="pointer-events-none absolute top-2 right-2 flex flex-wrap gap-1">
            {b.level && (
              <span className="px-2 py-0.5 rounded-md bg-slate-950/75 text-white text-[10.5px] font-bold backdrop-blur-xs">
                <bdi dir="ltr">{b.level}</bdi>
              </span>
            )}
            <span
              className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border backdrop-blur-xs bg-white/90 dark:bg-slate-950/80 ${TIER_STYLE[b.accessTier]}`}
            >
              {TIER_LABEL[b.accessTier]}
            </span>
          </div>

          <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-1">
            {b.reviewStatus === 'pending' ? (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500 text-white shadow-xs">
                در انتظار
              </span>
            ) : b.reviewStatus === 'rejected' ? (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-600 text-white shadow-xs">
                رد شده
              </span>
            ) : !b.isPublished ? (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-700/90 text-white shadow-xs">
                مخفی
              </span>
            ) : null}
          </div>

          {isOpening && (
            <div className="absolute inset-0 bg-slate-950/55 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-white" />
            </div>
          )}
        </button>

        {/* Card Body */}
        <div className="p-3 flex-1 flex flex-col gap-2.5">
          <div className="space-y-1 min-w-0">
            <button
              type="button"
              disabled={isOpening}
              onClick={() => void handleOpenBook(b)}
              className="w-full text-right cursor-pointer"
            >
              <h3 className="font-de text-[14.5px] font-extrabold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                <bdi dir="auto">{b.name}</bdi>
              </h3>
            </button>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/80">
                <Layers className="w-3 h-3 text-indigo-500 shrink-0" />
                <span>{b.lessonCount} درس</span>
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/80">
                <Languages className="w-3 h-3 text-indigo-500 shrink-0" />
                <span>{b.wordCount} لغت</span>
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/80">
                <ShoppingBag className="w-3 h-3 text-emerald-500 shrink-0" />
                <span>{b.salesCount || 0} فروش</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
              <UserIcon className="w-3 h-3 shrink-0 opacity-75" />
              <span className="truncate">
                نویسنده: <bdi dir="auto">{b.authorName || 'کاربر'}</bdi>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {b.category && (
                <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                  {b.category}
                </span>
              )}
              {b.accessTier === 'paid' && b.priceToman > 0 && (
                <span className="text-[10.5px] font-bold text-violet-600 dark:text-violet-400 tabular-nums">
                  {formatToman(b.priceToman)}
                </span>
              )}
              {renderAiBadge(b.aiReviewReport)}
            </div>
          </div>

          {/* Primary Open Button */}
          <div className="mt-auto space-y-2 pt-1">
            <button
              type="button"
              disabled={isOpening}
              onClick={() => void handleOpenBook(b)}
              className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-xl text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50 transition-colors"
            >
              {isOpening ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <BookOpenCheck className="w-3.5 h-3.5" />
              )}
              <span>ورود و مطالعه کتاب</span>
            </button>

            {b.reviewStatus === 'pending' && (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleDecision(b.id, 'approved')}
                  className="h-8 inline-flex items-center justify-center gap-1 rounded-xl text-[11.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  تأیید
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleDecision(b.id, 'rejected')}
                  className="h-8 inline-flex items-center justify-center gap-1 rounded-xl text-[11.5px] font-bold border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                >
                  <X className="w-3.5 h-3.5" />
                  رد
                </button>
              </div>
            )}

            {/* Secondary Admin Controls */}
            <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800/80">
              <select
                value={b.accessTier}
                disabled={isBusy}
                onChange={async (e) => {
                  const nextTier = e.target.value as BookAccessTier;
                  setBusyId(b.id);
                  try {
                    await updateCatalogBookAccess(
                      b.id,
                      nextTier,
                      nextTier === 'paid' ? b.priceToman || 99000 : 0
                    );
                    onCatalogChanged();
                    await onRefresh();
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="flex-1 min-w-0 h-8 px-2 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-100"
              >
                <option value="free">رایگان</option>
                <option value="subscription">ویژه اشتراک</option>
                <option value="paid">فروشی</option>
              </select>

              <button
                type="button"
                disabled={isAiBusy}
                onClick={() => void handleRunAiReview(b.id)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-indigo-500/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer disabled:opacity-50 shrink-0"
                title="بررسی هوشمند"
                aria-label="بررسی هوشمند"
              >
                {isAiBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  setBusyId(b.id);
                  try {
                    await toggleCatalogBookPublished(b.id, !b.isPublished);
                    onCatalogChanged();
                    await onRefresh();
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                title={b.isPublished ? 'مخفی کردن از عموم' : 'نمایش عمومی'}
                aria-label={b.isPublished ? 'مخفی کردن از عموم' : 'نمایش عمومی'}
              >
                {b.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => setDeleteTarget(b)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-rose-500/25 text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                title="حذف از کتابخانه عمومی"
                aria-label="حذف از کتابخانه عمومی"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Pending Approval Queue Highlight */}
      {pendingBooks.length > 0 && (
        <section className="rounded-2xl sm:rounded-3xl border border-amber-500/35 bg-amber-500/10 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15.5px] font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <Clock className="w-5 h-5" />
              کتاب‌های در انتظار تأیید شما ({pendingBooks.length})
            </h2>
            <p className="text-[12px] text-amber-800/80 dark:text-amber-200/80">
              روی جلد هر کتاب بزنید تا وارد محیط واقعی مطالعه شوید و قبل از انتشار کامل بررسی‌اش کنید.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4">
            {pendingBooks.map((b) => renderCatalogCard(b, true))}
          </div>
        </section>
      )}

      {/* Catalog Management */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-500" />
            مدیریت تمام کتاب‌های کتابخانه عمومی ({visibleBooks.length})
          </h2>
          <div className="flex items-center gap-1 flex-wrap">
            {(
              [
                ['all', 'همه'],
                ['pending', `در انتظار (${pendingBooks.length})`],
                ['approved', 'تأیید‌شده'],
                ['rejected', 'رد‌شده'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilterMode(id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold cursor-pointer transition-colors ${
                  filterMode === id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {visibleBooks.length === 0 ? (
          <p className="text-[13px] text-slate-500 py-8 text-center">
            کتابی در این دسته وجود ندارد.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4">
            {visibleBooks.map((b) => renderCatalogCard(b))}
          </div>
        )}
      </section>

      {/* Admin Direct Publish & JSON Upload */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4">
        <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <UploadCloud className="w-5 h-5 text-indigo-500" />
          انتشار مستقیم کتاب توسط مدیر
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <select
            value={bookCategory}
            onChange={(e) => setBookCategory(e.target.value)}
            className="px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          >
            <option value="کتاب درسی">کتاب درسی</option>
            <option value="داستان و رمان">داستان و رمان</option>
            <option value="آزمون و گرامر">آزمون و گرامر</option>
            <option value="لغت تخصصی">لغت تخصصی</option>
            <option value="مکالمه و سفر">مکالمه و سفر</option>
          </select>
          <select
            value={bookTier}
            onChange={(e) => setBookTier(e.target.value as BookAccessTier)}
            className="px-3 py-2 rounded-xl text-[12.5px] font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          >
            <option value="free">رایگان عمومی</option>
            <option value="subscription">ویژه اشتراک</option>
            <option value="paid">فروشی</option>
          </select>
          {bookTier === 'paid' && (
            <input
              type="number"
              min={0}
              value={bookPrice}
              onChange={(e) => setBookPrice(e.target.value)}
              placeholder="قیمت به تومان"
              className="px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            />
          )}
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-[12.5px] font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={bookOfficial}
              onChange={(e) => setBookOfficial(e.target.checked)}
            />
            کتاب رسمی سایت
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3">
          {localBooks.map((b) => {
            const wordTotal = b.lessons.reduce((sum, l) => sum + (l.words?.length || 0), 0);
            return (
              <div
                key={b.id}
                className="group flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f1629] overflow-hidden"
              >
                <div className="relative">
                  <BookCoverThumb
                    name={b.name}
                    level={b.level}
                    coverImage={b.coverImage}
                    coverColor={b.coverColor || '#3b5bdb'}
                    className="aspect-[4/3] w-full"
                  />
                  {b.level && (
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-slate-950/75 text-white text-[10.5px] font-bold">
                      <bdi dir="ltr">{b.level}</bdi>
                    </span>
                  )}
                </div>
                <div className="p-3 flex-1 flex flex-col gap-2">
                  <h3 className="font-de text-[13.5px] font-bold text-slate-900 dark:text-white truncate">
                    <bdi dir="auto">{b.name}</bdi>
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-800/80">
                      <Layers className="w-3 h-3 text-indigo-500" />
                      {b.lessons.length} درس
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-800/80">
                      <Languages className="w-3 h-3 text-indigo-500" />
                      {wordTotal} لغت
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === b.id}
                    onClick={() => void handlePublishLocal(b)}
                    className="mt-auto w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-xl text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>انتشار ({TIER_LABEL[bookTier]})</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handlePublishJson}
          className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2"
        >
          <p className="text-[12.5px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <Database className="w-4 h-4 text-emerald-500" />
            آپلود مستقیم ساختار کتاب
          </p>
          <textarea
            dir="ltr"
            rows={3}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder='{"name": "Schritte Plus A2.1", "level": "A2.1", "lessons": [...]}'
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] p-3 font-mono-num text-[12px]"
          />
          <button
            type="submit"
            disabled={!jsonInput.trim() || busyId === 'json'}
            className="px-4 py-2 rounded-xl text-[12.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
          >
            {busyId === 'json' ? 'در حال آپلود...' : 'ثبت و انتشار مستقیم'}
          </button>
        </form>
      </section>

      {/* Public Catalog Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
          onClick={() => busyId !== deleteTarget.id && setDeleteTarget(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <BookCoverThumb
                name={deleteTarget.name}
                level={deleteTarget.level}
                coverImage={deleteTarget.coverImage}
                coverColor={deleteTarget.coverColor || '#3b5bdb'}
                compact
                className="w-14 h-16 rounded-xl"
              />
              <div className="min-w-0 space-y-1 flex-1">
                <h3 className="text-[15.5px] font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>حذف از کتابخانه عمومی</span>
                </h3>
                <p className="font-de text-[13.5px] font-bold text-slate-800 dark:text-slate-100 truncate">
                  <bdi dir="auto">{deleteTarget.name}</bdi>
                </p>
                <p className="text-[12px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  این کتاب <strong>فقط از کتابخانه عمومی</strong> حذف می‌شود. نسخه شخصی و خصوصی نویسنده در کتابخانه خودش کاملاً سالم باقی می‌ماند.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-[12.5px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
              >
                {busyId === deleteTarget.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>بله، از عمومی حذف شود</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
