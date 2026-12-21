'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

interface ColorSwatchPickerProps {
  value: string;
  onChange: (color: string) => void;
  colors: string[];
  label?: string;
  size?: 'sm' | 'md';
  align?: 'start' | 'end';
}

export const ColorSwatchPicker: React.FC<ColorSwatchPickerProps> = ({
  value,
  onChange,
  colors,
  label = 'انتخاب رنگ پوشه',
  size = 'md',
  align = 'end',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const btnSize = size === 'sm' ? 'h-8 px-2 gap-1' : 'h-9 px-2.5 gap-1.5';
  const swatchSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        title={label}
        className={`inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] hover:border-indigo-400 dark:hover:border-indigo-500/60 transition-colors cursor-pointer ${btnSize}`}
      >
        <span
          className={`${swatchSize} rounded-full ring-1 ring-black/15 dark:ring-white/25 shrink-0`}
          style={{ backgroundColor: value }}
        />
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className={`absolute top-full mt-1.5 z-40 rounded-xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] shadow-lg p-2 flex items-center gap-1.5 ${
            align === 'end' ? 'left-0' : 'right-0'
          }`}
        >
          {colors.map((c) => {
            const active = c.toLowerCase() === value.toLowerCase();
            return (
              <button
                key={c}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(c);
                  setOpen(false);
                }}
                className={`w-6 h-6 rounded-full flex items-center justify-center transition-transform cursor-pointer hover:scale-110 ${
                  active
                    ? 'ring-2 ring-offset-2 ring-indigo-500 ring-offset-white dark:ring-offset-[#131926]'
                    : 'ring-1 ring-black/10 dark:ring-white/20'
                }`}
                style={{ backgroundColor: c }}
                aria-label={`رنگ ${c}`}
              >
                {active && <Check className="w-3.5 h-3.5 text-white drop-shadow-xs" strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
