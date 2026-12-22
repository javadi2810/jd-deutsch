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
} from 'lucide-react';
import {
  fetchAdminUserDossier,
  resolveSubscriptionRequest,
  setUserSubscription,
  updateAdminUser,
} from '@/lib/cloudCatalog';
import { formatDateFa, formatToman } from '@/lib/receiptUpload';
import type {
  AdminUserDossier,
  AdminUserSummary,
  SubscriptionRequest,
  UserSubscription,
} from '@/types';

interface AdminUsersTabProps {
  adminUid: string;
  allUsers: AdminUserSummary[];
  subscriptions: UserSubscription[];
  requests: SubscriptionRequest[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({
  adminUid,
  allUsers,
  subscriptions,
  requests,
  onRefresh,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'subscribed' | 'blocked'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dossier, setDossier] = useState<AdminUserDossier | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);

  // Support note / block form inside dossier
  const [blockReason, setBlockReason] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [phone, setPhone] = useState('');
  const [grantDays, setGrantDays] = useState(30);

  const subMap = useMemo(() => {
    const m = new Map<string, UserSubscription>();
    for (const s of subscriptions) m.set(s.uid, s);
    return m;
  }, [subscriptions]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allUsers.filter((u) => {
      const sub = subMap.get(u.uid);
      const isSub =
        sub && sub.status === 'active' && (sub.expiresAt === 0 || sub.expiresAt > Date.now());
      if (filterStatus === 'subscribed' && !isSub) return false;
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
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در دریافت پرونده کاربر');
    } finally {
      setDossierLoading(false);
    }
  };

  const handleGrantSub = async (u: AdminUserSummary, days: number) => {
    setBusyId(u.uid);
    try {
      await setUserSubscription({
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        status: 'active',
        planName: `اشتراک ویژه ${days} روزه`,
        expiresAt: Date.now() + days * 24 * 60 * 60 * 1000,
        note: 'اعطای دستی از پنل مدیریت',
        adminUid,
      });
      onNotify(`اشتراک ${days} روزه برای «${u.displayName}» فعال شد.`);
      await onRefresh();
      if (dossier?.user.uid === u.uid) await openDossier(u.uid);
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
      onNotify(nextBlocked ? `حساب «${u.displayName}» مسدود شد.` : `حساب «${u.displayName}» رفع مسدودیت شد.`);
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

  const handleResolveReq = async (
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
        adminUid,
        adminNote:
          decision === 'approved' ? `فعال‌سازی ${days} روزه توسط مدیر` : 'رد شده توسط مدیر',
      });
      onNotify(
        decision === 'approved'
          ? `اشتراک «${req.displayName}» برای ${days} روز فعال شد.`
          : `درخواست «${req.displayName}» رد شد.`
      );
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const pendingReqs = requests.filter((r) => r.status === 'pending');

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Subscription Requests Queue */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3">
        <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Clock className="w-5 h-5 text-amber-500" />
          درخواست‌های اشتراک و خرید ({pendingReqs.length} در انتظار)
        </h2>
        {requests.length === 0 ? (
          <p className="text-[13px] text-slate-500 py-4 text-center">درخواستی ثبت نشده است.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {requests.map((r) => (
              <div key={r.id} className="py-3 space-y-2">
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
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[30, 90, 365].map((d) => (
                      <button
                        key={d}
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => void handleResolveReq(r, 'approved', d)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        تأیید {d === 365 ? '۱ ساله' : `${d} روزه`}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void handleResolveReq(r, 'rejected')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border border-rose-500/30 text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                      رد
                    </button>
                  </div>
                )}
              </div>
            ))}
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
                ['subscribed', 'دارای اشتراک'],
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
            const activeSub =
              sub && sub.status === 'active' && (sub.expiresAt === 0 || sub.expiresAt > Date.now());
            return (
              <div
                key={u.uid}
                className="py-3 flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-[13.5px] font-bold text-slate-900 dark:text-white truncate">
                      {u.displayName}
                    </p>
                    {u.role === 'admin' && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                        مدیر
                      </span>
                    )}
                    {activeSub && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                        دارای اشتراک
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
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void openDossier(u.uid)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                  >
                    <UserCog className="w-3.5 h-3.5" />
                    مشاهده پرونده و کتاب‌ها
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

                {/* Subscription Control */}
                <div className="rounded-2xl border border-amber-500/25 bg-amber-500/8 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-amber-500" />
                      وضعیت اشتراک:{' '}
                      {dossier.subscription &&
                      dossier.subscription.status === 'active' &&
                      (dossier.subscription.expiresAt === 0 ||
                        dossier.subscription.expiresAt > Date.now())
                        ? `فعال تا ${formatDateFa(dossier.subscription.expiresAt)}`
                        : 'بدون اشتراک فعال'}
                    </p>
                    <select
                      value={grantDays}
                      onChange={(e) => setGrantDays(Number(e.target.value))}
                      className="px-2.5 py-1 rounded-lg text-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1224]"
                    >
                      <option value={30}>۳۰ روز</option>
                      <option value={90}>۹۰ روز</option>
                      <option value={180}>۱۸۰ روز</option>
                      <option value={365}>۱ سال</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === dossier.user.uid}
                      onClick={() => void handleGrantSub(dossier.user, grantDays)}
                      className="px-3.5 py-1.5 rounded-xl text-[12px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                    >
                      فعال‌سازی / تمدید {grantDays} روزه
                    </button>
                    {dossier.subscription?.status === 'active' && (
                      <button
                        type="button"
                        disabled={busyId === dossier.user.uid}
                        onClick={() => void handleRevokeSub(dossier.user)}
                        className="px-3 py-1.5 rounded-xl text-[12px] font-semibold border border-rose-500/35 text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-50"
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
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-3 space-y-2">
                    <p className="text-[12.5px] font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                      <BookOpen className="w-4 h-4 text-indigo-500" />
                      کتاب‌های شخصی ({dossier.personalBooks.length})
                    </p>
                    {dossier.personalBooks.length === 0 ? (
                      <p className="text-[11.5px] text-slate-500">موردی ثبت نشده.</p>
                    ) : (
                      <ul className="space-y-1.5 max-h-36 overflow-y-auto text-[12px]">
                        {dossier.personalBooks.map((b) => (
                          <li key={b.id} className="flex items-center justify-between gap-2">
                            <span className="font-de font-semibold truncate">{b.name}</span>
                            <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                              {b.lessonCount} درس · {b.wordCount} لغت
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-3 space-y-2">
                    <p className="text-[12.5px] font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                      <ShieldCheck className="w-4 h-4 text-emerald-500" />
                      کتاب‌های منتشرشده ({dossier.publishedBooks.length})
                    </p>
                    {dossier.publishedBooks.length === 0 ? (
                      <p className="text-[11.5px] text-slate-500">موردی ثبت نشده.</p>
                    ) : (
                      <ul className="space-y-1.5 max-h-36 overflow-y-auto text-[12px]">
                        {dossier.publishedBooks.map((b) => (
                          <li key={b.id} className="flex items-center justify-between gap-2">
                            <span className="font-de font-semibold truncate">{b.name}</span>
                            <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                              {b.salesCount} فروش
                            </span>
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
    </div>
  );
};
