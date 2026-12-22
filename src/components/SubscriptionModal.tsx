'use client';

import React, { useEffect, useState } from 'react';
import { Crown, X, CheckCircle2, Loader2, LogIn, Lock, ShoppingBag, Mail, Clock, MessageCircle } from 'lucide-react';
import {
  fetchPlatformSettings,
  listMySubscriptionRequests,
  submitSubscriptionRequest,
} from '@/lib/cloudCatalog';
import type { PlatformSettings, SubscriptionRequest } from '@/types';

interface SubscriptionModalProps {
  open: boolean;
  reason?: string;
  mode?: 'subscription' | 'paid';
  paidBookName?: string;
  paidBookPrice?: number;
  paidBookAuthor?: string;
  userUid: string | null;
  userEmail?: string | null;
  userDisplayName?: string | null;
  onClose: () => void;
  onRequireSignIn: () => void;
  onNotify: (msg: string) => void;
}

const PLANS = [
  { id: '1m', label: 'اشتراک ۱ ماهه', desc: 'دسترسی کامل به تمام کتاب‌های ویژه و ساخت کتاب جدید' },
  { id: '3m', label: 'اشتراک ۳ ماهه', desc: 'مناسب یک ترم کامل یادگیری آلمانی (A1/A2/B1)' },
  { id: '12m', label: 'اشتراک سالانه', desc: 'دسترسی کامل بدون محدودیت به کل آرشیو' },
];

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  open,
  reason,
  mode = 'subscription',
  paidBookName,
  paidBookPrice = 0,
  paidBookAuthor,
  userUid,
  userEmail,
  userDisplayName,
  onClose,
  onRequireSignIn,
  onNotify,
}) => {
  const [selectedPlan, setSelectedPlan] = useState(PLANS[0].label);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [myRequests, setMyRequests] = useState<SubscriptionRequest[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);

  useEffect(() => {
    if (!open) return;
    void fetchPlatformSettings()
      .then(setPlatformSettings)
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open || !userUid) {
      setMyRequests([]);
      return;
    }
    void listMySubscriptionRequests(userUid).then(setMyRequests);
  }, [open, userUid, sent]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid || !userEmail) {
      onRequireSignIn();
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const planLabel =
        mode === 'paid' && paidBookName
          ? `خرید کتاب: ${paidBookName}`.slice(0, 80)
          : selectedPlan;
      await submitSubscriptionRequest({
        uid: userUid,
        email: userEmail,
        displayName: userDisplayName || userEmail.split('@')[0] || 'کاربر',
        planName: planLabel,
        message:
          message.trim() ||
          (mode === 'paid' && paidBookName
            ? `درخواست هماهنگی برای تهیه کتاب «${paidBookName}» (${paidBookPrice.toLocaleString('fa-IR')} تومان)`
            : reason || ''),
      });
      setSent(true);
      onNotify('درخواست شما برای مدیر سایت ثبت شد.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message.slice(0, 180) : 'ثبت درخواست انجام نشد.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setSent(false);
    setMessage('');
    setErrorMsg(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-xs"
      onClick={resetAndClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              {mode === 'paid' ? <ShoppingBag className="w-5 h-5" /> : <Crown className="w-5 h-5" />}
            </span>
            <div>
              <h2 className="text-[16.5px] font-extrabold text-slate-900 dark:text-white">
                {mode === 'paid' ? 'تهیه کتاب فروشی' : 'نیاز به اشتراک ویژه'}
              </h2>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                {mode === 'paid'
                  ? 'درخواست خرید را ثبت کنید تا مدیر هماهنگی را انجام دهد.'
                  : 'کتاب‌های آزاد رایگان هستند؛ این بخش مخصوص مشترکین است.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {reason && (
          <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/8 px-3 py-2.5 text-[12.5px] text-indigo-800 dark:text-indigo-200 flex items-start gap-2">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{reason}</span>
          </div>
        )}

        {mode === 'paid' && paidBookName && (
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3 space-y-1">
            <p className="font-de text-[14.5px] font-extrabold text-slate-900 dark:text-white">
              {paidBookName}
            </p>
            {paidBookAuthor && (
              <p className="text-[12px] text-slate-600 dark:text-slate-300">
                نویسنده: {paidBookAuthor}
              </p>
            )}
            <p className="text-[14px] font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
              قیمت: {paidBookPrice > 0 ? `${paidBookPrice.toLocaleString('fa-IR')} تومان` : 'توافقی'}
            </p>
          </div>
        )}

        {/* Bale Manual Payment Instructions */}
        {(platformSettings?.baleHandle || platformSettings?.paymentInstructions) && (
          <div className="rounded-xl border border-sky-500/25 bg-sky-500/8 p-3 space-y-1.5 text-[12px]">
            <p className="font-bold text-sky-800 dark:text-sky-200 flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 shrink-0" />
              هماهنگی و پرداخت از طریق پیام‌رسان بله
            </p>
            {platformSettings?.paymentInstructions && (
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                {platformSettings.paymentInstructions}
              </p>
            )}
            {platformSettings?.baleHandle && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-slate-500 dark:text-slate-400">شناسه بله مدیر:</span>
                <span
                  dir="ltr"
                  className="font-mono-num font-bold text-sky-700 dark:text-sky-300 bg-white dark:bg-[#0d1224] px-2.5 py-1 rounded-lg border border-sky-500/25 select-all"
                >
                  {platformSettings.baleHandle}
                </span>
              </div>
            )}
            {platformSettings?.paymentCardInfo && (
              <p className="text-[11.5px] text-slate-600 dark:text-slate-300 pt-1 border-t border-sky-500/15">
                {platformSettings.paymentCardInfo}
              </p>
            )}
          </div>
        )}

        {sent ? (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <p className="text-[14px] font-bold text-slate-900 dark:text-white">
              درخواست شما با موفقیت ثبت شد!
            </p>
            <p className="text-[12.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              مدیر سایت پس از بررسی، اشتراک یا دسترسی شما را از پنل مدیریت فعال می‌کند. (هیچ پرداخت خودکاری انجام نشده است.)
            </p>
            <button
              type="button"
              onClick={resetAndClose}
              className="px-5 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 text-white cursor-pointer"
            >
              متوجه شدم
            </button>
          </div>
        ) : !userUid ? (
          <div className="space-y-3 pt-1">
            <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
              برای ثبت درخواست اشتراک یا دسترسی، ابتدا با حساب گوگل خود وارد شوید.
            </p>
            <button
              type="button"
              onClick={() => {
                resetAndClose();
                onRequireSignIn();
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              ورود با حساب گوگل
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {mode !== 'paid' && (
              <div className="space-y-2">
                {PLANS.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlan(plan.label)}
                    className={`w-full text-right rounded-xl border p-3 transition-colors cursor-pointer ${
                      selectedPlan === plan.label
                        ? 'border-indigo-500 bg-indigo-500/10'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]'
                    }`}
                  >
                    <p className="text-[13.5px] font-bold text-slate-900 dark:text-white">
                      {plan.label}
                    </p>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {plan.desc}
                    </p>
                  </button>
                ))}
              </div>
            )}

            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={600}
              placeholder="پیام یا راه ارتباطی (مثلاً آیدی تلگرام یا شماره تماس برای هماهنگی)..."
              className="w-full px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            />

            {errorMsg && (
              <p className="text-[12px] text-rose-600 dark:text-rose-400 bg-rose-500/10 rounded-xl px-3 py-2">
                {errorMsg}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetAndClose}
                className="px-4 py-2 rounded-xl text-[13px] text-slate-500 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                ارسال پیام و درخواست به ادمین
              </button>
            </div>
          </form>
        )}

        {/* Direct Contact to Admin */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-[11.5px] text-slate-500 dark:text-slate-400">
          <span>یا ارتباط مستقیم با مدیر:</span>
          <a
            href={`mailto:jddeutsch2810@gmail.com?subject=${encodeURIComponent(
              mode === 'paid' && paidBookName ? `درخواست کتاب ${paidBookName}` : 'درخواست اشتراک JD Deutsch'
            )}`}
            dir="ltr"
            className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            <Mail className="w-3.5 h-3.5" />
            jddeutsch2810@gmail.com
          </a>
        </div>

        {/* User's previous requests & admin replies */}
        {myRequests.length > 0 && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2 max-h-40 overflow-y-auto">
            <p className="text-[11.5px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              پیام‌ها و درخواست‌های قبلی شما
            </p>
            {myRequests.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] px-3 py-2 space-y-1 text-[11.5px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                    {r.planName}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold ${
                      r.status === 'approved'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : r.status === 'rejected'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {r.status === 'approved'
                      ? 'تأیید شده'
                      : r.status === 'rejected'
                      ? 'رد شده'
                      : 'در انتظار بررسی'}
                  </span>
                </div>
                {r.adminNote && (
                  <p className="text-indigo-700 dark:text-indigo-300">
                    پاسخ مدیر: {r.adminNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
