'use client';

import React, { useState } from 'react';
import { AlertTriangle, Folder, ShieldCheck, Trash2, X } from 'lucide-react';
import type { CustomFolder } from '@/types';

interface DeleteFolderModalProps {
  folder: CustomFolder | null;
  onCancel: () => void;
  onConfirm: (folderId: string, deleteWordsToo: boolean) => void;
}

export const DeleteFolderModal: React.FC<DeleteFolderModalProps> = ({
  folder,
  onCancel,
  onConfirm,
}) => {
  const [deleteWordsToo, setDeleteWordsToo] = useState(false);

  if (!folder) return null;

  const linkedWordCount = folder.items.filter((it) => it.type === 'word' && it.refId).length;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-label="تأیید حذف پوشه"
    >
      <div
        className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[16px] font-extrabold text-slate-900 dark:text-white">
                حذف پوشه شخصی
              </h3>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
                <Folder className="w-3.5 h-3.5 shrink-0" style={{ color: folder.color }} />
                <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                  {folder.name}
                </span>
                <span className="tabular-nums">({folder.items.length} مورد)</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/8 p-3.5 flex items-start gap-2.5 text-[13px] text-emerald-900 dark:text-emerald-200">
          <ShieldCheck className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            به‌صورت پیش‌فرض فقط این پوشه حذف می‌شود و <strong>هیچ لغت یا جمله‌ای از درس‌های شما پاک نمی‌شود.</strong>
          </p>
        </div>

        {linkedWordCount > 0 && (
          <label className="flex items-start gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/6 p-3.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={deleteWordsToo}
              onChange={(e) => setDeleteWordsToo(e.target.checked)}
              className="mt-1 w-4 h-4 accent-rose-600 shrink-0"
            />
            <span className="text-[12.5px] leading-relaxed text-slate-700 dark:text-slate-200">
              <strong className="text-rose-600 dark:text-rose-400">
                تأیید می‌کنم
              </strong>{' '}
              که {linkedWordCount} لغت قرارگرفته در این پوشه هم به‌صورت کامل از درس‌های مربوطه حذف شوند. (غیرقابل بازگشت)
            </span>
          </label>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl text-[13px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(folder.id, deleteWordsToo);
              setDeleteWordsToo(false);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            {deleteWordsToo ? 'حذف پوشه و لغات' : 'حذف فقط پوشه (حفظ لغات)'}
          </button>
        </div>
      </div>
    </div>
  );
};
