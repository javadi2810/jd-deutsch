'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  BookOpen,
  Film,
  Users,
  RefreshCw,
  AlertCircle,
  Plus,
  Trash2,
  CheckCircle2,
  TrendingUp,
  ShoppingBag,
  Wallet,
  Settings,
} from 'lucide-react';
import type {
  AdminFinanceSummary,
  AdminUserSummary,
  AuthorWallet,
  BookData,
  BookSaleRecord,
  GlobalMediaItem,
  PayoutRequest,
  PlatformSettings,
  SubscriptionRequest,
  UserSubscription,
  WalletTransaction,
} from '@/types';
import {
  deleteCatalogMedia,
  fetchAdminFinance,
  fetchAdminPayouts,
  fetchAdminStats,
  fetchPlatformSettings,
  listAdminSales,
  listAllSubscriptions,
  listCatalogBooks,
  listCatalogMedia,
  listSubscriptionRequests,
  listUsersForAdmin,
  publishMediaToCatalog,
  type CatalogBookMeta,
} from '@/lib/cloudCatalog';
import { uid } from '@/lib/audio';
import { AdminFinanceTab } from './admin/AdminFinanceTab';
import { AdminModerationTab } from './admin/AdminModerationTab';
import { AdminUsersTab } from './admin/AdminUsersTab';
import { AdminSalesTab } from './admin/AdminSalesTab';
import { AdminPayoutsTab } from './admin/AdminPayoutsTab';
import { AdminSettingsTab } from './admin/AdminSettingsTab';

interface AdminViewProps {
  userUid: string;
  userDisplayName?: string;
  isAdmin: boolean;
  localBooks: BookData[];
  onNotify: (msg: string) => void;
  onCatalogChanged: () => void;
  onOpenBookForModeration: (meta: CatalogBookMeta) => Promise<void>;
}

type AdminTab = 'finance' | 'books' | 'users' | 'sales' | 'payouts' | 'media' | 'settings';

export const AdminView: React.FC<AdminViewProps> = ({
  userUid,
  userDisplayName,
  isAdmin,
  localBooks,
  onNotify,
  onCatalogChanged,
  onOpenBookForModeration,
}) => {
  const [tab, setTab] = useState<AdminTab>('finance');
  const [stats, setStats] = useState<{
    books: number;
    media: number;
    users: number;
    pendingBooks?: number;
    pendingPayouts?: number;
  }>({ books: 0, media: 0, users: 0 });
  const [cloudBooks, setCloudBooks] = useState<CatalogBookMeta[]>([]);
  const [cloudMedia, setCloudMedia] = useState<GlobalMediaItem[]>([]);
  const [requests, setRequests] = useState<SubscriptionRequest[]>([]);
  const [subscriptions, setSubscriptions] = useState<UserSubscription[]>([]);
  const [allUsers, setAllUsers] = useState<AdminUserSummary[]>([]);
  const [sales, setSales] = useState<BookSaleRecord[]>([]);
  const [wallets, setWallets] = useState<AuthorWallet[]>([]);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>([]);
  const [walletTxs, setWalletTxs] = useState<WalletTransaction[]>([]);
  const [finance, setFinance] = useState<AdminFinanceSummary | null>(null);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);

  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Media quick publish
  const [mediaKind, setMediaKind] = useState<'video' | 'series' | 'audio' | 'podcast'>('series');
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaLevel, setMediaLevel] = useState('A1.2');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaPoster, setMediaPoster] = useState('');
  const [mediaArtist, setMediaArtist] = useState('');
  const [mediaDesc, setMediaDesc] = useState('');

  const refreshAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [s, bPage, mPage, reqList, subList, uList, salesList, payoutData, finData, cfg] =
        await Promise.all([
          fetchAdminStats(),
          listCatalogBooks({ pageSize: 50, includeUnpublished: true }),
          listCatalogMedia({ pageSize: 50, includeUnpublished: true }),
          listSubscriptionRequests(),
          listAllSubscriptions(),
          listUsersForAdmin(),
          listAdminSales().catch(() => [] as BookSaleRecord[]),
          fetchAdminPayouts().catch(() => ({
            wallets: [] as AuthorWallet[],
            requests: [] as PayoutRequest[],
            transactions: [] as WalletTransaction[],
          })),
          fetchAdminFinance().catch(() => null),
          fetchPlatformSettings().catch(() => null),
        ]);
      setStats(s);
      setCloudBooks(bPage.items);
      setCloudMedia(mPage.items);
      setRequests(reqList);
      setSubscriptions(subList);
      setAllUsers(uList);
      setSales(salesList);
      setWallets(payoutData.wallets);
      setPayoutRequests(payoutData.requests);
      setWalletTxs(payoutData.transactions);
      setFinance(finData);
      setSettings(cfg);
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
          برای مدیریت کاربران، بررسی کتاب‌ها، فروش‌ها، کیف پول نویسندگان و گزارش مالی باید با حساب مدیر وارد شوید.
        </p>
      </div>
    );
  }

  const pendingSubCount = requests.filter((r) => r.status === 'pending').length;
  const pendingBookCount = cloudBooks.filter((b) => b.reviewStatus === 'pending').length;
  const pendingPayoutCount = payoutRequests.filter((r) => r.status === 'pending').length;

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

  const tabs: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'finance', label: 'داشبورد و درآمد', icon: TrendingUp },
    { id: 'books', label: 'بررسی کتاب‌ها', icon: BookOpen, badge: pendingBookCount },
    { id: 'users', label: 'کاربران و اشتراک', icon: Users, badge: pendingSubCount },
    { id: 'sales', label: 'فروش و تسویه ماهانه', icon: ShoppingBag },
    { id: 'payouts', label: 'کیف پول و پرداخت', icon: Wallet, badge: pendingPayoutCount },
    { id: 'media', label: 'رسانه‌ها', icon: Film },
    { id: 'settings', label: 'تنظیمات و قوانین', icon: Settings },
  ];

  return (
    <div className="space-y-4 sm:space-y-5 pb-10">
      {/* Command Center Header */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-[19px] sm:text-[22px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-indigo-500" />
            مرکز فرماندهی و مدیریت کل سایت
          </h1>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
            مدیریت کامل کاربران، بررسی هوشمند کتاب‌ها، ثبت فروش‌های بله، تسویه کیف پول نویسندگان و گزارش روند سود خالص.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshAll()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          بروزرسانی همه بخش‌ها
        </button>
      </section>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-700 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="break-words">{errorMsg}</span>
        </div>
      )}

      {/* Quick Operational Counters */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {[
          {
            label: 'کتاب در انتظار تأیید',
            value: pendingBookCount,
            onClick: () => setTab('books'),
            accent: pendingBookCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white',
          },
          {
            label: 'درخواست اشتراک معلق',
            value: pendingSubCount,
            onClick: () => setTab('users'),
            accent: pendingSubCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white',
          },
          {
            label: 'درخواست برداشت نویسنده',
            value: pendingPayoutCount,
            onClick: () => setTab('payouts'),
            accent: pendingPayoutCount > 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-900 dark:text-white',
          },
          {
            label: 'کل کاربران ثبت‌شده',
            value: stats.users,
            onClick: () => setTab('users'),
            accent: 'text-emerald-600 dark:text-emerald-400',
          },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className="text-right rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] hover:border-indigo-400/60 p-3.5 sm:p-4 transition-colors cursor-pointer"
          >
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">{item.label}</p>
            <p className={`font-mono-num text-[20px] sm:text-[24px] xl:text-[28px] font-extrabold mt-0.5 ${item.accent}`}>
              {item.value}
            </p>
          </button>
        ))}
      </section>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto xl:flex-wrap xl:overflow-visible no-scrollbar pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-[12.5px] font-bold whitespace-nowrap cursor-pointer shrink-0 transition-colors ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white dark:bg-[#131a30] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-indigo-400'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
              {t.badge && t.badge > 0 ? (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold leading-none ${
                    active ? 'bg-white text-indigo-700' : 'bg-rose-500 text-white'
                  }`}
                >
                  {t.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {tab === 'finance' && (
        <AdminFinanceTab finance={finance} onRefresh={refreshAll} onNotify={onNotify} />
      )}

      {tab === 'books' && (
        <AdminModerationTab
          userUid={userUid}
          userDisplayName={userDisplayName}
          localBooks={localBooks}
          cloudBooks={cloudBooks}
          onRefresh={refreshAll}
          onCatalogChanged={onCatalogChanged}
          onNotify={onNotify}
          onOpenBookForModeration={onOpenBookForModeration}
        />
      )}

      {tab === 'users' && (
        <AdminUsersTab
          adminUid={userUid}
          allUsers={allUsers}
          subscriptions={subscriptions}
          requests={requests}
          cloudBooks={cloudBooks}
          settings={settings}
          onRefresh={refreshAll}
          onCatalogChanged={onCatalogChanged}
          onNotify={onNotify}
          onOpenBookForModeration={onOpenBookForModeration}
        />
      )}

      {tab === 'sales' && (
        <AdminSalesTab
          sales={sales}
          cloudBooks={cloudBooks}
          allUsers={allUsers}
          settings={settings}
          onRefresh={refreshAll}
          onNotify={onNotify}
        />
      )}

      {tab === 'payouts' && (
        <AdminPayoutsTab
          wallets={wallets}
          requests={payoutRequests}
          transactions={walletTxs}
          onRefresh={refreshAll}
          onNotify={onNotify}
        />
      )}

      {tab === 'settings' && (
        <AdminSettingsTab
          settings={settings}
          onSaved={(next) => setSettings(next)}
          onNotify={onNotify}
        />
      )}

      {tab === 'media' && (
        <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-5">
          <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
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
                placeholder="لینک ویدیو یا صوت"
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
              />
              <input
                type="text"
                value={mediaArtist}
                onChange={(e) => setMediaArtist(e.target.value)}
                placeholder="منبع / سازنده"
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
