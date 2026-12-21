'use client';

import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, Link2, Loader2 } from 'lucide-react';

interface CoverImagePickerProps {
  value: string;
  onChange: (nextUrl: string) => void;
  fallbackColor?: string;
  label?: string;
  aspect?: 'book' | 'media';
  placeholder?: string;
}

async function compressImageToDataUrl(file: File, maxWidth = 480, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن فایل تصویر ناموفق بود.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('فرمت تصویر پشتیبانی نمی‌شود.'));
      img.onload = () => {
        const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('پردازش تصویر امکان‌پذیر نشد.'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 240_000) {
          resolve(canvas.toDataURL('image/jpeg', 0.6));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const CoverImagePicker: React.FC<CoverImagePickerProps> = ({
  value,
  onChange,
  fallbackColor = '#3b5bdb',
  label = 'عکس جلد کتاب',
  aspect = 'book',
  placeholder = 'آدرس اینترنتی تصویر (اختیاری)...',
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErr('لطفاً یک فایل تصویر معتبر انتخاب کنید.');
      return;
    }
    setErr(null);
    setUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, aspect === 'media' ? 640 : 480);
      onChange(dataUrl);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'خطا در آماده‌سازی تصویر.');
    } finally {
      setUploading(false);
    }
  };

  const previewClass =
    aspect === 'media' ? 'w-20 h-14 rounded-xl' : 'w-14 h-[74px] rounded-xl';
  const isDataUrl = value.startsWith('data:image/');

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
          {label}
        </span>
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setErr(null);
            }}
            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            حذف عکس
          </button>
        )}
      </div>

      <div className="flex items-center gap-3">
        <div
          className={`${previewClass} shrink-0 overflow-hidden border border-slate-200 dark:border-slate-700 flex items-center justify-center relative`}
          style={{
            background: value
              ? undefined
              : `linear-gradient(135deg, ${fallbackColor} 0%, #0f172a 100%)`,
          }}
        >
          {value ? (
            <img
              src={value}
              alt={label}
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          ) : (
            <ImagePlus className="w-4 h-4 text-white/75" />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="relative">
            <Link2 className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              dir="ltr"
              value={isDataUrl ? '' : value}
              onChange={(e) => {
                setErr(null);
                onChange(e.target.value.trim());
              }}
              placeholder={isDataUrl ? 'تصویر از دستگاه انتخاب شده است' : placeholder}
              className="w-full h-9 pr-8 pl-3 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/35 text-left"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131926] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ImagePlus className="w-3.5 h-3.5" />
              )}
              {isDataUrl ? 'تغییر عکس از دستگاه' : 'انتخاب عکس از دستگاه'}
            </button>
          </div>
        </div>
      </div>

      {err && <p className="text-[11.5px] text-rose-600 dark:text-rose-400">{err}</p>}
    </div>
  );
};
