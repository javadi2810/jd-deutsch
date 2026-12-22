'use client';

import React, { useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Receipt,
  Plus,
  Trash2,
  Loader2,
  Users,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { addPlatformExpense, deletePlatformExpense } from '@/lib/cloudCatalog';
import { formatDateFa, formatToman } from '@/lib/receiptUpload';
import { FinanceTrendChart, MiniRevenueBarChart } from '@/components/TrendCharts';
import { ReceiptPicker, ReceiptPreviewButton } from '@/components/ReceiptImageModal';
import type { AdminFinanceSummary, ExpenseCategory } from '@/types';

interface AdminFinanceTabProps {
  finance: AdminFinanceSummary | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const EXPENSE_LABELS: Record<ExpenseCategory, string> = {
  server: 'سرور و هاست',
  domain: 'دامنه',
  ai: 'هوش مصنوعی',
  marketing: 'تبلیغات',
  payout_fee: 'کارمزد بانکی',
  other: 'سایر هزینه‌ها',
};

export const AdminFinanceTab: React.FC<AdminFinanceTabProps> = ({
  finance,
  onRefresh,
  onNotify,
}) => {
  const [category, setCategory] = useState<ExpenseCategory>('server');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [spentAt, setSpentAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [receiptImage, setReceiptImage] = useState('');
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const totals = finance?.totals || {
    grossBookSales: 0,
    commissionRevenue: 0,
    directBookRevenue: 0,
    subscriptionRevenue: 0,
    platformRevenue: 0,
    totalExpenses: 0,
    netProfit: 0,
    authorPayables: 0,
    totalPaidToAuthors: 0,
    totalSalesCount: 0,
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !Number(amount)) return;
    setBusy(true);
    try {
      await addPlatformExpense({
        category,
        title: title.trim(),
        amount: Math.max(0, Math.round(Number(amount) || 0)),
        note: note.trim(),
        receiptImage,
        spentAt,
      });
      setTitle('');
      setAmount('');
      setNote('');
      setReceiptImage('');
      onNotify('هزینه جدید ثبت شد و نمودار سود خالص به‌روز شد.');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deletePlatformExpense(id);
      onNotify('هزینه حذف شد.');
      await onRefresh();
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Financial KPI Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/8 p-3 sm:p-5 space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-1 text-indigo-700 dark:text-indigo-300">
            <span className="text-[11px] sm:text-[12px] font-semibold">کل درآمد خالص سایت</span>
            <TrendingUp className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-[15px] sm:text-[19px] xl:text-[22px] font-extrabold text-slate-900 dark:text-white tabular-nums break-words">
            {formatToman(totals.platformRevenue)}
          </p>
          <p className="text-[10.5px] sm:text-[11px] text-slate-500 tabular-nums break-words">
            اشتراک: {formatToman(totals.subscriptionRevenue)} · کارمزد: {formatToman(totals.commissionRevenue)}
            {(totals.directBookRevenue || 0) > 0
              ? ` · کتاب‌های رسمی: ${formatToman(totals.directBookRevenue || 0)}`
              : ''}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-500/25 bg-rose-500/8 p-3 sm:p-5 space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-1 text-rose-700 dark:text-rose-300">
            <span className="text-[11px] sm:text-[12px] font-semibold">کل هزینه‌های ثبت‌شده</span>
            <TrendingDown className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-[15px] sm:text-[19px] xl:text-[22px] font-extrabold text-rose-700 dark:text-rose-300 tabular-nums break-words">
            {formatToman(totals.totalExpenses)}
          </p>
          <p className="text-[10.5px] sm:text-[11px] text-slate-500 tabular-nums">
            {(finance?.expenses || []).length} ردیف هزینه
          </p>
        </div>

        <div
          className={`rounded-2xl border p-3 sm:p-5 space-y-1 min-w-0 ${
            totals.netProfit >= 0
              ? 'border-emerald-500/30 bg-emerald-500/10'
              : 'border-rose-500/30 bg-rose-500/10'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-emerald-700 dark:text-emerald-300">
            <span className="text-[11px] sm:text-[12px] font-semibold">سود خالص نهایی</span>
            <Sparkles className="w-4 h-4 shrink-0" />
          </div>
          <p
            className={`text-[15px] sm:text-[19px] xl:text-[22px] font-extrabold tabular-nums break-words ${
              totals.netProfit >= 0
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-rose-700 dark:text-rose-300'
            }`}
          >
            {formatToman(totals.netProfit)}
          </p>
          <p className="text-[10.5px] sm:text-[11px] text-slate-500 tabular-nums break-words">
            کل گردش فروش کتاب: {formatToman(totals.grossBookSales)}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/8 p-3 sm:p-5 space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-1 text-amber-700 dark:text-amber-300">
            <span className="text-[11px] sm:text-[12px] font-semibold">بدهی به نویسندگان</span>
            <Wallet className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-[15px] sm:text-[19px] xl:text-[22px] font-extrabold text-amber-700 dark:text-amber-300 tabular-nums break-words">
            {formatToman(totals.authorPayables)}
          </p>
          <p className="text-[10.5px] sm:text-[11px] text-slate-500 tabular-nums break-words">
            تسویه‌شده تا امروز: {formatToman(totals.totalPaidToAuthors)}
          </p>
        </div>
      </section>

      {/* Main Trend Chart */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15.5px] sm:text-[16.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-indigo-500" />
              نمودار روند درآمد، هزینه و سود خالص (۶ ماه اخیر)
            </h2>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              هر فروش اشتراک، کارمزد کتاب یا هزینه جدید بلافاصله در این نمودار نمایش داده می‌شود.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11.5px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
            <ShoppingBag className="w-3.5 h-3.5" />
            {totals.totalSalesCount} فروش ثبت‌شده
          </span>
        </div>
        <FinanceTrendChart data={finance?.monthly || []} height={240} />
      </section>

      {/* Record Expense + Expense History */}
      <section className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <form
          onSubmit={handleAddExpense}
          className="lg:col-span-2 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3"
        >
          <h3 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-rose-500" />
            ثبت هزینه از درآمد سایت
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            >
              {Object.entries(EXPENSE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
            <input
              type="date"
              dir="ltr"
              value={spentAt}
              onChange={(e) => setSpentAt(e.target.value)}
              className="px-2.5 py-2 rounded-xl text-[12px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            />
          </div>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان هزینه (مثلاً تمدید هاست یا API)"
            className="w-full px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          />
          <input
            type="number"
            required
            min={100}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="مبلغ هزینه (تومان)"
            className="w-full px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          />
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="یادداشت (اختیاری)"
            className="w-full px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          />
          <ReceiptPicker
            value={receiptImage}
            onChange={setReceiptImage}
            label="تصویر فاکتور / رسید (اختیاری)"
          />
          <button
            type="submit"
            disabled={busy || !title.trim() || !Number(amount)}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[13px] font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            ثبت هزینه و کسر از سود
          </button>
        </form>

        <div className="lg:col-span-3 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3">
          <h3 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Receipt className="w-4 h-4 text-slate-500" />
            لیست هزینه‌های ثبت‌شده ({finance?.expenses.length || 0})
          </h3>
          {!finance?.expenses.length ? (
            <p className="text-[13px] text-slate-500 py-8 text-center">
              هنوز هزینه‌ای ثبت نشده است.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
              {finance.expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white truncate">{exp.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {EXPENSE_LABELS[exp.category]} · {formatDateFa(exp.spentAt)}
                      {exp.note ? ` · ${exp.note}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <ReceiptPreviewButton src={exp.receiptImage} label="رسید" />
                    <span className="font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                      -{formatToman(exp.amount)}
                    </span>
                    <button
                      type="button"
                      disabled={deletingId === exp.id}
                      onClick={() => void handleDelete(exp.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Per-Author Revenue Trends */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4">
        <h3 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-emerald-500" />
          روند درآمد نویسندگان و فروشندگان کتاب ({finance?.perAuthor.length || 0})
        </h3>
        {!finance?.perAuthor.length ? (
          <p className="text-[13px] text-slate-500 py-6 text-center">
            با ثبت اولین فروش کتاب، نمودار درآمد هر نویسنده در اینجا ساخته می‌شود.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3.5">
            {finance.perAuthor.map((a) => (
              <div
                key={a.authorUid}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1224] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[14px] font-extrabold text-slate-900 dark:text-white truncate">
                      {a.authorName}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {a.salesCount} فروش · کل ناخالص: {formatToman(a.grossTotal)} · کارمزد شما:{' '}
                      {formatToman(a.commissionTotal)}
                    </p>
                  </div>
                  <span className="text-[12px] font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                    {formatToman(a.netEarned)}
                  </span>
                </div>
                <MiniRevenueBarChart data={a.monthly} barColor="#6366f1" height={110} />
                <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-200/70 dark:border-slate-800 tabular-nums">
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                    مانده پرداخت‌نشده: {formatToman(a.pendingSettlement)}
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    تسویه‌شده: {formatToman(a.settledTotal)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
