'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  BookOpen,
  Film,
  Users,
  UploadCloud,
  Trash2,
  Eye,
  EyeOff,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Plus,
  Database,
  Crown,
  Clock,
  Check,
  X,
} from 'lucide-react';
import type {
  AdminUserSummary,
  BookAccessTier,
  BookData,
  GlobalMediaItem,
  SubscriptionRequest,
  UserSubscription,
} from '@/types';
import {
  deleteCatalogBook,
  deleteCatalogMedia,
  fetchAdminStats,
  listAllSubscriptions,
  listCatalogBooks,
  listCatalogMedia,
  listSubscriptionRequests,
  listUsersForAdmin,
  publishBookToCatalog,
  publishMediaToCatalog,
  resolveSubscriptionRequest,
  setUserSubscription,
  toggleCatalogBookPublished,
  updateCatalogBookAccess,
  type CatalogBookMeta,
} from '@/lib/cloudCatalog';
import { normalizeBookPayload } from '@/lib/storage';
import { uid } from '@/lib/audio';

interface AdminViewProps {
  userUid: string;
  userDisplayName?: string;
  isAdmin: boolean;
  localBooks: BookData[];
  onNotify: (msg: string) => void;
  onCatalogChanged: () => void;
}

type AdminTab = 'books' | 'subscriptions' | 'media';

const TIER_LABEL: Record<BookAccessTier, string> = {
  free: 'رایگان عمومی',
  subscription: 'ویژه اشتراک',
  paid: 'فروشی',
};

const TIER_STYLE: Record<BookAccessTier, string> = {
  free: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  subscription: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
  paid: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25',
};

export const AdminView: React.FC<AdminViewProps> = ({
  userUid,
  userDisplayName,
  isAdmin,
  localBooks,
  onNotify,
  onCatalogChanged,
}) => {
  const [tab, setTab] = useState<AdminTab>('books');
  const [stats, setStats] = useState<{ books: number; media: number; users: number }>({
    books: 0,
    media: 0,
    users: 0,
  });
  const [cloudBooks, setCloudBooks] = useState<CatalogBookMeta[]>([]);
  const [cloudMedia, setCloudMedia] = useState<GlobalMediaItem[]>([]);
  const [requests, setRequests] = useState<SubscriptionRequest[]>([]);
  const [subscriptions, setSubscriptions] = useState<UserSubscription[]>([]);
  const [allUsers, setAllUsers] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Publish options
  const [bookCategory, setBookCategory] = useState('کتاب درسی');
  const [bookTier, setBookTier] = useState<BookAccessTier>('subscription');
  const [bookPrice, setBookPrice] = useState('');
  const [bookOfficial, setBookOfficial] = useState(true);
  const [jsonInput, setJsonInput] = useState('');

  // Quick Media Publish
  const [mediaKind, setMediaKind] = useState<'video' | 'series' | 'audio' | 'podcast'>('series');
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaLevel, setMediaLevel] = useState('A1.2');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaPoster, setMediaPoster] = useState('');
  const [mediaArtist, setMediaArtist] = useState('');
  const [mediaDesc, setMediaDesc] = useState('');

  // Manual subscription grant duration
  const [grantDays, setGrantDays] = useState(30);

  const refreshAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [s, bPage, mPage, reqList, subList, uList] = await Promise.all([
        fetchAdminStats(),
        listCatalogBooks({ pageSize: 50, includeUnpublished: true }),
        listCatalogMedia({ pageSize: 50, includeUnpublished: true }),
        listSubscriptionRequests(),
        listAllSubscriptions(),
        listUsersForAdmin(),
      ]);
      setStats(s);
      setCloudBooks(bPage.items);
      setCloudMedia(mPage.items);
      setRequests(reqList);
      setSubscriptions(subList);
      setAllUsers(uList);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message.slice(0, 180) : 'خطا در خواندن اطلاعات پنل مدیریت.'
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-8 sm:p-10 text-center space-y-3">
        <ShieldCheck className="w-11 h-11 text-slate-400 mx-auto" />
        <h1 className="text-[20px] font-extrabold text-slate-900 dark:text-white">
          دسترسی مخصوص مدیر سایت
        </h1>
        <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
          برای مدیریت اشتراک‌ها، انتشار کتاب‌های رسمی و مدیریت کاتالوگ باید با حساب مدیر وارد شوید.
        </p>
      </div>
    );
  }

  const pendingReqCount = requests.filter((r) => r.status === 'pending').length;
  const activeSubCount = subscriptions.filter(
    (s) => s.status === 'active' && (s.expiresAt === 0 || s.expiresAt > Date.now())
  ).length;

  const handlePublishLocalBook = async (book: BookData) => {
    setBusyId(book.id);
    setErrorMsg(null);
    try {
      await publishBookToCatalog(book, userUid, {
        category: bookCategory,
        isPublished: true,
        authorName: userDisplayName || 'تیم JD Deutsch',
        accessTier: bookTier,
        priceToman: bookTier === 'paid' ? Number(bookPrice) || 0 : 0,
        isOfficial: bookOfficial,
      });
      onNotify(`کتاب «${book.name}» با وضعیت «${TIER_LABEL[bookTier]}» منتشر شد.`);
      onCatalogChanged();
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message.slice(0, 200) : 'انتشار کتاب انجام نشد.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishFromJson = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    let parsed: BookData | null = null;
    try {
      parsed = normalizeBookPayload(JSON.parse(jsonInput));
    } catch {
      setErrorMsg('سینتکس JSON نامعتبر است.');
      return;
    }
    if (!parsed) {
      setErrorMsg('ساختار JSON با قالب کتاب سازگار نیست.');
      return;
    }
    setBusyId('json-upload');
    try {
      await publishBookToCatalog(parsed, userUid, {
        category: bookCategory,
        isPublished: true,
        authorName: userDisplayName || 'تیم JD Deutsch',
        accessTier: bookTier,
        priceToman: bookTier === 'paid' ? Number(bookPrice) || 0 : 0,
        isOfficial: bookOfficial,
      });
      setJsonInput('');
      onNotify(`کتاب «${parsed.name}» مستقیم در کاتالوگ ابری منتشر شد.`);
      onCatalogChanged();
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message.slice(0, 200) : 'آپلود ناموفق بود.');
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickTierChange = async (b: CatalogBookMeta, nextTier: BookAccessTier) => {
    setBusyId(b.id);
    try {
      await updateCatalogBookAccess(b.id, nextTier, nextTier === 'paid' ? b.priceToman || 99000 : 0);
      onNotify(`نوع دسترسی «${b.name}» به «${TIER_LABEL[nextTier]}» تغییر یافت.`);
      onCatalogChanged();
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePublished = async (b: CatalogBookMeta) => {
    setBusyId(b.id);
    try {
      await toggleCatalogBookPublished(b.id, !b.isPublished);
      onNotify(!b.isPublished ? 'کتاب منتشر شد.' : 'کتاب از نمایش عمومی خارج شد.');
      onCatalogChanged();
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCloudBook = async (b: CatalogBookMeta) => {
    setBusyId(b.id);
    try {
      await deleteCatalogBook(b.id);
      onNotify(`کتاب «${b.name}» از کاتالوگ حذف شد.`);
      onCatalogChanged();
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaTitle.trim()) return;
    setBusyId('media-upload');
    setErrorMsg(null);
    try {
      const item: GlobalMediaItem = {
        id: uid(),
        kind: mediaKind,
        title: mediaTitle.trim(),
        level: mediaLevel,
        url: mediaUrl.trim() || undefined,
        poster: mediaPoster.trim() || undefined,
        artist: mediaArtist.trim() || undefined,
        description: mediaDesc.trim() || undefined,
        coverColor: mediaKind === 'video' || mediaKind === 'series' ? '#4f46e5' : '#059669',
        episodes: mediaKind === 'series' || mediaKind === 'podcast' ? [] : undefined,
        createdAt: Date.now(),
      };
      await publishMediaToCatalog(item, userUid, true);
      setMediaTitle('');
      setMediaUrl('');
      setMediaPoster('');
      setMediaArtist('');
      setMediaDesc('');
      onNotify('رسانه جدید در کاتالوگ عمومی منتشر شد.');
      onCatalogChanged();
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message.slice(0, 200) : 'ثبت رسانه ناموفق بود.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMedia = async (id: string) => {
    setBusyId(id);
    try {
      await deleteCatalogMedia(id);
      onNotify('رسانه از کاتالوگ حذف شد.');
      onCatalogChanged();
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveRequest = async (
    req: SubscriptionRequest,
    decision: 'approved' | 'rejected',
    days = 30
  ) => {
    setBusyId(req.id);
    try {
      await resolveSubscriptionRequest({
        req,
        decision,
        durationDays: days,
        adminUid: userUid,
        adminNote:
          decision === 'approved' ? `فعال‌سازی ${days} روزه توسط مدیر` : 'رد شده توسط مدیر',
      });
      onNotify(
        decision === 'approved'
          ? `اشتراک «${req.displayName}» برای ${days} روز فعال شد.`
          : `درخواست «${req.displayName}» رد شد.`
      );
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleGrantSubscription = async (u: AdminUserSummary, days: number) => {
    setBusyId(u.uid);
    try {
      await setUserSubscription({
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        status: 'active',
        planName: `اشتراک ویژه ${days} روزه`,
        expiresAt: Date.now() + days * 24 * 60 * 60 * 1000,
        note: 'اعطای مستقیم از پنل مدیریت',
        adminUid: userUid,
      });
      onNotify(`اشتراک ${days} روزه برای «${u.displayName}» فعال شد.`);
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeSubscription = async (sub: UserSubscription) => {
    setBusyId(sub.uid);
    try {
      await setUserSubscription({
        uid: sub.uid,
        email: sub.email,
        displayName: sub.displayName,
        status: 'revoked',
        planName: sub.planName,
        expiresAt: Date.now(),
        note: 'لغو توسط مدیر',
        adminUid: userUid,
      });
      onNotify(`اشتراک «${sub.displayName || sub.email || sub.uid}» لغو شد.`);
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-3.5 sm:p-6 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-[19px] sm:text-[22px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-indigo-500" />
            پنل مدیریت کاتالوگ، مارکت‌پلیس و اشتراک‌ها
          </h1>
          <p className="text-[12.5px] sm:text-[13px] text-slate-500 dark:text-slate-400">
            کتاب‌های رسمی را رایگان، ویژه اشتراک یا فروشی منتشر کنید و درخواست اشتراک کاربران را تأیید نمایید.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshAll()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          بروزرسانی
        </button>
      </section>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-700 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="break-words">{errorMsg}</span>
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {[
          { label: 'کتاب‌های کاتالوگ', value: stats.books, icon: BookOpen, color: 'text-indigo-500' },
          { label: 'اشتراک‌های فعال', value: activeSubCount, icon: Crown, color: 'text-amber-500' },
          { label: 'درخواست در انتظار', value: pendingReqCount, icon: Clock, color: 'text-rose-500' },
          { label: 'کل کاربران', value: stats.users, icon: Users, color: 'text-sky-500' },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-3.5 sm:p-5 flex items-center justify-between gap-2"
            >
              <div>
                <p className="text-[11.5px] sm:text-[12.5px] text-slate-500 dark:text-slate-400">
                  {k.label}
                </p>
                <p className="font-mono-num text-[22px] sm:text-[28px] font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {k.value}
                </p>
              </div>
              <Icon className={`w-6 h-6 sm:w-7 sm:h-7 ${k.color} shrink-0`} />
            </div>
          );
        })}
      </section>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: 'books', label: 'کتاب‌ها و سطح دسترسی', icon: BookOpen },
            {
              id: 'subscriptions',
              label: `اشتراک‌ها و درخواست‌ها${pendingReqCount ? ` (${pendingReqCount})` : ''}`,
              icon: Crown,
            },
            { id: 'media', label: `رسانه‌ها (${cloudMedia.length})`, icon: Film },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-bold whitespace-nowrap cursor-pointer shrink-0 transition-colors ${
                tab === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-[#131a30] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-indigo-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ===== TAB 1: BOOKS & MARKETPLACE ACCESS TIERS ===== */}
      {tab === 'books' && (
        <div className="space-y-4 sm:space-y-6">
          <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-3.5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-[15.5px] sm:text-[16.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-indigo-500" />
                تنظیمات انتشار و آپلود کتاب‌های شما
              </h2>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                کتاب‌های «رایگان عمومی» برای همه قابل دانلودند؛ کتاب‌های «ویژه اشتراک» فقط برای مشترکین فعال؛ کتاب‌های «فروشی» با هماهنگی مدیر.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <select
                value={bookCategory}
                onChange={(e) => setBookCategory(e.target.value)}
                className="px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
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
                className="px-3 py-2 rounded-xl text-[12.5px] font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
              >
                <option value="free">رایگان عمومی (آزاد برای همه)</option>
                <option value="subscription">ویژه اشتراک (نیاز به اشتراک)</option>
                <option value="paid">فروشی (قیمت‌دار)</option>
              </select>

              {bookTier === 'paid' && (
                <input
                  type="number"
                  min={0}
                  value={bookPrice}
                  onChange={(e) => setBookPrice(e.target.value)}
                  placeholder="قیمت به تومان (مثلاً 150000)"
                  className="px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
                />
              )}

              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-[12.5px] font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={bookOfficial}
                  onChange={(e) => setBookOfficial(e.target.checked)}
                />
                نشان «کتاب رسمی JD Deutsch»
              </label>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {localBooks.map((b) => {
                const totalW = b.lessons.reduce((s, l) => s + (l.words?.length || 0), 0);
                const busy = busyId === b.id;
                return (
                  <div
                    key={b.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="font-de text-[14.5px] font-bold text-slate-900 dark:text-white truncate">
                        {b.name}
                      </p>
                      <p className="text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                        سطح {b.level} · {b.lessons.length} درس · {totalW} لغت
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handlePublishLocalBook(b)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
                    >
                      <UploadCloud className="w-4 h-4" />
                      {busy ? 'در حال انتشار...' : `انتشار (${TIER_LABEL[bookTier]})`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Direct JSON publish */}
            <form
              onSubmit={handlePublishFromJson}
              className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <p className="text-[13px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Database className="w-4 h-4 text-emerald-500" />
                آپلود مستقیم کتاب از JSON به کاتالوگ ابری (با حفظ تمام فیلدها)
              </p>
              <textarea
                dir="ltr"
                rows={4}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder='{"name": "Schritte Plus A2.1", "level": "A2.1", "lessons": [...]}'
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] p-3 font-mono-num text-[12px] text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={!jsonInput.trim() || busyId === 'json-upload'}
                className="px-4 py-2 rounded-xl text-[12.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
              >
                {busyId === 'json-upload' ? 'در حال آپلود...' : 'ثبت و انتشار مستقیم JSON'}
              </button>
            </form>
          </section>

          {/* Published Catalog List */}
          <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-3.5 sm:p-6 space-y-3">
            <h2 className="text-[15.5px] sm:text-[16.5px] font-bold text-slate-900 dark:text-white">
              کتاب‌های منتشرشده در کاتالوگ و مارکت‌پلیس ({cloudBooks.length})
            </h2>
            {cloudBooks.length === 0 ? (
              <p className="text-[13px] text-slate-500 py-6 text-center">
                هنوز کتابی در کاتالوگ ابری منتشر نشده است.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {cloudBooks.map((b) => (
                  <div
                    key={b.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-de text-[14.5px] font-bold text-slate-900 dark:text-white truncate">
                          {b.name}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${TIER_STYLE[b.accessTier]}`}
                        >
                          {TIER_LABEL[b.accessTier]}
                          {b.accessTier === 'paid' && b.priceToman > 0
                            ? ` · ${b.priceToman.toLocaleString('fa-IR')} ت`
                            : ''}
                        </span>
                        {b.isOfficial && (
                          <span className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border border-indigo-500/20">
                            رسمی
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {b.level} · {b.category} · {b.lessonCount} درس · {b.wordCount} لغت ·{' '}
                        {b.authorName || 'کاربر'} · {b.isPublished ? 'منتشرشده' : 'مخفی'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      <select
                        value={b.accessTier}
                        disabled={busyId === b.id}
                        onChange={(e) =>
                          void handleQuickTierChange(b, e.target.value as BookAccessTier)
                        }
                        className="px-2 py-1.5 rounded-lg text-[11.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
                      >
                        <option value="free">رایگان</option>
                        <option value="subscription">ویژه اشتراک</option>
                        <option value="paid">فروشی</option>
                      </select>
                      <button
                        type="button"
                        disabled={busyId === b.id}
                        onClick={() => void handleTogglePublished(b)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        {b.isPublished ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        {b.isPublished ? 'مخفی' : 'نمایش'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === b.id}
                        onClick={() => void handleDeleteCloudBook(b)}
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
        </div>
      )}

      {/* ===== TAB 2: SUBSCRIPTIONS & REQUESTS ===== */}
      {tab === 'subscriptions' && (
        <div className="space-y-4 sm:space-y-6">
          {/* Pending Requests */}
          <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-3.5 sm:p-6 space-y-3">
            <h2 className="text-[15.5px] sm:text-[16.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-500" />
              درخواست‌های اشتراک و خرید ({requests.length})
            </h2>

            {requests.length === 0 ? (
              <p className="text-[13px] text-slate-500 py-6 text-center">
                فعلاً درخواستی ثبت نشده است. وقتی کاربران روی کتاب‌های ویژه یا ساخت کتاب جدید درخواست اشتراک بفرستند اینجا نمایش داده می‌شود.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {requests.map((r) => (
                  <div key={r.id} className="py-3 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold text-slate-900 dark:text-white">
                          {r.displayName}{' '}
                          <span className="text-[11.5px] font-normal text-slate-400">
                            ({r.email})
                          </span>
                        </p>
                        <p className="text-[12.5px] font-semibold text-indigo-600 dark:text-indigo-400">
                          {r.planName}
                        </p>
                        {r.message && (
                          <p className="text-[12.5px] text-slate-600 dark:text-slate-300 mt-1">
                            پیام: {r.message}
                          </p>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                          r.status === 'pending'
                            ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
                            : r.status === 'approved'
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                            : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25'
                        }`}
                      >
                        {r.status === 'pending'
                          ? 'در انتظار بررسی'
                          : r.status === 'approved'
                          ? 'تأیید‌شده'
                          : 'رد‌شده'}
                      </span>
                    </div>

                    {r.status === 'pending' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[
                          { label: 'تأیید ۳۰ روزه', days: 30 },
                          { label: 'تأیید ۹۰ روزه', days: 90 },
                          { label: 'تأیید ۱ ساله', days: 365 },
                        ].map((opt) => (
                          <button
                            key={opt.days}
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => void handleResolveRequest(r, 'approved', opt.days)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {opt.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => void handleResolveRequest(r, 'rejected')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          رد درخواست
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Active & Historical Subscriptions */}
          <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-3.5 sm:p-6 space-y-3">
            <h2 className="text-[15.5px] sm:text-[16.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Crown className="w-5 h-5 text-emerald-500" />
              مشترکین ثبت‌شده ({subscriptions.length})
            </h2>
            {subscriptions.length === 0 ? (
              <p className="text-[13px] text-slate-500 py-4 text-center">
                هنوز اشتراکی فعال نشده است.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {subscriptions.map((s) => {
                  const isActive =
                    s.status === 'active' && (s.expiresAt === 0 || s.expiresAt > Date.now());
                  return (
                    <div
                      key={s.uid}
                      className="py-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold text-slate-900 dark:text-white truncate">
                          {s.displayName || s.email || s.uid}
                        </p>
                        <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                          {s.planName} · {isActive ? 'فعال' : 'غیرفعال/لغوشده'} · انقضا:{' '}
                          {s.expiresAt
                            ? new Date(s.expiresAt).toLocaleDateString('fa-IR')
                            : 'نامحدود'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === s.uid}
                          onClick={() =>
                            void handleGrantSubscription(
                              {
                                uid: s.uid,
                                email: s.email || '',
                                displayName: s.displayName || 'کاربر',
                                role: 'learner',
                              },
                              30
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold bg-indigo-600 text-white cursor-pointer disabled:opacity-50"
                        >
                          تمدید +۳۰ روز
                        </button>
                        {isActive && (
                          <button
                            type="button"
                            disabled={busyId === s.uid}
                            onClick={() => void handleRevokeSubscription(s)}
                            className="px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border border-rose-500/30 text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-50"
                          >
                            لغو
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* All Registered Users — manual grant */}
          <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-3.5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15.5px] sm:text-[16.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-500" />
                کاربران ثبت‌نام‌شده ({allUsers.length})
              </h2>
              <select
                value={grantDays}
                onChange={(e) => setGrantDays(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg text-[12px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
              >
                <option value={30}>اعطای ۳۰ روزه</option>
                <option value={90}>اعطای ۹۰ روزه</option>
                <option value={365}>اعطای ۱ ساله</option>
              </select>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {allUsers.map((u) => {
                const sub = subscriptions.find((s) => s.uid === u.uid);
                const active =
                  sub && sub.status === 'active' && (sub.expiresAt === 0 || sub.expiresAt > Date.now());
                return (
                  <div
                    key={u.uid}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-bold text-slate-900 dark:text-white truncate">
                        {u.displayName}
                        {active && (
                          <span className="mr-2 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px]">
                            دارای اشتراک
                          </span>
                        )}
                      </p>
                      <p dir="ltr" className="text-[11.5px] text-slate-500 text-right truncate">
                        {u.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === u.uid}
                      onClick={() => void handleGrantSubscription(u, grantDays)}
                      className="px-3 py-1.5 rounded-lg text-[11.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                    >
                      {active ? `تمدید ${grantDays} روز` : `فعال‌سازی ${grantDays} روز`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ===== TAB 3: GLOBAL MEDIA ===== */}
      {tab === 'media' && (
        <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-3.5 sm:p-6 space-y-5">
          <h2 className="text-[15.5px] sm:text-[16.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="w-5 h-5 text-emerald-500" />
            افزودن فیلم، سریال، صوت و پادکست به کاتالوگ عمومی
          </h2>

          <form onSubmit={handlePublishMedia} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <select
                value={mediaKind}
                onChange={(e) => setMediaKind(e.target.value as typeof mediaKind)}
                className="px-3 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
              >
                <option value="video">فیلم / ویدیو</option>
                <option value="series">سریال چندقسمتی</option>
                <option value="audio">فایل صوتی</option>
                <option value="podcast">پادکست</option>
              </select>
              <input
                type="text"
                required
                value={mediaTitle}
                onChange={(e) => setMediaTitle(e.target.value)}
                placeholder="عنوان (مثل Nicos Weg A1)"
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
              />
              <select
                value={mediaLevel}
                onChange={(e) => setMediaLevel(e.target.value)}
                className="px-3 py-2.5 rounded-xl text-[13px] font-de border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
              >
                {['A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2', 'B2', 'C1', 'C2', 'All'].map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="url"
                dir="ltr"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="لینک ویدیو یا MP3 / YouTube"
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
              />
              <input
                type="text"
                value={mediaArtist}
                onChange={(e) => setMediaArtist(e.target.value)}
                placeholder="منبع / سازنده (مثل DW)"
                className="px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
              />
            </div>
            <input
              type="url"
              dir="ltr"
              value={mediaPoster}
              onChange={(e) => setMediaPoster(e.target.value)}
              placeholder="لینک پوستر یا کاور (اختیاری)"
              className="w-full px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            />
            <textarea
              rows={2}
              value={mediaDesc}
              onChange={(e) => setMediaDesc(e.target.value)}
              placeholder="توضیحات کوتاه..."
              className="w-full px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            />
            <button
              type="submit"
              disabled={!mediaTitle.trim() || busyId === 'media-upload'}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-[13px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              {busyId === 'media-upload' ? 'در حال ثبت...' : 'انتشار در مرکز رسانه'}
            </button>
          </form>

          {cloudMedia.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-3 border-t border-slate-200 dark:border-slate-800">
              {cloudMedia.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-de text-[14px] font-bold text-slate-900 dark:text-white truncate">
                      {m.title}
                    </p>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400">
                      {m.kind} · {m.level} {m.artist ? `· ${m.artist}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => void handleDeleteMedia(m.id)}
                    className="p-2 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
