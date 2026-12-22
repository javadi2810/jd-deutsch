'use client';

import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, X, ZoomIn, Loader2 } from 'lucide-react';
import { compressReceiptImageFile } from '@/lib/receiptUpload';

interface ReceiptPickerProps {
  value: string;
  onChange: (val: string) => void;
  label?: string;
}

export const ReceiptPicker: React.FC<ReceiptPickerProps> = ({
  value,
  onChange,
  label = 'تصویر رسید واریزی (اختیاری)',
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      const dataUrl = await compressReceiptImageFile(file);
      onChange(dataUrl);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'خطا در بارگذاری تصویر');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-bold text-slate-700 dark:text-slate-200">{label}</span>
        <div className="flex items-center gap-1.5">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => void handleFile(e)}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
            {value ? 'تعویض تصویر رسید' : 'انتخاب اسکرین‌شات رسید'}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              title="حذف تصویر رسید"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {value && (
        <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-[#0b1020] max-h-36 flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="پیش‌نمایش رسید" className="max-h-36 w-auto object-contain" />
        </div>
      )}

      {err && <p className="text-[11px] text-rose-600 dark:text-rose-400">{err}</p>}
    </div>
  );
};

interface ReceiptPreviewButtonProps {
  src?: string;
  label?: string;
}

export const ReceiptPreviewButton: React.FC<ReceiptPreviewButtonProps> = ({
  src,
  label = 'مشاهده رسید',
}) => {
  const [open, setOpen] = useState(false);
  if (!src) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25 hover:bg-indigo-500/20 cursor-pointer whitespace-nowrap"
      >
        <ZoomIn className="w-3 h-3" />
        {label}
      </button>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative max-w-2xl w-full rounded-2xl bg-white dark:bg-[#131a30] border border-slate-200 dark:border-slate-800 p-3 space-y-2 shadow-2xl max-h-[90dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-[13.5px] font-bold text-slate-900 dark:text-white">
                تصویر رسید تراکنش
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-auto flex-1 flex items-center justify-center bg-slate-100 dark:bg-[#0b1020] rounded-xl p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="تصویر رسید واریز" className="max-w-full max-h-[75dvh] object-contain rounded-lg" />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
