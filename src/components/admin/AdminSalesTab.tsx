'use client';

import React, { useMemo, useState } from 'react';
import {
  ShoppingBag,
  Plus,
  Loader2,
  CheckCircle2,
  Calendar,
  Filter,
} from 'lucide-react';
import { recordAdminSale, updateAdminSale, type CatalogBookMeta } from '@/lib/cloudCatalog';
import {
  formatDateTimeFa,
  formatToman,
  monthKeyFromTimestamp,
  monthLabelFromKeyFa,
} from '@/lib/receiptUpload';
import { ReceiptPicker, ReceiptPreviewButton } from '@/components/ReceiptImageModal';
import type { AdminUserSummary, BookSaleRecord, PlatformSettings } from '@/types';

interface AdminSalesTabProps {
  sales: BookSaleRecord[];
  cloudBooks: CatalogBookMeta[];
  allUsers: AdminUserSummary[];
  settings: PlatformSettings | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AdminSalesTab: React.FC<AdminSalesTabProps> = ({
  sales,
  cloudBooks,
  allUsers,
  settings,
  onRefresh,
  onNotify,
}) => {
  const [saleKind, setSaleKind] = useState<'book' | 'subscription'>('book');
  const [bookId, setBookId] = useState('');
  const [buyerUid, setBuyerUid] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [grossAmount, setGrossAmount] = useState('');
  const [commissionPercent, setCommissionPercent] = useState('');
  const [soldAt, setSoldAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [receiptImage, setReceiptImage] = useState('');
  const [busy, setBusy] = useState(false);

  // Filters & sorting
  const [filterMonth, setFilterMonth] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'settled'>('all');
  const [filterAuthor, setFilterAuthor] = useState('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const selectedBook = cloudBooks.find((b) => b.id === bookId) || null;
  const effectivePct =
    saleKind === 'subscription'
      ? 100
      : commissionPercent !== ''
      ? Math.max(0, Math.min(90, Math.round(Number(commissionPercent) || 0)))
      : Math.max(
          0,
          Math.min(
            90,
            Math.round(selectedBook?.commissionPercent ?? settings?.commissionPercent ?? 20)
          )
        );
  const previewGross = Math.max(0, Math.round(Number(grossAmount) || 0));
  const previewCommission = Math.round((previewGross * effectivePct) / 100);
  const previewAuthorNet = Math.max(0, previewGross - previewCommission);

  const monthOptions = useMemo(() => {
    const s = new Set<string>();
    for (const row of sales) s.add(monthKeyFromTimestamp(row.soldAt));
    return Array.from(s).sort().reverse();
  }, [sales]);

  const authorOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of sales) {
      if (row.saleKind === 'book' && row.authorUid) {
        map.set(row.authorUid, row.authorName || 'نویسنده');
      }
    }
    return Array.from(map.entries());
  }, [sales]);

  const pendingAuthorPriority = useMemo(() => {
    const map = new Map<
      string,
      { authorUid: string; authorName: string; totalOwed: number; count: number; earliestSoldAt: number }
    >();
    for (const row of sales) {
      if (row.saleKind !== 'book' || row.settlementStatus !== 'pending' || !row.authorUid) continue;
      if (filterMonth !== 'all' && monthKeyFromTimestamp(row.soldAt) !== filterMonth) continue;
      const prev = map.get(row.authorUid);
      if (prev) {
        prev.totalOwed += row.authorNetAmount;
        prev.count += 1;
        prev.earliestSoldAt = Math.min(prev.earliestSoldAt, row.soldAt);
      } else {
        map.set(row.authorUid, {
          authorUid: row.authorUid,
          authorName: row.authorName || 'نویسنده',
          totalOwed: row.authorNetAmount,
          count: 1,
          earliestSoldAt: row.soldAt,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.earliestSoldAt - b.earliestSoldAt);
  }, [sales, filterMonth]);

  const groupedSales = useMemo(() => {
    const list = sales.filter((s) => {
      if (filterMonth !== 'all' && monthKeyFromTimestamp(s.soldAt) !== filterMonth) return false;
      if (filterStatus !== 'all' && s.settlementStatus !== filterStatus) return false;
      if (filterAuthor !== 'all' && s.authorUid !== filterAuthor) return false;
      return true;
    });
    list.sort((a, b) => (sortOrder === 'asc' ? a.soldAt - b.soldAt : b.soldAt - a.soldAt));

    const groups = new Map<string, BookSaleRecord[]>();
    for (const s of list) {
      const k = monthKeyFromTimestamp(s.soldAt);
      const arr = groups.get(k) || [];
      arr.push(s);
      groups.set(k, arr);
    }
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [sales, filterMonth, filterStatus, filterAuthor, sortOrder]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saleKind === 'book' && !bookId) {
      onNotify('لطفاً کتاب فروخته‌شده را انتخاب کنید.');
      return;
    }
    if (!previewGross) {
      onNotify('مبلغ فروش را وارد کنید.');
      return;
    }
    setBusy(true);
    try {
      const buyerObj = allUsers.find((u) => u.uid === buyerUid);
      const res = await recordAdminSale({
        saleKind,
        bookId: saleKind === 'book' ? bookId : undefined,
        bookName: saleKind === 'subscription' ? 'فروش اشتراک ویژه' : selectedBook?.name,
        buyerUid: buyerUid || undefined,
        buyerEmail: buyerObj?.email || undefined,
        buyerName: buyerName.trim() || buyerObj?.displayName || 'خریدار (بله)',
        grossAmount: previewGross,
        commissionPercent: saleKind === 'book' ? effectivePct : undefined,
        receiptImage,
        note: note.trim(),
        soldAt,
      });
      setGrossAmount('');
      setNote('');
      setReceiptImage('');
      setBuyerName('');
      onNotify(
        saleKind === 'subscription'
          ? 'فروش اشتراک ثبت شد و به درآمد سایت اضافه گردید.'
          : `فروش ثبت شد. سهم سایت: ${formatToman(res.commissionAmount)} | سهم نویسنده: ${formatToman(res.authorNetAmount)}`
      );
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ثبت فروش انجام نشد.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSettle = async (s: BookSaleRecord) => {
    await updateAdminSale({
      id: s.id,
      settlementStatus: s.settlementStatus === 'settled' ? 'pending' : 'settled',
    });
    onNotify('وضعیت تسویه فروش به‌روزرسانی شد.');
    await onRefresh();
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Manual Bale Sale Entry */}
      <form
        onSubmit={handleRecord}
        className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3.5"
      >
        <div className="space-y-1">
          <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="w-5 h-5 text-emerald-500" />
            ثبت فروش دستی (پرداخت کارت‌به‌کارت از پیام‌رسان بله)
          </h2>
          <p className="text-[12px] text-slate-500 dark:text-slate-400">
            پس از دریافت واریزی در بله، فروش را اینجا ثبت کنید تا کارمزد سایت و موجودی کیف پول نویسنده خودکار محاسبه شود.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            value={saleKind}
            onChange={(e) => setSaleKind(e.target.value as 'book' | 'subscription')}
            className="px-3 py-2 rounded-xl text-[13px] font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          >
            <option value="book">فروش کتاب</option>
            <option value="subscription">فروش اشتراک ویژه</option>
          </select>

          {saleKind === 'book' && (
            <select
              value={bookId}
              onChange={(e) => {
                const nextId = e.target.value;
                setBookId(nextId);
                const found = cloudBooks.find((b) => b.id === nextId);
                if (found && found.priceToman > 0) setGrossAmount(String(found.priceToman));
              }}
              className="sm:col-span-2 px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            >
              <option value="">انتخاب کتاب...</option>
              {cloudBooks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} — {b.authorName || 'نویسنده'} (
                  {b.priceToman > 0 ? formatToman(b.priceToman) : 'بدون قیمت'})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <input
            type="number"
            min={1000}
            required
            value={grossAmount}
            onChange={(e) => setGrossAmount(e.target.value)}
            placeholder="مبلغ واریزی (تومان)"
            className="px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          />
          {saleKind === 'book' && (
            <input
              type="number"
              min={0}
              max={90}
              value={commissionPercent}
              onChange={(e) => setCommissionPercent(e.target.value)}
              placeholder={`درصد کارمزد (پیش‌فرض ${effectivePct}٪)`}
              className="px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            />
          )}
          <select
            value={buyerUid}
            onChange={(e) => {
              setBuyerUid(e.target.value);
              const u = allUsers.find((x) => x.uid === e.target.value);
              if (u && !buyerName) setBuyerName(u.displayName);
            }}
            className="px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          >
            <option value="">انتخاب خریدار (اختیاری)</option>
            {allUsers.map((u) => (
              <option key={u.uid} value={u.uid}>
                {u.displayName} ({u.email})
              </option>
            ))}
          </select>
          <input
            type="text"
            value={buyerName}
            onChange={(e) => setBuyerName(e.target.value)}
            placeholder="نام خریدار در بله"
            className="px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="date"
            dir="ltr"
            value={soldAt}
            onChange={(e) => setSoldAt(e.target.value)}
            className="px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="یادداشت (مثلاً ۴ رقم آخر کارت یا شماره پیگیری)"
            className="sm:col-span-2 px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
          />
        </div>

        {previewGross > 0 && saleKind === 'book' && (
          <div className="grid grid-cols-3 gap-2 text-center text-[12px] tabular-nums bg-indigo-500/8 border border-indigo-500/20 rounded-xl p-2.5">
            <div>
              <p className="text-[10.5px] text-slate-500">مبلغ کل</p>
              <p className="font-bold text-slate-900 dark:text-white">{formatToman(previewGross)}</p>
            </div>
            <div>
              <p className="text-[10.5px] text-indigo-600 dark:text-indigo-300">
                سهم شما ({effectivePct}٪)
              </p>
              <p className="font-extrabold text-indigo-700 dark:text-indigo-300">
                {formatToman(previewCommission)}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] text-emerald-700 dark:text-emerald-300">
                واریز به کیف پول نویسنده
              </p>
              <p className="font-extrabold text-emerald-700 dark:text-emerald-300">
                {formatToman(previewAuthorNet)}
              </p>
            </div>
          </div>
        )}

        <ReceiptPicker
          value={receiptImage}
          onChange={setReceiptImage}
          label="اسکرین‌شات رسید واریزی خریدار (اختیاری)"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy || !previewGross}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-[13px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            ثبت فروش و اعمال خودکار در حساب‌ها
          </button>
        </div>
      </form>

      {/* End-of-Month Chronological Sales Queue */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-indigo-500" />
            لیست فروش‌ها و اولویت زمانی تسویه ماهانه ({sales.length})
          </h2>

          <div className="flex items-center gap-1.5 flex-wrap">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="px-2 py-1 rounded-lg text-[11.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            >
              <option value="all">همه ماه‌ها</option>
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  {monthLabelFromKeyFa(m)}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'all' | 'pending' | 'settled')}
              className="px-2 py-1 rounded-lg text-[11.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="pending">تسویه‌نشده</option>
              <option value="settled">تسویه‌شده</option>
            </select>
            {authorOptions.length > 0 && (
              <select
                value={filterAuthor}
                onChange={(e) => setFilterAuthor(e.target.value)}
                className="px-2 py-1 rounded-lg text-[11.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
              >
                <option value="all">همه نویسندگان</option>
                {authorOptions.map(([uid, name]) => (
                  <option key={uid} value={uid}>
                    {name}
                  </option>
                ))}
              </select>
            )}
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc')}
              className="px-2 py-1 rounded-lg text-[11.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            >
              <option value="asc">اولویت زمانی: قدیمی‌تر اول</option>
              <option value="desc">جدیدتر اول</option>
            </select>
          </div>
        </div>

        {/* Author Settlement Priority Queue (Oldest Unpaid Sale First) */}
        {pendingAuthorPriority.length > 0 && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/8 p-3.5 space-y-2.5">
            <p className="text-[12.5px] font-extrabold text-amber-900 dark:text-amber-200">
              صف اولویت پرداخت آخر ماه (مرتب‌شده از قدیمی‌ترین فروش تسویه‌نشده)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-2">
              {pendingAuthorPriority.map((item, idx) => {
                const selected = filterAuthor === item.authorUid;
                return (
                  <button
                    key={item.authorUid}
                    type="button"
                    onClick={() => setFilterAuthor(selected ? 'all' : item.authorUid)}
                    className={`text-right rounded-xl border p-2.5 transition-colors cursor-pointer ${
                      selected
                        ? 'border-indigo-500 bg-indigo-500/10'
                        : 'border-amber-500/25 bg-white/80 dark:bg-[#0d1224] hover:border-amber-500/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-bold text-slate-900 dark:text-white truncate">
                        {idx + 1}. {item.authorName}
                      </span>
                      <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                        {formatToman(item.totalOwed)}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-slate-500 mt-0.5 tabular-nums">
                      {item.count} فروش معلق · اولین فروش: {formatDateTimeFa(item.earliestSoldAt)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {groupedSales.length === 0 ? (
          <p className="text-[13px] text-slate-500 py-8 text-center">
            هنوز فروشی ثبت نشده است.
          </p>
        ) : (
          <div className="space-y-4">
            {groupedSales.map(([mKey, items]) => {
              const monthGross = items.reduce((a, x) => a + x.grossAmount, 0);
              const monthCommission = items.reduce((a, x) => a + x.commissionAmount, 0);
              const monthPayable = items
                .filter((x) => x.settlementStatus === 'pending')
                .reduce((a, x) => a + x.authorNetAmount, 0);
              return (
                <div
                  key={mKey}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                >
                  <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-[#0d1224] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                      {monthLabelFromKeyFa(mKey)} ({items.length} فروش)
                    </span>
                    <div className="flex flex-wrap gap-3 tabular-nums text-[11.5px]">
                      <span>گردش: {formatToman(monthGross)}</span>
                      <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                        سهم سایت: {formatToman(monthCommission)}
                      </span>
                      <span className="text-amber-600 dark:text-amber-400 font-bold">
                        باقی‌مانده تسویه: {formatToman(monthPayable)}
                      </span>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 px-3.5">
                    {items.map((s) => (
                      <div
                        key={s.id}
                        className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px]"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white truncate">
                            {s.saleKind === 'subscription' ? 'اشتراک ویژه' : s.bookName}
                            <span className="mr-2 font-normal text-slate-500">
                              · نویسنده: {s.authorName}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            خریدار: {s.buyerName} · {formatDateTimeFa(s.soldAt)} · کل:{' '}
                            {formatToman(s.grossAmount)} · کارمزد ({s.commissionPercent}٪):{' '}
                            {formatToman(s.commissionAmount)}
                            {s.note ? ` · ${s.note}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          <ReceiptPreviewButton src={s.receiptImage} label="رسید" />
                          {s.saleKind === 'book' && (
                            <span className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                              سهم نویسنده: {formatToman(s.authorNetAmount)}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleToggleSettle(s)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                              s.settlementStatus === 'settled'
                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {s.settlementStatus === 'settled' ? 'تسویه‌شده' : 'علامت تسویه'}
                          </button>
                        </div>
                      </div>
                    ))}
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
