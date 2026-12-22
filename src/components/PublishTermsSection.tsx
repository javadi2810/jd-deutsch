'use client';

import React, { useEffect, useState } from 'react';
import { FileText, ChevronDown, ChevronUp, Percent, Info } from 'lucide-react';
import { fetchPlatformSettings } from '@/lib/cloudCatalog';
import { formatToman } from '@/lib/receiptUpload';
import type { PlatformSettings } from '@/types';

interface PublishTermsSectionProps {
  isAdmin: boolean;
  isPaid: boolean;
  priceToman: number;
  termsAccepted: boolean;
  onTermsAcceptedChange: (accepted: boolean) => void;
}

export const PublishTermsSection: React.FC<PublishTermsSectionProps> = ({
  isAdmin,
  isPaid,
  priceToman,
  termsAccepted,
  onTermsAcceptedChange,
}) => {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    void fetchPlatformSettings()
      .then(setSettings)
      .catch(() => {});
  }, []);

  const pct = Math.max(0, Math.min(90, Math.round(settings?.commissionPercent ?? 20)));
  const gross = Math.max(0, Math.round(Number(priceToman) || 0));
  const platformShare = Math.round((gross * pct) / 100);
  const authorNet = Math.max(0, gross - platformShare);

  return (
    <div className="space-y-3">
      {/* Live Commission Split Preview for Paid Books */}
      {isPaid && (
        <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/8 p-3 space-y-2 text-[12px]">
          <p className="font-bold text-indigo-800 dark:text-indigo-200 flex items-center gap-1.5">
            <Percent className="w-3.5 h-3.5" />
            محاسبه سهم فروش (کارمزد پلتفرم: {pct.toLocaleString('fa-IR')}٪)
          </p>
          <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
            <div className="rounded-lg bg-white/80 dark:bg-[#0d1224] p-2 border border-slate-200/70 dark:border-slate-800">
              <p className="text-[10.5px] text-slate-500">قیمت فروش</p>
              <p className="font-bold text-slate-900 dark:text-white mt-0.5 text-[11.5px]">
                {formatToman(gross)}
              </p>
            </div>
            <div className="rounded-lg bg-white/80 dark:bg-[#0d1224] p-2 border border-slate-200/70 dark:border-slate-800">
              <p className="text-[10.5px] text-slate-500">سهم سایت</p>
              <p className="font-bold text-rose-600 dark:text-rose-400 mt-0.5 text-[11.5px]">
                {formatToman(platformShare)}
              </p>
            </div>
            <div className="rounded-lg bg-white/80 dark:bg-[#0d1224] p-2 border border-emerald-500/30">
              <p className="text-[10.5px] text-emerald-700 dark:text-emerald-300">درآمد خالص شما</p>
              <p className="font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5 text-[11.5px]">
                {formatToman(authorNet)}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            پس از هر فروش، مبلغ خالص به کیف پول شما اضافه می‌شود و می‌توانید درخواست تسویه ثبت کنید.
          </p>
        </div>
      )}

      {/* Moderation Notice & Terms Acceptance (required for non-admins) */}
      {!isAdmin && (
        <>
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-800 dark:text-amber-200 flex items-start gap-2 leading-relaxed">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              پس از ثبت، کتاب شما ابتدا برای بررسی مدیر ارسال می‌شود و پس از تأیید در کتابخانه عمومی منتشر خواهد شد.
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] overflow-hidden">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-[12px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-indigo-500" />
                مطالعه شرایط و ضوابط انتشار کتاب
              </span>
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {expanded && (
              <div className="px-3 pb-3 pt-1 border-t border-slate-200/80 dark:border-slate-800 max-h-40 overflow-y-auto text-[11.5px] text-slate-600 dark:text-slate-300 whitespace-pre-line leading-6">
                {settings?.termsText || 'در حال بارگذاری شرایط و ضوابط...'}
              </div>
            )}
          </div>

          <label className="flex items-start gap-2 text-[12px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer leading-relaxed">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => onTermsAcceptedChange(e.target.checked)}
              className="mt-0.5 rounded border-slate-300"
            />
            <span>شرایط و ضوابط انتشار و درصد کارمزد فروش را مطالعه کرده‌ام و می‌پذیرم.</span>
          </label>
        </>
      )}
    </div>
  );
};
