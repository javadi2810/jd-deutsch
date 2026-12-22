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
  ShieldCheck,
  Clock,
  FileSearch,
} from 'lucide-react';
import {
  deleteCatalogBook,
  inspectBookForAdmin,
  publishBookToCatalog,
  reviewBookDecision,
  runAiBookReview,
  toggleCatalogBookPublished,
  updateCatalogBookAccess,
  type CatalogBookMeta,
} from '@/lib/cloudCatalog';
import { normalizeBookPayload } from '@/lib/storage';
import { formatToman } from '@/lib/receiptUpload';
import type { BookAccessTier, BookAiReviewReport, BookData } from '@/types';

interface AdminModerationTabProps {
  userUid: string;
  userDisplayName?: string;
  localBooks: BookData[];
  cloudBooks: CatalogBookMeta[];
  onRefresh: () => Promise<void>;
  onCatalogChanged: () => void;
  onNotify: (msg: string) => void;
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
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bookCategory, setBookCategory] = useState('کتاب درسی');
  const [bookTier, setBookTier] = useState<BookAccessTier>('subscription');
  const [bookPrice, setBookPrice] = useState('');
  const [bookOfficial, setBookOfficial] = useState(true);
  const [jsonInput, setJsonInput] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  // Inspector Modal
  const [inspected, setInspected] = useState<Awaited<ReturnType<typeof inspectBookForAdmin>> | null>(
    null
  );
  const [inspectLoading, setInspectLoading] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [reviewNoteDraft, setReviewNoteDraft] = useState('');
  const [expandedLessonIdx, setExpandedLessonIdx] = useState<number>(0);
  const [showAllWords, setShowAllWords] = useState(false);

  const pendingBooks = cloudBooks.filter((b) => b.reviewStatus === 'pending');
  const visibleBooks = cloudBooks.filter((b) => {
    if (filterMode === 'all') return true;
    return (b.reviewStatus || 'approved') === filterMode;
  });

  const openInspector = async (bookId: string) => {
    setInspectLoading(true);
    setExpandedLessonIdx(0);
    setShowAllWords(false);
    try {
      const detail = await inspectBookForAdmin(bookId);
      setInspected(detail);
      setReviewNoteDraft(detail.reviewNote || '');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در باز کردن کتاب');
    } finally {
      setInspectLoading(false);
    }
  };

  const handleRunAiReview = async (bookId: string) => {
    setAiBusy(true);
    try {
      const report: BookAiReviewReport = await runAiBookReview(bookId);
      if (inspected && inspected.id === bookId) {
        setInspected({ ...inspected, aiReviewReport: report });
      }
      onNotify('بررسی هوشمند کتاب انجام و ذخیره شد.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'بررسی هوشمند ناموفق بود.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleDecision = async (bookId: string, decision: 'approved' | 'rejected') => {
    setBusyId(bookId);
    try {
      await reviewBookDecision(
        bookId,
        decision,
        reviewNoteDraft.trim() ||
          (decision === 'approved' ? 'تأیید شده توسط مدیر' : 'نیاز به اصلاح دارد')
      );
      onNotify(decision === 'approved' ? 'کتاب تأیید و در کتابخانه عمومی منتشر شد.' : 'کتاب رد شد.');
      setInspected(null);
      onCatalogChanged();
      await onRefresh();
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
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${style}`}>
        <Sparkles className="w-3 h-3" />
        بررسی هوشمند: {label} ({report.score} از ۱۰۰)
      </span>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Pending Approval Queue Highlight */}
      {pendingBooks.length > 0 && (
        <section className="rounded-2xl sm:rounded-3xl border border-amber-500/35 bg-amber-500/10 p-4 sm:p-5 space-y-3">
          <h2 className="text-[15.5px] font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <Clock className="w-5 h-5" />
            کتاب‌های در انتظار تأیید شما ({pendingBooks.length})
          </h2>
          <div className="divide-y divide-amber-500/20">
            {pendingBooks.map((b) => (
              <div
                key={b.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-de text-[14.5px] font-extrabold text-slate-900 dark:text-white truncate">
                      {b.name}
                    </p>
                    <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${TIER_STYLE[b.accessTier]}`}>
                      {TIER_LABEL[b.accessTier]}
                      {b.accessTier === 'paid' && b.priceToman > 0 ? ` · ${formatToman(b.priceToman)}` : ''}
                    </span>
                    {renderAiBadge(b.aiReviewReport)}
                  </div>
                  <p className="text-[12px] text-slate-600 dark:text-slate-300 tabular-nums">
                    ارسال‌کننده: {b.authorName || 'کاربر'} · سطح {b.level} · {b.lessonCount} درس · {b.wordCount} لغت
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => void openInspector(b.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    بررسی کامل / هوشمند
                  </button>
                  <button
                    type="button"
                    disabled={busyId === b.id}
                    onClick={() => void handleDecision(b.id, 'approved')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[12px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    تأیید سریع
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Catalog Management */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-500" />
            مدیریت تمام کتاب‌های کاتالوگ ({visibleBooks.length})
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
                className={`px-2.5 py-1 rounded-lg text-[11.5px] font-bold cursor-pointer ${
                  filterMode === id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {visibleBooks.length === 0 ? (
          <p className="text-[13px] text-slate-500 py-6 text-center">کتابی در این دسته وجود ندارد.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleBooks.map((b) => (
              <div
                key={b.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-de text-[14.5px] font-bold text-slate-900 dark:text-white truncate">
                      {b.name}
                    </p>
                    <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${TIER_STYLE[b.accessTier]}`}>
                      {TIER_LABEL[b.accessTier]}
                      {b.accessTier === 'paid' && b.priceToman > 0 ? ` · ${formatToman(b.priceToman)}` : ''}
                    </span>
                    {b.reviewStatus === 'pending' && (
                      <span className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        در انتظار بررسی
                      </span>
                    )}
                    {b.reviewStatus === 'rejected' && (
                      <span className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300">
                        رد شده
                      </span>
                    )}
                    {renderAiBadge(b.aiReviewReport)}
                  </div>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {b.level} · {b.category} · {b.lessonCount} درس · {b.wordCount} لغت · نویسنده:{' '}
                    {b.authorName || 'کاربر'} · {b.salesCount || 0} فروش ·{' '}
                    {b.isPublished ? 'نمایش عمومی' : 'مخفی'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => void openInspector(b.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/10 cursor-pointer"
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    بررسی
                  </button>
                  <select
                    value={b.accessTier}
                    disabled={busyId === b.id}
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
                    className="px-2 py-1.5 rounded-lg text-[11.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                  >
                    <option value="free">رایگان</option>
                    <option value="subscription">ویژه اشتراک</option>
                    <option value="paid">فروشی</option>
                  </select>
                  <button
                    type="button"
                    disabled={busyId === b.id}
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
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                    title={b.isPublished ? 'مخفی کردن' : 'نمایش عمومی'}
                  >
                    {b.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === b.id}
                    onClick={async () => {
                      setBusyId(b.id);
                      try {
                        await deleteCatalogBook(b.id);
                        onNotify(`کتاب «${b.name}» حذف شد.`);
                        onCatalogChanged();
                        await onRefresh();
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                    title="حذف کتاب"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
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

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {localBooks.map((b) => (
            <div key={b.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-de text-[14px] font-bold text-slate-900 dark:text-white truncate">
                  {b.name}
                </p>
                <p className="text-[11.5px] text-slate-500 tabular-nums">
                  سطح {b.level} · {b.lessons.length} درس
                </p>
              </div>
              <button
                type="button"
                disabled={busyId === b.id}
                onClick={() => void handlePublishLocal(b)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                انتشار ({TIER_LABEL[bookTier]})
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handlePublishJson} className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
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

      {/* Book Inspector & AI Moderation Modal */}
      {(inspected || inspectLoading) && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs"
          onClick={() => !inspectLoading && setInspected(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4 shadow-2xl"
          >
            {inspectLoading || !inspected ? (
              <div className="py-12 flex flex-col items-center gap-3 text-slate-500">
                <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
                <span className="text-[13px]">در حال دریافت کامل محتوای کتاب...</span>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <h3 className="font-de text-[18px] font-extrabold text-slate-900 dark:text-white">
                      {inspected.name}
                    </h3>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400">
                      نویسنده: {inspected.authorName} · سطح {inspected.level} · {inspected.lessons.length} درس ·{' '}
                      {TIER_LABEL[inspected.accessTier]}
                      {inspected.accessTier === 'paid' ? ` (${formatToman(inspected.priceToman)})` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspected(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* AI Review Action & Report */}
                <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/8 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13.5px] font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      بازبینی هوشمند محتوا (تشخیص موارد غیرمجاز، هرزنامه و کیفیت)
                    </p>
                    <button
                      type="button"
                      disabled={aiBusy}
                      onClick={() => void handleRunAiReview(inspected.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
                    >
                      {aiBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {inspected.aiReviewReport ? 'بررسی هوشمند مجدد' : 'شروع بررسی هوشمند'}
                    </button>
                  </div>

                  {inspected.aiReviewReport && (
                    <div className="rounded-xl bg-white dark:bg-[#0d1224] border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5 text-[12.5px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-extrabold">
                          {inspected.aiReviewReport.verdict === 'safe' ? (
                            <ShieldCheck className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-500" />
                          )}
                          امتیاز سلامت محتوا: {inspected.aiReviewReport.score} از ۱۰۰
                        </span>
                        {renderAiBadge(inspected.aiReviewReport)}
                      </div>
                      <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                        {inspected.aiReviewReport.summaryFa}
                      </p>
                      {inspected.aiReviewReport.flags.length > 0 && (
                        <div className="space-y-1">
                          <p className="font-bold text-rose-600 dark:text-rose-400">موارد هشدار:</p>
                          <ul className="list-disc pr-5 space-y-0.5 text-slate-600 dark:text-slate-300">
                            {inspected.aiReviewReport.flags.map((f, i) => (
                              <li key={i}>{f}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {inspected.aiReviewReport.recommendations.length > 0 && (
                        <div className="space-y-1">
                          <p className="font-bold text-indigo-600 dark:text-indigo-400">پیشنهادها:</p>
                          <ul className="list-disc pr-5 space-y-0.5 text-slate-600 dark:text-slate-300">
                            {inspected.aiReviewReport.recommendations.map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Browse Full Lessons Content */}
                <div className="space-y-2">
                  <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100">
                    محتوای کامل درس‌ها برای بازبینی دستی (لغات، داستان، مکالمه، چت، نامه، گرامر، افعال و تمرین‌ها):
                  </p>
                  <div className="space-y-2 max-h-[45vh] overflow-y-auto">
                    {inspected.lessons.map((l, idx) => {
                      const open = expandedLessonIdx === idx;
                      return (
                        <div
                          key={l.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => setExpandedLessonIdx(open ? -1 : idx)}
                            className="w-full px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-right cursor-pointer"
                          >
                            <span className="font-de text-[13.5px] font-bold text-slate-900 dark:text-white truncate">
                              {idx + 1}. {l.title}
                            </span>
                            <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
                              {l.words.length} لغت · {l.stories.length} داستان · {l.dialogues.length} مکالمه ·{' '}
                              {l.chats.length} چت · {l.letters.length} نامه · {l.grammar.length} گرامر ·{' '}
                              {l.verbs.length} فعل · {l.exercises.length} تمرین
                            </span>
                          </button>
                          {open && (
                            <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-3 text-[12px]">
                              {l.words.length > 0 && (
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-slate-700 dark:text-slate-200">
                                      لغات ({l.words.length})
                                    </span>
                                    {l.words.length > 40 && (
                                      <button
                                        type="button"
                                        onClick={() => setShowAllWords((v) => !v)}
                                        className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                      >
                                        {showAllWords ? 'نمایش خلاصه (۴۰ لغت)' : `نمایش همه ${l.words.length} لغت`}
                                      </button>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {(showAllWords ? l.words : l.words.slice(0, 40)).map((w, wi) => (
                                      <span
                                        key={wi}
                                        className="px-2 py-0.5 rounded-md bg-white dark:bg-[#131a30] border border-slate-200 dark:border-slate-700"
                                      >
                                        <span className="font-de font-bold">{String(w.de || '')}</span>{' '}
                                        <span className="text-slate-500">: {String(w.fa || '')}</span>
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {l.stories.map((st, si) => (
                                <div
                                  key={`st-${si}`}
                                  className="rounded-lg bg-white dark:bg-[#131a30] p-2.5 border border-slate-200/70 dark:border-slate-800 space-y-1"
                                >
                                  <p className="font-bold text-slate-800 dark:text-slate-100">
                                    داستان {si + 1}: {String(st.title || '')}
                                  </p>
                                  <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                                    {Array.isArray(st.sentences)
                                      ? st.sentences
                                          .map((s) => {
                                            const o = s as Record<string, unknown>;
                                            return `${String(o.de || '')}${o.fa ? ` — ${String(o.fa)}` : ''}`;
                                          })
                                          .join('\n')
                                      : ''}
                                  </p>
                                </div>
                              ))}

                              {l.dialogues.map((dl, di) => (
                                <div
                                  key={`dl-${di}`}
                                  className="rounded-lg bg-white dark:bg-[#131a30] p-2.5 border border-slate-200/70 dark:border-slate-800 space-y-1"
                                >
                                  <p className="font-bold text-slate-800 dark:text-slate-100">
                                    مکالمه {di + 1}: {String(dl.title || '')}
                                  </p>
                                  <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                                    {Array.isArray(dl.lines)
                                      ? dl.lines
                                          .map((s) => {
                                            const o = s as Record<string, unknown>;
                                            return `${o.speaker ? `${String(o.speaker)}: ` : ''}${String(o.de || '')}${o.fa ? ` (${String(o.fa)})` : ''}`;
                                          })
                                          .join('\n')
                                      : ''}
                                  </p>
                                </div>
                              ))}

                              {l.chats.map((ch, ci) => (
                                <div
                                  key={`ch-${ci}`}
                                  className="rounded-lg bg-white dark:bg-[#131a30] p-2.5 border border-slate-200/70 dark:border-slate-800 space-y-1"
                                >
                                  <p className="font-bold text-slate-800 dark:text-slate-100">
                                    چت {ci + 1}: {String(ch.title || '')}
                                  </p>
                                  <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                                    {Array.isArray(ch.messages)
                                      ? ch.messages
                                          .map((m) => {
                                            const o = m as Record<string, unknown>;
                                            return `${o.sender ? `${String(o.sender)}: ` : ''}${String(o.de || '')}${o.fa ? ` (${String(o.fa)})` : ''}`;
                                          })
                                          .join('\n')
                                      : ''}
                                  </p>
                                </div>
                              ))}

                              {l.letters.map((lt, li) => (
                                <div
                                  key={`lt-${li}`}
                                  className="rounded-lg bg-white dark:bg-[#131a30] p-2.5 border border-slate-200/70 dark:border-slate-800 space-y-1"
                                >
                                  <p className="font-bold text-slate-800 dark:text-slate-100">
                                    نامه {li + 1}: {String(lt.title || '')}
                                  </p>
                                  <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                                    {Array.isArray(lt.sentences)
                                      ? lt.sentences
                                          .map((s) => {
                                            const o = s as Record<string, unknown>;
                                            return `${String(o.de || '')}${o.fa ? ` — ${String(o.fa)}` : ''}`;
                                          })
                                          .join('\n')
                                      : ''}
                                  </p>
                                </div>
                              ))}

                              {l.grammar.map((gr, gi) => (
                                <div
                                  key={`gr-${gi}`}
                                  className="rounded-lg bg-white dark:bg-[#131a30] p-2.5 border border-slate-200/70 dark:border-slate-800 space-y-0.5"
                                >
                                  <p className="font-bold text-slate-800 dark:text-slate-100">
                                    گرامر {gi + 1}: {String(gr.title || '')}
                                  </p>
                                  <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                                    {String(gr.explanation || '')}
                                  </p>
                                </div>
                              ))}

                              {l.verbs.length > 0 && (
                                <div className="space-y-1">
                                  <p className="font-bold text-slate-700 dark:text-slate-200">
                                    افعال ({l.verbs.length})
                                  </p>
                                  <div className="flex flex-wrap gap-1.5">
                                    {l.verbs.map((v, vi) => (
                                      <span
                                        key={`v-${vi}`}
                                        className="px-2 py-0.5 rounded-md bg-white dark:bg-[#131a30] border border-slate-200 dark:border-slate-700"
                                      >
                                        <span className="font-de font-bold">{String(v.inf || '')}</span>{' '}
                                        <span className="text-slate-500">: {String(v.fa || '')}</span>
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {l.exercises.length > 0 && (
                                <div className="space-y-1">
                                  <p className="font-bold text-slate-700 dark:text-slate-200">
                                    تمرین‌ها ({l.exercises.length})
                                  </p>
                                  <ul className="space-y-1 text-[11.5px] text-slate-600 dark:text-slate-300">
                                    {l.exercises.map((ex, ei) => (
                                      <li key={`ex-${ei}`} className="rounded bg-white dark:bg-[#131a30] px-2.5 py-1.5 border border-slate-200/60 dark:border-slate-800">
                                        {ei + 1}. {String(ex.prompt || ex.question || ex.title || '')}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Admin Review Note & Approve/Reject */}
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <textarea
                    rows={2}
                    value={reviewNoteDraft}
                    onChange={(e) => setReviewNoteDraft(e.target.value)}
                    placeholder="یادداشت بررسی (مثلاً دلیل رد یا پیام به نویسنده)..."
                    className="w-full px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={busyId === inspected.id}
                      onClick={() => void handleDecision(inspected.id, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-bold border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-4 h-4" />
                      رد انتشار کتاب
                    </button>
                    <button
                      type="button"
                      disabled={busyId === inspected.id}
                      onClick={() => void handleDecision(inspected.id, 'approved')}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-[12.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-4 h-4" />
                      تأیید و انتشار عمومی
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
