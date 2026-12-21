'use client';

import React, { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center justify-center gap-1.5 h-9 min-w-9 px-2.5 sm:px-3 rounded-xl text-[12.5px] font-semibold border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        title="نصب اپلیکیشن روی گوشی یا دسکتاپ"
      >
        <Download className="w-4 h-4" />
        <span className="hidden sm:inline">نصب اپ</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center justify-center gap-1.5 h-9 min-w-9 px-2.5 sm:px-3 rounded-xl text-[12.5px] font-semibold border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          title="راهنمای نصب روی آیفون و آیپد"
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">نصب اپ</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] p-5 shadow-2xl text-slate-900 dark:text-slate-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[15px] font-bold">نصب JD Deutsch روی آیفون</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="بستن"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-3 text-[13px] leading-6 text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    ۱
                  </span>
                  <span>
                    در مرورگر Safari، دکمه{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                      <Share className="w-3.5 h-3.5" /> Share
                    </span>{' '}
                    را در پایین صفحه لمس کنید.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    ۲
                  </span>
                  <span>
                    گزینه{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                      <PlusSquare className="w-3.5 h-3.5" /> Add to Home Screen
                    </span>{' '}
                    را انتخاب کنید و روی Add بزنید.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13px] font-bold cursor-pointer transition-colors"
              >
                متوجه شدم
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowIOSGuide(true)}
        className="inline-flex items-center justify-center gap-1.5 h-9 min-w-9 px-2.5 sm:px-3 rounded-xl text-[12.5px] font-semibold border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        title="راهنمای نصب اپلیکیشن روی گوشی یا دسکتاپ"
      >
        <Download className="w-4 h-4" />
        <span className="hidden sm:inline">نصب اپ</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] p-5 shadow-2xl text-slate-900 dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[15px] font-bold">نصب JD Deutsch روی گوشی</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-3 text-[13px] leading-6 text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  ۱
                </span>
                <span>
                  لینک سایت را مستقیماً در مرورگر <strong>Chrome</strong> (اندروید) یا{' '}
                  <strong>Safari</strong> (آیفون) باز کنید — نه داخل مرورگر تلگرام یا پیش‌نمایش.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  ۲
                </span>
                <span>
                  روی منوی سه‌نقطه (<strong>⋮</strong>) بالا بزنید و گزینه{' '}
                  <strong>Install app</strong> (نصب برنامه) یا <strong>Add to Home screen</strong>{' '}
                  را انتخاب کنید.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13px] font-bold cursor-pointer transition-colors"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
}

