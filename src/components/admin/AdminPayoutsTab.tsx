'use client';

import React, { useState } from 'react';
import {
  Wallet,
  Clock,
  Check,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
  Receipt,
} from 'lucide-react';
import { resolveAdminPayout } from '@/lib/cloudCatalog';
import { formatDateTimeFa, formatToman } from '@/lib/receiptUpload';
import { ReceiptPicker, ReceiptPreviewButton } from '@/components/ReceiptImageModal';
import type { AuthorWallet, PayoutRequest, WalletTransaction } from '@/types';

interface AdminPayoutsTabProps {
  wallets: AuthorWallet[];
  requests: PayoutRequest[];
  transactions: WalletTransaction[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AdminPayoutsTab: React.FC<AdminPayoutsTabProps> = ({
  wallets,
  requests,
  transactions,
  onRefresh,
  onNotify,
}) => {
  const [settleTarget, setSettleTarget] = useState<{
    mode: 'request' | 'direct';
    requestId?: string;
    authorUid: string;
    authorName: string;
    amount: number;
    cardNumber?: string;
    shabaNumber?: string;
  } | null>(null);
  const [receiptImage, setReceiptImage] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [busy, setBusy] = useState(false);

  const handleConfirmPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    setBusy(true);
    try {
      await resolveAdminPayout({
        mode: settleTarget.mode,
        requestId: settleTarget.requestId,
        authorUid: settleTarget.authorUid,
        decision: 'paid',
        receiptImage,
        adminNote: adminNote.trim() || 'واریز انجام شد و کیف پول تسویه گردید',
      });
      onNotify(`تسویه حساب «${settleTarget.authorName}» ثبت و کیف پول به‌روزرسانی شد.`);
      setSettleTarget(null);
      setReceiptImage('');
      setAdminNote('');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ثبت تسویه ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const handleRejectRequest = async (r: PayoutRequest) => {
    setBusy(true);
    try {
      await resolveAdminPayout({
        mode: 'request',
        requestId: r.id,
        authorUid: r.authorUid,
        decision: 'rejected',
        adminNote: 'رد شده توسط مدیر',
      });
      onNotify('درخواست برداشت رد شد.');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Pending Withdrawal Requests */}
      <section className="rounded-2xl sm:rounded-3xl border border-amber-500/30 bg-amber-500/8 p-4 sm:p-6 space-y-3">
        <h2 className="text-[15.5px] font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <Clock className="w-5 h-5" />
          درخواست‌های برداشت نویسندگان ({pendingRequests.length})
        </h2>
        {pendingRequests.length === 0 ? (
          <p className="text-[13px] text-slate-600 dark:text-slate-300 py-3">
            فعلاً درخواست برداشت معلقی وجود ندارد.
          </p>
        ) : (
          <div className="divide-y divide-amber-500/20">
            {pendingRequests.map((r) => (
              <div
                key={r.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[12.5px]"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {r.authorName} ·{' '}
                    <span className="text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {formatToman(r.amount)}
                    </span>
                  </p>
                  <p dir="ltr" className="text-[11.5px] text-slate-600 dark:text-slate-300 text-right select-all">
                    {r.cardNumber ? `کارت: ${r.cardNumber}` : ''}
                    {r.shabaNumber ? ` | شبا: ${r.shabaNumber}` : ''}
                    {r.bankOwnerName ? ` (${r.bankOwnerName})` : ''}
                  </p>
                  {r.authorNote && (
                    <p className="text-[11.5px] text-slate-500">توضیح نویسنده: {r.authorNote}</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setSettleTarget({
                        mode: 'request',
                        requestId: r.id,
                        authorUid: r.authorUid,
                        authorName: r.authorName,
                        amount: r.amount,
                        cardNumber: r.cardNumber,
                        shabaNumber: r.shabaNumber,
                      });
                      setReceiptImage('');
                      setAdminNote('');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    واریز و ثبت رسید
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRejectRequest(r)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[12px] font-semibold border border-rose-500/35 text-rose-600 dark:text-rose-400 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    رد
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* All Author Wallets */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3">
        <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Wallet className="w-5 h-5 text-emerald-500" />
          کیف پول همه نویسندگان ({wallets.length})
        </h2>
        {wallets.length === 0 ? (
          <p className="text-[13px] text-slate-500 py-6 text-center">
            هنوز کیف پولی ایجاد نشده است.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {wallets.map((w) => (
              <div
                key={w.uid}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[12.5px]"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {w.displayName}{' '}
                    {w.email && (
                      <span dir="ltr" className="text-[11px] font-normal text-slate-400">
                        ({w.email})
                      </span>
                    )}
                  </p>
                  <p className="text-[11.5px] text-slate-500 tabular-nums">
                    کل درآمد: {formatToman(w.totalEarned)} · واریزشده: {formatToman(w.totalPaidOut)}
                    {w.cardNumber ? ` · کارت: ${w.cardNumber}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    مانده: {formatToman(w.pendingBalance)}
                  </span>
                  {w.pendingBalance > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettleTarget({
                          mode: 'direct',
                          authorUid: w.uid,
                          authorName: w.displayName,
                          amount: w.pendingBalance,
                          cardNumber: w.cardNumber,
                          shabaNumber: w.shabaNumber,
                        });
                        setReceiptImage('');
                        setAdminNote('');
                      }}
                      className="px-3 py-1.5 rounded-xl text-[11.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                    >
                      تسویه و صفر کردن
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Full Transaction Audit Log */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3">
        <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Receipt className="w-5 h-5 text-indigo-500" />
          تاریخچه کامل تراکنش‌ها و اسکرین‌شات رسیدها ({transactions.length})
        </h2>
        {transactions.length === 0 ? (
          <p className="text-[13px] text-slate-500 py-5 text-center">تراکنشی ثبت نشده است.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
            {transactions.map((t) => {
              const isCredit = t.amount >= 0;
              return (
                <div
                  key={t.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isCredit
                          ? 'bg-emerald-500/12 text-emerald-600'
                          : 'bg-indigo-500/12 text-indigo-600'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5" />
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
                    <ReceiptPreviewButton src={t.receiptImage} label="رسید واریزی" />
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

      {/* Settle / Zero-Out Modal with Receipt Screenshot */}
      {settleTarget && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
          onClick={() => setSettleTarget(null)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmPaid}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-5 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-extrabold text-slate-900 dark:text-white">
                تأیید واریز و تسویه کیف پول
              </h3>
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="p-1.5 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3 space-y-1 text-[12.5px]">
              <p className="font-bold text-slate-900 dark:text-white">
                نویسنده: {settleTarget.authorName}
              </p>
              <p className="font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                مبلغ تسویه: {formatToman(settleTarget.amount)}
              </p>
              {settleTarget.cardNumber && (
                <p dir="ltr" className="text-[11.5px] text-slate-600 dark:text-slate-300 text-right select-all">
                  شماره کارت: {settleTarget.cardNumber}
                </p>
              )}
              {settleTarget.shabaNumber && (
                <p dir="ltr" className="text-[11.5px] text-slate-600 dark:text-slate-300 text-right select-all">
                  شبا: {settleTarget.shabaNumber}
                </p>
              )}
            </div>

            <ReceiptPicker
              value={receiptImage}
              onChange={setReceiptImage}
              label="اسکرین‌شات رسید واریز شما"
            />

            <textarea
              rows={2}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="شماره پیگیری یا توضیح واریز..."
              className="w-full px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="px-4 py-2 rounded-xl text-[12.5px] text-slate-500 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-[12.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                ثبت نهایی واریز و صفر کردن
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
