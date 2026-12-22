'use client';

import React, { useMemo, useState } from 'react';
import {
  Users,
  Search,
  Crown,
  Clock,
  Check,
  X,
  Ban,
  ShieldCheck,
  BookOpen,
  Wallet,
  Loader2,
  UserCog,
  Trash2,
  BookOpenCheck,
  AlertTriangle,
  CalendarClock,
  TrendingUp,
} from 'lucide-react';
import {
  deleteCatalogBook,
  fetchAdminUserDossier,
  resolveSubscriptionRequest,
  setUserSubscription,
  updateAdminUser,
  type CatalogBookMeta,
} from '@/lib/cloudCatalog';
import { formatDateFa, formatToman } from '@/lib/receiptUpload';
import {
  DAY_MS,
  buildSubscriptionPlanName,
  estimateSubscriptionPrice,
  getSubscriptionMetrics,
  type SubscriptionProgressMetrics,
} from '@/lib/subscriptionMath';
import { BookCoverThumb } from '@/components/BookCoverThumb';
import type {
  AdminUserDossier,
  AdminUserSummary,
  PlatformSettings,
  SubscriptionRequest,
  UserSubscription,
} from '@/types';

interface AdminUsersTabProps {
  adminUid: string;
  allUsers: AdminUserSummary[];
  subscriptions: UserSubscription[];
  requests: SubscriptionRequest[];
  cloudBooks?: CatalogBookMeta[];
  settings?: PlatformSettings | null;
  onRefresh: () => Promise<void>;
  onCatalogChanged?: () => void;
  onNotify: (msg: string) => void;
  onOpenBookForModeration?: (meta: CatalogBookMeta) => Promise<void>;
}

const PRESET_DAYS = [3, 7, 14, 30, 90, 180, 365];

function barColorByHealth(health: SubscriptionProgressMetrics['health']): string {
  if (health === 'critical') return 'bg-rose-500';
  if (health === 'warning') return 'bg-amber-500';
  if (health === 'unlimited') return 'bg-indigo-500';
  if (health === 'healthy') return 'bg-emerald-500';
  return 'bg-slate-400';
}

function badgeClassByHealth(health: SubscriptionProgressMetrics['health']): string {
  if (health === 'critical') {
    return 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25';
  }
  if (health === 'warning') {
    return 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25';
  }
  if (health === 'unlimited') {
    return 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25';
  }
  if (health === 'healthy') {
    return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25';
  }
  return 'bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-500/25';
}

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({
  adminUid,
  allUsers,
  subscriptions,
  requests,
  cloudBooks = [],
  settings,
  onRefresh,
  onCatalogChanged,
  onNotify,
  onOpenBookForModeration,
}) => {
  const [query, setQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'subscribed' | 'expiring' | 'blocked'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dossier, setDossier] = useState<AdminUserDossier | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [deleteBookTarget, setDeleteBookTarget] = useState<
    AdminUserDossier['publishedBooks'][number] | null
  >(null);

  // Support note / block / grant subscription form inside dossier
  const [blockReason, setBlockReason] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [phone, setPhone] = useState('');
  const [grantDays, setGrantDays] = useState<number>(30);
  const [customPaidInput, setCustomPaidInput] = useState('');

  // Request approval controls (per-request days & optional discount paid amount)
  const [reqDaysMap, setReqDaysMap] = useState<Record<string, number>>({});
  const [reqPaidMap, setReqPaidMap] = useState<Record<string, string>>({});

  const subMap = useMemo(() => {
    const m = new Map<string, UserSubscription>();
    for (const s of subscriptions) m.set(s.uid, s);
    return m;
  }, [subscriptions]);

  const userMap = useMemo(() => {
    const m = new Map<string, AdminUserSummary>();
    for (const u of allUsers) m.set(u.uid, u);
    return m;
  }, [allUsers]);

  const subChartRows = useMemo(() => {
    const now = Date.now();
    const rows = subscriptions.map((sub) => {
      const user = userMap.get(sub.uid);
      const metrics = getSubscriptionMetrics(sub, now);
      return {
        sub,
        displayName: user?.displayName || sub.displayName || sub.email || 'کاربر',
        email: user?.email || sub.email || '',
        metrics,
      };
    });
    // Sort active soonest-expiring first, then expired/revoked
    return rows.sort((a, b) => {
      if (a.metrics.isActive !== b.metrics.isActive) {
        return a.metrics.isActive ? -1 : 1;
      }
      if (a.metrics.isUnlimited !== b.metrics.isUnlimited) {
        return a.metrics.isUnlimited ? 1 : -1;
      }
      return a.metrics.expiresAt - b.metrics.expiresAt;
    });
  }, [subscriptions, userMap]);

  const subStats = useMemo(() => {
    let active = 0;
    let warning = 0;
    let critical = 0;
    let expired = 0;
    for (const r of subChartRows) {
      if (!r.metrics.isActive) expired += 1;
      else {
        active += 1;
        if (r.metrics.health === 'critical') critical += 1;
        else if (r.metrics.health === 'warning') warning += 1;
      }
    }
    return { active, warning, critical, expired };
  }, [subChartRows]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    return allUsers.filter((u) => {
      const sub = subMap.get(u.uid);
      const metrics = getSubscriptionMetrics(sub, now);
      if (filterStatus === 'subscribed' && !metrics.isActive) return false;
      if (
        filterStatus === 'expiring' &&
        (!metrics.isActive || (metrics.health !== 'warning' && metrics.health !== 'critical'))
      ) {
        return false;
      }
      if (filterStatus === 'blocked' && !u.isBlocked) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q)
      );
    });
  }, [allUsers, query, filterStatus, subMap]);

  const openDossier = async (uid: string) => {
    setDossierLoading(true);
    try {
      const d = await fetchAdminUserDossier(uid);
      setDossier(d);
      setBlockReason(d.user.blockedReason || '');
      setAdminNote(d.user.adminNote || '');
      setPhone(d.user.phone || '');
      setCustomPaidInput('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در دریافت پرونده کاربر');
    } finally {
      setDossierLoading(false);
    }
  };

  const handleGrantSub = async (u: AdminUserSummary, rawDays: number, paidRaw: string) => {
    const days = Math.max(1, Math.min(3650, Math.round(Number(rawDays) || 30)));
    const hasCustomPaid = paidRaw.trim() !== '' && Number.isFinite(Number(paidRaw));
    const paidAmount = hasCustomPaid ? Math.max(0, Math.round(Number(paidRaw))) : null;
    const planName = buildSubscriptionPlanName(days);

    setBusyId(u.uid);
    try {
      const result = await setUserSubscription({
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        status: 'active',
        planName,
        durationDays: days,
        expiresAt: Date.now() + days * DAY_MS,
        paidAmount,
        recordRevenue: true,
        note: 'اعطای دستی از پنل مدیریت',
        adminUid,
      });
      const rev = result.recordedRevenue ?? 0;
      onNotify(
        rev > 0
          ? `اشتراک ${days} روزه برای «${u.displayName}» فعال شد و ${formatToman(rev)} به درآمد سایت اضافه شد.`
          : `اشتراک ${days} روزه (رایگان / هدیه) برای «${u.displayName}» فعال شد.`
      );
      setCustomPaidInput('');
      await onRefresh();
      if (dossier?.user.uid === u.uid) await openDossier(u.uid);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'فعال‌سازی اشتراک ناموفق بود.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeSub = async (u: AdminUserSummary) => {
    setBusyId(u.uid);
    try {
      await setUserSubscription({
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        status: 'revoked',
        planName: 'لغوشده',
        expiresAt: Date.now(),
        recordRevenue: false,
        note: 'لغو توسط مدیر',
        adminUid,
      });
      onNotify(`اشتراک «${u.displayName}» لغو شد.`);
      await onRefresh();
      if (dossier?.user.uid === u.uid) await openDossier(u.uid);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleBlock = async (u: AdminUserSummary, nextBlocked: boolean) => {
    setBusyId(u.uid);
    try {
      await updateAdminUser(u.uid, {
        isBlocked: nextBlocked,
        blockedReason: nextBlocked ? blockReason.trim() || 'مسدودشده توسط مدیر' : '',
        adminNote,
        phone,
      });
      onNotify(
        nextBlocked ? `حساب «${u.displayName}» مسدود شد.` : `حساب «${u.displayName}» رفع مسدودیت شد.`
      );
      await onRefresh();
      await openDossier(u.uid);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'عملیات انجام نشد.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSupportNotes = async () => {
    if (!dossier) return;
    setBusyId(dossier.user.uid);
    try {
      await updateAdminUser(dossier.user.uid, { adminNote, phone });
      onNotify('یادداشت پشتیبانی ذخیره شد.');
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenPublishedBook = async (b: AdminUserDossier['publishedBooks'][number]) => {
    if (!onOpenBookForModeration || !dossier) return;
    const matched = cloudBooks.find((cb) => cb.id === b.id);
    const meta: CatalogBookMeta = matched || {
      id: b.id,
      name: b.name,
      level: b.level || 'Other',
      category: 'کتاب درسی',
      coverImage: b.coverImage,
      coverColor: b.coverColor || '#3b5bdb',
      lessonCount: 0,
      wordCount: 0,
      isPublished: b.isPublished,
      authorUid: dossier.user.uid,
      authorName: dossier.user.displayName,
      accessTier: 'free',
      priceToman: 0,
      isOfficial: false,
      reviewStatus:
        b.reviewStatus === 'pending' || b.reviewStatus === 'rejected'
          ? b.reviewStatus
          : 'approved',
      salesCount: b.salesCount,
    };
    setDossier(null);
    await onOpenBookForModeration(meta);
  };

  const handleConfirmDeletePublished = async () => {
    if (!deleteBookTarget || !dossier) return;
    const target = deleteBookTarget;
    setBusyId(`del-${target.id}`);
    try {
      await deleteCatalogBook(target.id);
      onNotify(`کتاب «${target.name}» فقط از کتابخانه عمومی حذف شد.`);
      setDeleteBookTarget(null);
      onCatalogChanged?.();
      await onRefresh();
      await openDossier(dossier.user.uid);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'حذف کتاب ناموفق بود.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveReq = async (
    req: SubscriptionRequest,
    decision: 'approved' | 'rejected',
    rawDays?: number
  ) => {
    const days = Math.max(1, Math.min(3650, Math.round(rawDays ?? reqDaysMap[req.id] ?? 30)));
    const paidRaw = (reqPaidMap[req.id] || '').trim();
    const hasCustomPaid = paidRaw !== '' && Number.isFinite(Number(paidRaw));
    const paidAmount = hasCustomPaid ? Math.max(0, Math.round(Number(paidRaw))) : null;

    setBusyId(req.id);
    try {
      const result = await resolveSubscriptionRequest({
        req,
        decision,
        durationDays: days,
        paidAmount,
        recordRevenue: decision === 'approved',
        adminUid,
        adminNote:
          decision === 'approved' ? `فعال‌سازی ${days} روزه توسط مدیر` : 'رد شده توسط مدیر',
      });
      if (decision === 'approved') {
        const rev = result.recordedRevenue ?? 0;
        onNotify(
          rev > 0
            ? `اشتراک ${days} روزه «${req.displayName}» فعال شد و ${formatToman(rev)} به درآمد سایت اضافه شد.`
            : `اشتراک ${days} روزه «${req.displayName}» به‌صورت رایگان فعال شد.`
        );
      } else {
        onNotify(`درخواست «${req.displayName}» رد شد.`);
      }
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'بررسی درخواست ناموفق بود.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingReqs = requests.filter((r) => r.status === 'pending');
  const dossierStdPrice = estimateSubscriptionPrice(grantDays, settings);
  const dossierPreviewAmount =
    customPaidInput.trim() !== '' && Number.isFinite(Number(customPaidInput))
      ? Math.max(0, Math.round(Number(customPaidInput)))
      : dossierStdPrice;

  const dossierMetrics = dossier ? getSubscriptionMetrics(dossier.subscription) : null;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Subscription Duration Overview & Per-User Progress Chart */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="space-y-0.5">
            <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-indigo-500" />
              نمودار زمان باقی‌مانده اشتراک کاربران
            </h2>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              نمایش دقیق مدت اشتراک فعال‌شده و زمان باقی‌مانده برای هر کاربر (مرتب‌شده از نزدیک‌ترین زمان پایان).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
              فعال: {subStats.active}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25">
              کمتر از ۷ روز: {subStats.warning}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/25">
              بحرانی: {subStats.critical}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              منقضی/لغو: {subStats.expired}
            </span>
          </div>
        </div>

        {subChartRows.length === 0 ? (
          <p className="text-[13px] text-slate-500 py-6 text-center">
            هنوز اشتراکی برای کاربران ثبت نشده است.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3">
            {subChartRows.map(({ sub, displayName, email, metrics }) => (
              <button
                key={sub.uid}
                type="button"
                onClick={() => void openDossier(sub.uid)}
                className="text-right rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1224] hover:border-indigo-500/60 p-3.5 space-y-2.5 transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[13.5px] font-extrabold text-slate-900 dark:text-white truncate">
                      {displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {sub.planName}
                      {email ? ` · ${email}` : ''}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border shrink-0 tabular-nums ${badgeClassByHealth(
                      metrics.health
                    )}`}
                  >
                    {metrics.remainingLabel}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="h-2.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColorByHealth(
                        metrics.health
                      )}`}
                      style={{ width: `${Math.max(metrics.isActive ? 4 : 0, metrics.remainingPct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-500 tabular-nums">
                    <span>
                      {metrics.isUnlimited
                        ? 'دسترسی نامحدود'
                        : `کل مدت: ${metrics.totalDays} روز (${metrics.remainingPct}٪ مانده)`}
                    </span>
                    {!metrics.isUnlimited && metrics.expiresAt > 0 && (
                      <span>پایان: {formatDateFa(metrics.expiresAt)}</span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Subscription Requests Queue */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3">
        <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Clock className="w-5 h-5 text-amber-500" />
          درخواست‌های اشتراک و خرید ({pendingReqs.length} در انتظار)
        </h2>
        {requests.length === 0 ? (
          <p className="text-[13px] text-slate-500 py-4 text-center">درخواستی ثبت نشده است.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[28rem] overflow-y-auto">
            {requests.map((r) => {
              const selectedDays = reqDaysMap[r.id] ?? 30;
              const stdPrice = estimateSubscriptionPrice(selectedDays, settings);
              const paidVal = reqPaidMap[r.id] ?? '';

              return (
                <div key={r.id} className="py-3 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-bold text-slate-900 dark:text-white">
                        {r.displayName}{' '}
                        <span dir="ltr" className="text-[11px] font-normal text-slate-400">
                          ({r.email})
                        </span>
                      </p>
                      <p className="text-[12px] font-semibold text-indigo-600 dark:text-indigo-400">
                        {r.planName}
                      </p>
                      {r.message && (
                        <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-0.5">
                          پیام: {r.message}
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${
                        r.status === 'pending'
                          ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
                          : r.status === 'approved'
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                          : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25'
                      }`}
                    >
                      {r.status === 'pending'
                        ? 'در انتظار'
                        : r.status === 'approved'
                        ? 'تأیید‌شده'
                        : 'رد‌شده'}
                    </span>
                  </div>
                  {r.status === 'pending' && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1224] p-2.5 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {PRESET_DAYS.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setReqDaysMap((prev) => ({ ...prev, [r.id]: d }))}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                              selectedDays === d
                                ? 'bg-indigo-600 text-white'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {d} روز
                          </button>
                        ))}
                        <input
                          type="number"
                          min={1}
                          max={3650}
                          value={selectedDays}
                          onChange={(e) =>
                            setReqDaysMap((prev) => ({
                              ...prev,
                              [r.id]: Math.max(1, Number(e.target.value) || 1),
                            }))
                          }
                          className="w-20 h-7 px-2 rounded-lg text-[11.5px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] tabular-nums"
                          title="تعداد روز دلخواه"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          step={1000}
                          value={paidVal}
                          onChange={(e) =>
                            setReqPaidMap((prev) => ({ ...prev, [r.id]: e.target.value }))
                          }
                          placeholder={`مبلغ واقعی (خالی = ${formatToman(stdPrice)})`}
                          className="flex-1 min-w-[190px] h-8 px-2.5 rounded-lg text-[11.5px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] tabular-nums"
                        />
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => void handleResolveReq(r, 'approved', selectedDays)}
                          className="inline-flex items-center gap-1 h-8 px-3 rounded-lg text-[11.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          تأیید ({selectedDays} روز)
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => void handleResolveReq(r, 'rejected')}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11.5px] font-semibold border border-rose-500/30 text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          رد
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Full Searchable User Directory */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-500" />
            جستجو و دسترسی کامل به همه کاربران ({filteredUsers.length} از {allUsers.length})
          </h2>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                ['all', 'همه'],
                ['subscribed', `فعال (${subStats.active})`],
                ['expiring', `رو به اتمام (${subStats.warning + subStats.critical})`],
                ['blocked', 'مسدودشده'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilterStatus(id)}
                className={`px-2.5 py-1 rounded-lg text-[11.5px] font-bold cursor-pointer ${
                  filterStatus === id
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو با نام، ایمیل، شماره تماس یا شناسه کاربر..."
            className="w-full h-10 pr-9 pl-3 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          />
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filteredUsers.map((u) => {
            const sub = subMap.get(u.uid);
            const metrics = getSubscriptionMetrics(sub);
            return (
              <div
                key={u.uid}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-[13.5px] font-bold text-slate-900 dark:text-white truncate">
                      {u.displayName}
                    </p>
                    {u.role === 'admin' && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                        مدیر
                      </span>
                    )}
                    {metrics.isActive && (
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[10px] font-bold tabular-nums ${badgeClassByHealth(
                          metrics.health
                        )}`}
                      >
                        {metrics.remainingLabel}
                      </span>
                    )}
                    {u.isBlocked && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                        مسدود
                      </span>
                    )}
                  </div>
                  <p dir="ltr" className="text-[11.5px] text-slate-500 text-right truncate">
                    {u.email}
                    {u.phone ? ` · ${u.phone}` : ''}
                  </p>
                  {metrics.isActive && !metrics.isUnlimited && (
                    <div className="flex items-center gap-2 max-w-xs pt-0.5">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barColorByHealth(metrics.health)}`}
                          style={{ width: `${Math.max(4, metrics.remainingPct)}%` }}
                        />
                      </div>
                      <span className="text-[10.5px] text-slate-500 tabular-nums shrink-0">
                        از {metrics.totalDays} روز
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void openDossier(u.uid)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                  >
                    <UserCog className="w-3.5 h-3.5" />
                    مشاهده پرونده و اشتراک
                  </button>
                </div>
              </div>
            );
          })}
          {filteredUsers.length === 0 && (
            <p className="text-[13px] text-slate-500 py-6 text-center">کاربری پیدا نشد.</p>
          )}
        </div>
      </section>

      {/* User Dossier Modal */}
      {(dossier || dossierLoading) && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs"
          onClick={() => !dossierLoading && setDossier(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4 shadow-2xl"
          >
            {dossierLoading || !dossier ? (
              <div className="py-12 flex flex-col items-center gap-2 text-slate-500">
                <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
                <span className="text-[13px]">در حال بارگذاری اطلاعات کامل کاربر...</span>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      {dossier.user.displayName}
                      {dossier.user.isBlocked && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-600 text-[11px]">
                          مسدود
                        </span>
                      )}
                    </h3>
                    <p dir="ltr" className="text-[12px] text-slate-500 text-right truncate">
                      {dossier.user.email}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      عضویت: {formatDateFa(dossier.user.createdAt)} · شناسه: {dossier.user.uid}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDossier(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Activity Mini KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center tabular-nums">
                  {[
                    { lbl: 'کتاب شخصی', val: dossier.stats.personalBookCount },
                    { lbl: 'کتاب منتشرشده', val: dossier.stats.publishedBookCount },
                    { lbl: 'آزمون‌ها', val: dossier.stats.quizCount },
                    { lbl: 'کارت‌های مرور', val: dossier.stats.srsCount },
                  ].map((s) => (
                    <div
                      key={s.lbl}
                      className="rounded-xl bg-slate-50 dark:bg-[#0d1224] border border-slate-200 dark:border-slate-800 p-2.5"
                    >
                      <p className="text-[18px] font-extrabold text-slate-900 dark:text-white">
                        {s.val}
                      </p>
                      <p className="text-[11px] text-slate-500">{s.lbl}</p>
                    </div>
                  ))}
                </div>

                {/* Subscription Control with Duration Chart & Auto-Revenue */}
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/8 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13.5px] font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-amber-500" />
                      {dossierMetrics?.isActive
                        ? dossier.subscription?.planName || 'اشتراک فعال'
                        : 'بدون اشتراک فعال'}
                    </p>
                    {dossierMetrics && (
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold border tabular-nums ${badgeClassByHealth(
                          dossierMetrics.health
                        )}`}
                      >
                        {dossierMetrics.remainingLabel}
                      </span>
                    )}
                  </div>

                  {/* Visual progress bar for current user's subscription */}
                  {dossierMetrics && dossierMetrics.isActive && !dossierMetrics.isUnlimited && (
                    <div className="rounded-xl bg-white/80 dark:bg-[#0d1224] border border-slate-200/70 dark:border-slate-800 p-3 space-y-2">
                      <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${barColorByHealth(
                            dossierMetrics.health
                          )}`}
                          style={{ width: `${Math.max(4, dossierMetrics.remainingPct)}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                        <span>کل مدت: {dossierMetrics.totalDays} روز</span>
                        <span>شروع: {formatDateFa(dossierMetrics.startedAt)}</span>
                        <span>پایان: {formatDateFa(dossierMetrics.expiresAt)}</span>
                        <span className="font-bold">{dossierMetrics.remainingPct}٪ باقی‌مانده</span>
                      </div>
                    </div>
                  )}

                  {/* Quick duration chips + custom days input */}
                  <div className="space-y-1.5">
                    <p className="text-[11.5px] font-semibold text-slate-700 dark:text-slate-200">
                      انتخاب مدت زمان اشتراک (تعداد روز دلخواه):
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {PRESET_DAYS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setGrantDays(d)}
                          className={`px-2.5 py-1 rounded-lg text-[11.5px] font-bold cursor-pointer ${
                            grantDays === d
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'bg-white dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {d} روز
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        max={3650}
                        value={grantDays}
                        onChange={(e) => setGrantDays(Math.max(1, Number(e.target.value) || 1))}
                        className="w-24 h-8 px-2.5 rounded-lg text-[12px] font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1224] tabular-nums"
                        placeholder="روز"
                      />
                    </div>
                  </div>

                  {/* Actual received amount / discount override */}
                  <div className="space-y-1.5">
                    <label className="text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                      مبلغ واقعی دریافت‌شده (تومان) — اختیاری برای تخفیف یا هدیه:
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={customPaidInput}
                      onChange={(e) => setCustomPaidInput(e.target.value)}
                      placeholder={`اگر خالی بماند، مبلغ پایه (${formatToman(dossierStdPrice)}) ثبت می‌شود`}
                      className="w-full h-9 px-3 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1224] tabular-nums"
                    />
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                      {dossierPreviewAmount > 0 ? (
                        <>
                          مبلغی که در درآمد کل سایت ثبت می‌شود:{' '}
                          <strong className="text-emerald-700 dark:text-emerald-300">
                            {formatToman(dossierPreviewAmount)}
                          </strong>
                          {customPaidInput.trim() !== '' && dossierPreviewAmount < dossierStdPrice && (
                            <span className="text-amber-700 dark:text-amber-300">
                              {' '}
                              (تخفیف نسبت به پایه {formatToman(dossierStdPrice)})
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                          رایگان / هدیه — مبلغی در درآمد سایت ثبت نمی‌شود.
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === dossier.user.uid}
                      onClick={() => void handleGrantSub(dossier.user, grantDays, customPaidInput)}
                      className="px-4 py-2 rounded-xl text-[12px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                    >
                      فعال‌سازی {grantDays} روزه و ثبت درآمد
                    </button>
                    {dossier.subscription?.status === 'active' && (
                      <button
                        type="button"
                        disabled={busyId === dossier.user.uid}
                        onClick={() => void handleRevokeSub(dossier.user)}
                        className="px-3 py-2 rounded-xl text-[12px] font-semibold border border-rose-500/35 text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-50"
                      >
                        لغو اشتراک
                      </button>
                    )}
                  </div>
                </div>

                {/* Wallet summary if author */}
                {dossier.wallet && (
                  <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/8 p-3.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                    <span className="font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                      <Wallet className="w-4 h-4" />
                      کیف پول نویسنده
                    </span>
                    <div className="flex flex-wrap gap-3 tabular-nums">
                      <span>قابل برداشت: {formatToman(dossier.wallet.pendingBalance)}</span>
                      <span>کل درآمد: {formatToman(dossier.wallet.totalEarned)}</span>
                      <span>واریزشده: {formatToman(dossier.wallet.totalPaidOut)}</span>
                    </div>
                  </div>
                )}

                {/* User's Books */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-3 space-y-2.5">
                    <p className="text-[12.5px] font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                      <BookOpen className="w-4 h-4 text-indigo-500" />
                      کتاب‌های شخصی ({dossier.personalBooks.length})
                    </p>
                    {dossier.personalBooks.length === 0 ? (
                      <p className="text-[11.5px] text-slate-500">موردی ثبت نشده.</p>
                    ) : (
                      <ul className="space-y-2 max-h-56 overflow-y-auto text-[12px]">
                        {dossier.personalBooks.map((b) => (
                          <li
                            key={b.id}
                            className="flex items-center gap-2.5 rounded-xl bg-white dark:bg-[#131a30] border border-slate-200/70 dark:border-slate-800 p-2"
                          >
                            <BookCoverThumb
                              name={b.name}
                              level={b.level}
                              coverImage={b.coverImage}
                              coverColor={b.coverColor || '#3b5bdb'}
                              compact
                              className="w-10 h-12 rounded-lg"
                            />
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <p className="font-de font-bold text-slate-900 dark:text-white truncate">
                                <bdi dir="auto">{b.name}</bdi>
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-500 tabular-nums">
                                {b.level && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                                    <bdi dir="ltr">{b.level}</bdi>
                                  </span>
                                )}
                                <span>{b.lessonCount} درس</span>
                                <span>{b.wordCount} لغت</span>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-3 space-y-2.5">
                    <p className="text-[12.5px] font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                      <ShieldCheck className="w-4 h-4 text-emerald-500" />
                      کتاب‌های منتشرشده ({dossier.publishedBooks.length})
                    </p>
                    {dossier.publishedBooks.length === 0 ? (
                      <p className="text-[11.5px] text-slate-500">موردی ثبت نشده.</p>
                    ) : (
                      <ul className="space-y-2 max-h-56 overflow-y-auto text-[12px]">
                        {dossier.publishedBooks.map((b) => (
                          <li
                            key={b.id}
                            className="flex items-center gap-2.5 rounded-xl bg-white dark:bg-[#131a30] border border-slate-200/70 dark:border-slate-800 p-2"
                          >
                            <BookCoverThumb
                              name={b.name}
                              level={b.level}
                              coverImage={b.coverImage}
                              coverColor={b.coverColor || '#3b5bdb'}
                              compact
                              className="w-10 h-12 rounded-lg"
                            />
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <p className="font-de font-bold text-slate-900 dark:text-white truncate">
                                <bdi dir="auto">{b.name}</bdi>
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-500 tabular-nums">
                                {b.level && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                                    <bdi dir="ltr">{b.level}</bdi>
                                  </span>
                                )}
                                <span>{b.salesCount} فروش</span>
                                {!b.isPublished && (
                                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                    مخفی
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {onOpenBookForModeration && (
                                <button
                                  type="button"
                                  onClick={() => void handleOpenPublishedBook(b)}
                                  className="w-7 h-7 inline-flex items-center justify-center rounded-lg border border-indigo-500/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer"
                                  title="ورود و مطالعه کتاب"
                                  aria-label="ورود و مطالعه کتاب"
                                >
                                  <BookOpenCheck className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setDeleteBookTarget(b)}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-lg border border-rose-500/25 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                title="حذف از کتابخانه عمومی"
                                aria-label="حذف از کتابخانه عمومی"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Support Notes & Block/Unblock */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="شماره تماس / بله کاربر"
                      className="px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                    />
                    <input
                      type="text"
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                      placeholder="دلیل مسدودسازی (در صورت مسدود کردن)"
                      className="px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="یادداشت داخلی پشتیبانی (فقط برای مدیر قابل مشاهده است)..."
                    className="w-full px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={busyId === dossier.user.uid}
                      onClick={() => void handleToggleBlock(dossier.user, !dossier.user.isBlocked)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-bold cursor-pointer disabled:opacity-50 ${
                        dossier.user.isBlocked
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {dossier.user.isBlocked ? 'رفع مسدودیت کاربر' : 'مسدود کردن کاربر'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === dossier.user.uid}
                      onClick={() => void handleSaveSupportNotes()}
                      className="px-4 py-2 rounded-xl text-[12px] font-bold bg-indigo-600 text-white cursor-pointer disabled:opacity-50"
                    >
                      ذخیره یادداشت پشتیبانی
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Delete Published Book Confirmation Modal */}
      {deleteBookTarget && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
          onClick={() => busyId !== `del-${deleteBookTarget.id}` && setDeleteBookTarget(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <BookCoverThumb
                name={deleteBookTarget.name}
                level={deleteBookTarget.level}
                coverImage={deleteBookTarget.coverImage}
                coverColor={deleteBookTarget.coverColor || '#3b5bdb'}
                compact
                className="w-12 h-14 rounded-xl"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>حذف از کتابخانه عمومی</span>
                </h3>
                <p className="font-de text-[13.5px] font-bold text-slate-800 dark:text-slate-100 truncate">
                  <bdi dir="auto">{deleteBookTarget.name}</bdi>
                </p>
                <p className="text-[12px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  این کتاب <strong>فقط از کتابخانه عمومی</strong> حذف می‌شود و نسخه شخصی نویسنده کاملاً سالم باقی می‌ماند.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={busyId === `del-${deleteBookTarget.id}`}
                onClick={() => setDeleteBookTarget(null)}
                className="px-4 py-2 rounded-xl text-[12.5px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={busyId === `del-${deleteBookTarget.id}`}
                onClick={() => void handleConfirmDeletePublished()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
              >
                {busyId === `del-${deleteBookTarget.id}` ? (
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
