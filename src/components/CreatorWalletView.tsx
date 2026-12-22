'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Wallet,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  RefreshCw,
  Loader2,
  CheckCircle2,
  Clock,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import {
  fetchMyWallet,
  requestWalletPayout,
  saveMyBankInfo,
} from '@/lib/cloudCatalog';
import { formatDateFa, formatDateTimeFa, formatToman } from '@/lib/receiptUpload';
import { MiniRevenueBarChart } from './TrendCharts';
import { ReceiptPreviewButton } from './ReceiptImageModal';
import type { AuthorWallet, PayoutRequest, WalletTransaction } from '@/types';

interface CreatorWalletViewProps {
  userUid: string | null;
  onRequireSignIn: () => void;
  onNotify: (msg: string) => void;
}

export const CreatorWalletView: React.FC<CreatorWalletViewProps> = ({
  userUid,
  onRequireSignIn,
  onNotify,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [wallet, setWallet] = useState<AuthorWallet | null>(null);
  const [sales, setSales] = useState<
    Array<{
      id: string;
      bookName: string;
      buyerName: string;
      grossAmount: number;
      commissionPercent: number;
      commissionAmount: number;
      authorNetAmount: number;
      settlementStatus: 'pending' | 'settled';
      receiptImage?: string;
      soldAt: number;
    }>
  >([]);
  const [requests, setRequests] = useState<PayoutRequest[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [monthlyTrend, setMonthlyTrend] = useState<
    Array<{ monthKey: string; label: string; netEarned: number; salesCount: number }>
  >([]);

  // Bank form
  const [cardNumber, setCardNumber] = useState('');
  const [shabaNumber, setShabaNumber] = useState('');
  const [bankOwnerName, setBankOwnerName] = useState('');
  const [savingBank, setSavingBank] = useState(false);

  // Payout form
  const [payoutAmount, setPayoutAmount] = useState('');
  const [authorNote, setAuthorNote] = useState('');
  const [requesting, setRequesting] = useState(false);

  const loadWallet = useCallback(async () => {
    if (!userUid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchMyWallet();
      setIsActive(Boolean(data.isActive));
      setWallet(data.wallet);
      setSales(data.sales);
      setRequests(data.requests);
      setTransactions(data.transactions);
      setMonthlyTrend(data.monthlyTrend);
      setCardNumber(data.wallet.cardNumber || '');
      setShabaNumber(data.wallet.shabaNumber || '');
      setBankOwnerName(data.wallet.bankOwnerName || '');
      setPayoutAmount(data.wallet.pendingBalance > 0 ? String(data.wallet.pendingBalance) : '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در بارگذاری کیف پول');
    } finally {
      setLoading(false);
    }
  }, [userUid]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  if (!userUid) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-8 text-center space-y-4">
        <Wallet className="w-11 h-11 text-indigo-500 mx-auto" />
        <h1 className="text-[20px] font-extrabold text-slate-900 dark:text-white">
          کیف پول و فروش کتاب‌ها
        </h1>
        <p className="text-[13px] text-slate-500 dark:text-slate-400">
          برای مشاهده موجودی فروش کتاب‌های خود، روند درآمد و ثبت درخواست برداشت ابتدا وارد حساب کاربری شوید.
        </p>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="px-5 py-2.5 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
        >
          ورود به حساب
        </button>
      </div>
    );
  }

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBank(true);
    try {
      await saveMyBankInfo({ cardNumber, shabaNumber, bankOwnerName });
      onNotify('اطلاعات بانکی با موفقیت ذخیره شد.');
      await loadWallet();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ذخیره اطلاعات بانکی');
    } finally {
      setSavingBank(false);
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet || wallet.pendingBalance <= 0) return;
    setRequesting(true);
    setErrorMsg(null);
    try {
      await requestWalletPayout({
        amount: Number(payoutAmount) || wallet.pendingBalance,
        cardNumber,
        shabaNumber,
        bankOwnerName,
        authorNote,
      });
      setAuthorNote('');
      onNotify('درخواست برداشت شما برای مدیر سایت ثبت شد.');
      await loadWallet();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ثبت درخواست برداشت ناموفق بود.');
    } finally {
      setRequesting(false);
    }
  };

  const balance = wallet?.pendingBalance || 0;

  if (!loading && !isActive && !errorMsg) {
    return (
      <div className="max-w-xl mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-8 sm:p-10 text-center space-y-4">
        <Wallet className="w-12 h-12 text-emerald-500 mx-auto" />
        <h1 className="text-[20px] font-extrabold text-slate-900 dark:text-white">
          کیف پول شما هنوز فعال نشده است
        </h1>
        <p className="text-[13.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
          برای اینکه بخش مالی با پنل پیشرفت درسی شما قاطی نشود، کیف پول و گزارش فروش زمانی به‌صورت خودکار فعال می‌شود که اولین کتاب فروشی خود را منتشر کنید یا اولین فروش کتابتان ثبت شود.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-[19px] sm:text-[22px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Wallet className="w-6 h-6 text-emerald-500" />
            کیف پول و فروش کتاب‌ها
          </h1>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
            مدیریت درآمد خالص فروش کتاب‌ها، ثبت درخواست برداشت و مشاهده رسیدهای واریز مدیر.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadWallet()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          بروزرسانی
        </button>
      </section>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-700 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 sm:p-5">
          <p className="text-[12px] font-semibold text-emerald-800 dark:text-emerald-200">
            موجودی قابل برداشت
          </p>
          <p className="text-[22px] sm:text-[26px] font-extrabold text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums">
            {formatToman(balance)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-5">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">کل درآمد خالص کسب‌شده</p>
          <p className="text-[22px] sm:text-[26px] font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
            {formatToman(wallet?.totalEarned || 0)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-5">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">مجموع تسویه‌شده</p>
          <p className="text-[22px] sm:text-[26px] font-extrabold text-indigo-600 dark:text-indigo-400 mt-1 tabular-nums">
            {formatToman(wallet?.totalPaidOut || 0)}
          </p>
        </div>
      </section>

      {/* Revenue Trend + Request Payout */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4">
          <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-500" />
            روند درآمد ماهانه شما
          </h2>
          <MiniRevenueBarChart data={monthlyTrend} barColor="#10b981" height={160} />
        </div>

        <form
          onSubmit={handleRequestPayout}
          className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3"
        >
          <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-indigo-500" />
            اطلاعات بانکی و درخواست نقد کردن
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              dir="ltr"
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value)}
              placeholder="شماره کارت ۱۶ رقمی"
              className="px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            />
            <input
              type="text"
              value={bankOwnerName}
              onChange={(e) => setBankOwnerName(e.target.value)}
              placeholder="نام صاحب حساب"
              className="px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            />
          </div>
          <input
            type="text"
            dir="ltr"
            value={shabaNumber}
            onChange={(e) => setShabaNumber(e.target.value)}
            placeholder="شماره شبا (اختیاری - مثل IR...)"
            className="w-full px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="number"
              min={1000}
              max={Math.max(1000, balance)}
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(e.target.value)}
              placeholder="مبلغ برداشت (تومان)"
              disabled={balance <= 0}
              className="px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] disabled:opacity-50"
            />
            <input
              type="text"
              value={authorNote}
              onChange={(e) => setAuthorNote(e.target.value)}
              placeholder="توضیح (اختیاری)"
              className="px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            />
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={savingBank}
              onClick={(e) => void handleSaveBank(e)}
              className="px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
            >
              {savingBank ? 'در حال ذخیره...' : 'ذخیره اطلاعات حساب'}
            </button>
            <button
              type="submit"
              disabled={requesting || balance <= 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
            >
              {requesting && <Loader2 className="w-4 h-4 animate-spin" />}
              ثبت درخواست برداشت
            </button>
          </div>
        </form>
      </section>

      {/* Payout Requests */}
      {requests.length > 0 && (
        <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3">
          <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-500" />
            درخواست‌های برداشت شما ({requests.length})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {requests.map((r) => (
              <div
                key={r.id}
                className="py-3 flex flex-wrap items-center justify-between gap-2.5 text-[12.5px]"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatToman(r.amount)} ·{' '}
                    <span className="font-normal text-slate-500">{formatDateFa(r.requestedAt)}</span>
                  </p>
                  {r.adminNote && (
                    <p className="text-[11.5px] text-indigo-600 dark:text-indigo-300">
                      توضیح مدیر: {r.adminNote}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <ReceiptPreviewButton src={r.receiptImage} label="رسید واریز" />
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                      r.status === 'paid'
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                        : r.status === 'rejected'
                        ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25'
                        : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
                    }`}
                  >
                    {r.status === 'paid'
                      ? 'واریز شد'
                      : r.status === 'rejected'
                      ? 'رد شده'
                      : 'در انتظار واریز'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Book Sales Ledger */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3">
        <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-500" />
          تاریخچه فروش کتاب‌های شما ({sales.length})
        </h2>
        {sales.length === 0 ? (
          <p className="text-[13px] text-slate-500 py-6 text-center">
            هنوز فروشی برای کتاب‌های شما ثبت نشده است.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {sales.map((s) => (
              <div
                key={s.id}
                className="py-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
              >
                <div className="min-w-0">
                  <p className="font-de font-bold text-slate-900 dark:text-white truncate">
                    {s.bookName}
                  </p>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                    خریدار: {s.buyerName} · {formatDateTimeFa(s.soldAt)} · قیمت:{' '}
                    {formatToman(s.grossAmount)} (کارمزد {s.commissionPercent}٪)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <ReceiptPreviewButton src={s.receiptImage} label="رسید" />
                  <span className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    +{formatToman(s.authorNetAmount)}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold ${
                      s.settlementStatus === 'settled'
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {s.settlementStatus === 'settled' ? 'تسویه‌شده' : 'در انتظار'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Transactions Log */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3">
        <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          گردش حساب و رسید تراکنش‌ها ({transactions.length})
        </h2>
        {transactions.length === 0 ? (
          <p className="text-[13px] text-slate-500 py-4 text-center">تراکنشی ثبت نشده است.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {transactions.map((t) => {
              const isCredit = t.amount >= 0;
              return (
                <div
                  key={t.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isCredit
                          ? 'bg-emerald-500/12 text-emerald-600'
                          : 'bg-indigo-500/12 text-indigo-600'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 dark:text-slate-100 break-words">
                        {t.description}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {formatDateTimeFa(t.createdAt)} · مانده پس از تراکنش:{' '}
                        {formatToman(t.balanceAfter)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <ReceiptPreviewButton src={t.receiptImage} label="رسید واریز" />
                    <span
                      className={`font-extrabold tabular-nums ${
                        isCredit
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-indigo-600 dark:text-indigo-400'
                      }`}
                    >
                      {isCredit ? '+' : ''}
                      {formatToman(t.amount)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
