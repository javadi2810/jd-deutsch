'use client';

import React, { useEffect, useState } from 'react';
import { Settings, Percent, MessageCircle, FileText, Loader2, CheckCircle2, Crown } from 'lucide-react';
import { updatePlatformSettings } from '@/lib/cloudCatalog';
import {
  DEFAULT_SUB_PRICE_30D,
  DEFAULT_SUB_PRICE_90D,
  DEFAULT_SUB_PRICE_365D,
} from '@/lib/subscriptionMath';
import type { PlatformSettings } from '@/types';

interface AdminSettingsTabProps {
  settings: PlatformSettings | null;
  onSaved: (next: PlatformSettings) => void;
  onNotify: (msg: string) => void;
}

export const AdminSettingsTab: React.FC<AdminSettingsTabProps> = ({
  settings,
  onSaved,
  onNotify,
}) => {
  const [commissionPercent, setCommissionPercent] = useState(20);
  const [subPrice30d, setSubPrice30d] = useState(DEFAULT_SUB_PRICE_30D);
  const [subPrice90d, setSubPrice90d] = useState(DEFAULT_SUB_PRICE_90D);
  const [subPrice365d, setSubPrice365d] = useState(DEFAULT_SUB_PRICE_365D);
  const [baleHandle, setBaleHandle] = useState('');
  const [paymentCardInfo, setPaymentCardInfo] = useState('');
  const [paymentInstructions, setPaymentInstructions] = useState('');
  const [termsText, setTermsText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setCommissionPercent(settings.commissionPercent);
    setSubPrice30d(settings.subscriptionPrice30d ?? DEFAULT_SUB_PRICE_30D);
    setSubPrice90d(settings.subscriptionPrice90d ?? DEFAULT_SUB_PRICE_90D);
    setSubPrice365d(settings.subscriptionPrice365d ?? DEFAULT_SUB_PRICE_365D);
    setBaleHandle(settings.baleHandle || '');
    setPaymentCardInfo(settings.paymentCardInfo || '');
    setPaymentInstructions(settings.paymentInstructions || '');
    setTermsText(settings.termsText || '');
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await updatePlatformSettings({
        commissionPercent: Math.max(0, Math.min(90, Math.round(Number(commissionPercent) || 0))),
        subscriptionPrice30d: Math.max(0, Math.round(Number(subPrice30d) || 0)),
        subscriptionPrice90d: Math.max(0, Math.round(Number(subPrice90d) || 0)),
        subscriptionPrice365d: Math.max(0, Math.round(Number(subPrice365d) || 0)),
        baleHandle: baleHandle.trim(),
        paymentCardInfo: paymentCardInfo.trim(),
        paymentInstructions: paymentInstructions.trim(),
        termsText: termsText.trim(),
      });
      onSaved(saved);
      onNotify('تنظیمات پلتفرم، کارمزد و شرایط انتشار ذخیره شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ذخیره تنظیمات ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-5"
    >
      <div className="space-y-1">
        <h2 className="text-[16px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-indigo-500" />
          تنظیمات کارمزد، پرداخت در بله و قوانین انتشار
        </h2>
        <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
          این موارد بلافاصله در پنجره خرید اشتراک/کتاب و پنجره انتشار کتاب توسط کاربران نمایش داده می‌شود.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="space-y-1.5 block">
          <span className="text-[12.5px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <Percent className="w-4 h-4 text-indigo-500" />
            درصد کارمزد پلتفرم از فروش کتاب‌های کاربران
          </span>
          <input
            type="number"
            min={0}
            max={90}
            value={commissionPercent}
            onChange={(e) => setCommissionPercent(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          />
          <p className="text-[11px] text-slate-500">
            مثلاً اگر ۲۰ باشد، از کتاب ۱۰۰ هزار تومانی ۲۰ هزار تومان سهم سایت و ۸۰ هزار تومان سهم نویسنده است.
          </p>
        </label>

        <label className="space-y-1.5 block">
          <span className="text-[12.5px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4 text-sky-500" />
            شناسه (آیدی) بله مدیر برای هماهنگی خرید
          </span>
          <input
            type="text"
            dir="ltr"
            value={baleHandle}
            onChange={(e) => setBaleHandle(e.target.value)}
            placeholder="@jddeutsch_admin"
            className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          />
        </label>
      </div>

      {/* Standard Subscription Prices */}
      <div className="rounded-2xl border border-amber-500/25 bg-amber-500/8 p-4 space-y-3">
        <div className="space-y-0.5">
          <p className="text-[13.5px] font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Crown className="w-4 h-4 text-amber-500" />
            تعرفه پیش‌فرض اشتراک‌ها (تومان)
          </p>
          <p className="text-[11.5px] text-slate-600 dark:text-slate-300">
            هر بار برای کاربری اشتراک فعال کنید، اگر مبلغ تخفیف‌خورده یا واقعی وارد نکنید، به‌طور خودکار این مبالغ (یا نسبت روزانه برای تعداد روز دلخواه مثل ۳ روز) به‌عنوان درآمد کل سایت ثبت می‌شود.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1 block">
            <span className="text-[12px] font-bold text-slate-700 dark:text-slate-200">
              اشتراک ۱ ماهه (۳۰ روز)
            </span>
            <input
              type="number"
              min={0}
              step={1000}
              value={subPrice30d}
              onChange={(e) => setSubPrice30d(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl text-[13px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1224] tabular-nums"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[12px] font-bold text-slate-700 dark:text-slate-200">
              اشتراک ۳ ماهه (۹۰ روز)
            </span>
            <input
              type="number"
              min={0}
              step={1000}
              value={subPrice90d}
              onChange={(e) => setSubPrice90d(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl text-[13px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1224] tabular-nums"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[12px] font-bold text-slate-700 dark:text-slate-200">
              اشتراک ۱ ساله (۳۶۵ روز)
            </span>
            <input
              type="number"
              min={0}
              step={1000}
              value={subPrice365d}
              onChange={(e) => setSubPrice365d(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl text-[13px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1224] tabular-nums"
            />
          </label>
        </div>
      </div>

      <label className="space-y-1.5 block">
        <span className="text-[12.5px] font-bold text-slate-700 dark:text-slate-200">
          یادداشت شماره کارت یا ساعت پاسخ‌گویی (اختیاری)
        </span>
        <input
          type="text"
          value={paymentCardInfo}
          onChange={(e) => setPaymentCardInfo(e.target.value)}
          placeholder="مثلاً: شماره کارت پس از ارسال پیام در بله اعلام می‌شود."
          className="w-full px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
        />
      </label>

      <label className="space-y-1.5 block">
        <span className="text-[12.5px] font-bold text-slate-700 dark:text-slate-200">
          متن راهنمای خرید در بله (برای کاربران)
        </span>
        <textarea
          rows={3}
          value={paymentInstructions}
          onChange={(e) => setPaymentInstructions(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] leading-6"
        />
      </label>

      <label className="space-y-1.5 block">
        <span className="text-[12.5px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <FileText className="w-4 h-4 text-emerald-500" />
          متن کامل شرایط و ضوابط انتشار کتاب
        </span>
        <textarea
          rows={7}
          value={termsText}
          onChange={(e) => setTermsText(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] leading-6"
        />
      </label>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          ذخیره تمام تنظیمات
        </button>
      </div>
    </form>
  );
};
