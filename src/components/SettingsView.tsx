'use client';

import React, { useEffect, useState } from 'react';
import {
  Settings,
  Palette,
  Volume2,
  Target,
  Database,
  Sun,
  Moon,
  RotateCcw,
  FileJson,
  Download,
  Play,
  Type,
  Eye,
  Check,
  Sparkles,
} from 'lucide-react';
import type { AccentColor, DeFontSize, FaFontSize, UserSettings } from '../types';
import { getGermanVoices, speakGerman } from '../lib/audio';

interface SettingsViewProps {
  theme: 'light' | 'dark';
  settings: UserSettings;
  onToggleTheme: (next: 'light' | 'dark') => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onResetSettings: () => void;
  onOpenJsonStudio: () => void;
}

const ACCENT_OPTIONS: Array<{ id: AccentColor; label: string; swatch: string }> = [
  { id: 'indigo', label: 'نیلی', swatch: '#6366f1' },
  { id: 'sky', label: 'آبی آسمانی', swatch: '#0ea5e9' },
  { id: 'emerald', label: 'زمردی', swatch: '#10b981' },
  { id: 'violet', label: 'بنفش', swatch: '#8b5cf6' },
  { id: 'rose', label: 'رز', swatch: '#f43f5e' },
];

const DAILY_GOALS = [10, 20, 30, 50, 100];

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  settings,
  onToggleTheme,
  onUpdateSettings,
  onResetSettings,
  onOpenJsonStudio,
}) => {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setVoices(getGermanVoices());
    };
    refresh();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
      const t = setTimeout(refresh, 500);
      return () => {
        clearTimeout(t);
        window.speechSynthesis.removeEventListener?.('voiceschanged', refresh);
      };
    }
  }, []);

  const ToggleRow: React.FC<{
    label: string;
    desc: string;
    checked: boolean;
    onChange: (next: boolean) => void;
  }> = ({ label, desc, checked, onChange }) => (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
          {label}
        </p>
        <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
          {desc}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-12 h-6.5 rounded-full transition-colors shrink-0 cursor-pointer ${
          checked ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`absolute top-0.5 w-5.5 h-5.5 rounded-full bg-white shadow transition-all ${
            checked ? 'left-0.5' : 'right-0.5'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[22px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Settings className="w-6 h-6 text-indigo-500" />
            تنظیمات و شخصی‌سازی
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            تم، اندازه فونت‌ها، صدای تلفظ آلمانی، نمایش حالت جمع و هدف روزانه خود را تنظیم کنید. همه‌ی تغییرات به‌صورت خودکار ذخیره می‌شوند.
          </p>
        </div>
      </section>

      {/* Appearance & Typography */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-6 space-y-5">
        <h2 className="text-[16.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Palette className="w-5 h-5 text-indigo-500" />
          ظاهر و خوانایی
        </h2>

        {/* Theme */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onToggleTheme('dark')}
            className={`rounded-2xl border p-4 flex items-center justify-between gap-2 cursor-pointer transition-all ${
              theme === 'dark'
                ? 'border-indigo-500 bg-indigo-500/12 ring-2 ring-indigo-500/20'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224]'
            }`}
          >
            <span className="flex items-center gap-2.5 text-[14px] font-bold text-slate-900 dark:text-white">
              <Moon className="w-4.5 h-4.5 text-indigo-400" />
              تم تیره (Midnight)
            </span>
            {theme === 'dark' && <Check className="w-4 h-4 text-indigo-500" />}
          </button>

          <button
            type="button"
            onClick={() => onToggleTheme('light')}
            className={`rounded-2xl border p-4 flex items-center justify-between gap-2 cursor-pointer transition-all ${
              theme === 'light'
                ? 'border-indigo-500 bg-indigo-500/12 ring-2 ring-indigo-500/20'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224]'
            }`}
          >
            <span className="flex items-center gap-2.5 text-[14px] font-bold text-slate-900 dark:text-white">
              <Sun className="w-4.5 h-4.5 text-amber-500" />
              تم روشن
            </span>
            {theme === 'light' && <Check className="w-4 h-4 text-indigo-500" />}
          </button>
        </div>

        {/* Accent color */}
        <div className="space-y-2">
          <p className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-200">
            رنگ تاکیدی (Accent)
          </p>
          <div className="flex flex-wrap gap-2.5">
            {ACCENT_OPTIONS.map((opt) => {
              const active = settings.accentColor === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ accentColor: opt.id })}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-[13px] font-semibold cursor-pointer transition-all ${
                    active
                      ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: opt.swatch }}
                  />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Font Sizes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="space-y-2">
            <p className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Type className="w-4 h-4 text-slate-400" />
              اندازه متن آلمانی
            </p>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#0d1224] border border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'normal', label: 'عادی' },
                  { id: 'large', label: 'بزرگ' },
                  { id: 'xlarge', label: 'خیلی بزرگ' },
                ] as Array<{ id: DeFontSize; label: string }>
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onUpdateSettings({ deFontSize: s.id })}
                  className={`py-2 rounded-lg text-[12.5px] font-semibold cursor-pointer ${
                    settings.deFontSize === s.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-200">
              اندازه متن فارسی
            </p>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#0d1224] border border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'normal', label: 'عادی' },
                  { id: 'large', label: 'بزرگ' },
                ] as Array<{ id: FaFontSize; label: string }>
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onUpdateSettings({ faFontSize: s.id })}
                  className={`py-2 rounded-lg text-[12.5px] font-semibold cursor-pointer ${
                    settings.faFontSize === s.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Display Toggles */}
        <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/60">
          <div className="flex items-center gap-2 text-[13px] font-bold text-slate-500 dark:text-slate-400 pb-2">
            <Eye className="w-4 h-4" />
            گزینه‌های نمایش کارت‌ها
          </div>
          <ToggleRow
            label="نمایش حالت جمع (Plural)"
            desc="نمایش برجسته حالت جمع اسم‌ها (مثل die Bahnhöfe) در کارت لغات، جدول و فلش‌کارت"
            checked={settings.showPlural}
            onChange={(v) => onUpdateSettings({ showPlural: v })}
          />
          <ToggleRow
            label="نمایش تلفظ فونتیک (IPA)"
            desc="نمایش خط فونتیک کنار لغات در کارت‌ها و فلش‌کارت‌ها"
            checked={settings.showIpa}
            onChange={(v) => onUpdateSettings({ showIpa: v })}
          />
          <ToggleRow
            label="نمایش پیش‌فرض معنی فارسی"
            desc="اگر خاموش باشد، معنی فارسی در صفحه لغات پنهان می‌شود تا ابتدا خودتان حدس بزنید"
            checked={settings.showTranslationByDefault}
            onChange={(v) => onUpdateSettings({ showTranslationByDefault: v })}
          />
        </div>
      </section>

      {/* Audio / TTS Settings */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-5">
        <h2 className="text-[16.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Volume2 className="w-5 h-5 text-emerald-500" />
          صدا و تلفظ هوشمند آلمانی (TTS)
        </h2>

        <div className="space-y-2">
          <label className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-200 block">
            انتخاب گوینده آلمانی (مرورگر)
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={settings.voiceName}
              onChange={(e) => onUpdateSettings({ voiceName: e.target.value })}
              className="flex-1 px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            >
              <option value="">انتخاب هوشمند خودکار (بهترین صدای آلمانی)</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                speakGerman('Hallo! Wie geht es dir? Der Bahnhof ist gleich um die Ecke.', undefined, settings.speechRate)
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4" fill="currentColor" />
              تست صدا
            </button>
          </div>
          {voices.length === 0 && (
            <p className="text-[12px] text-amber-600 dark:text-amber-400">
              در این مرورگر فهرست صداهای آلمانی هنوز آماده نشده یا در سیستم شما نصب نیست — پخش با صدای پیش‌فرض آلمانی انجام می‌شود.
            </p>
          )}
        </div>

        {/* Speed slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[13.5px]">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              سرعت پیش‌فرض خواندن
            </span>
            <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
              {settings.speechRate.toFixed(2)}×
            </span>
          </div>
          <input
            type="range"
            min={0.6}
            max={1.3}
            step={0.05}
            value={settings.speechRate}
            onChange={(e) => onUpdateSettings({ speechRate: Number(e.target.value) })}
            className="w-full accent-indigo-600 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-400 font-mono-num">
            <span>0.6× آهسته</span>
            <span>0.9× آموزشی</span>
            <span>1.3× سریع</span>
          </div>
        </div>

        {/* Repeat & Delay */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
              تکرار پیش‌فرض هر لغت در پخش پشت‌سرهم
            </p>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#0d1224] border border-slate-200 dark:border-slate-800">
              {([1, 2] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onUpdateSettings({ defaultRepeat: r })}
                  className={`py-2 rounded-lg text-[13px] font-bold cursor-pointer ${
                    settings.defaultRepeat === r
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {r} بار
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
              مکث بین لغات
            </p>
            <select
              value={settings.defaultDelayMs}
              onChange={(e) => onUpdateSettings({ defaultDelayMs: Number(e.target.value) })}
              className="w-full px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            >
              <option value={700}>0.7 ثانیه (سریع)</option>
              <option value={1200}>1.2 ثانیه (متعادل)</option>
              <option value={2200}>2.2 ثانیه (آرام برای تکرار)</option>
              <option value={3000}>3.0 ثانیه (خیلی آرام)</option>
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/60">
          <ToggleRow
            label="پخش خودکار تلفظ در فلش‌کارت"
            desc="با باز شدن هر کارت آلمانی جدید، تلفظ آن خودکار پخش شود"
            checked={settings.autoPlayFlashcard}
            onChange={(v) => onUpdateSettings({ autoPlayFlashcard: v })}
          />
          <ToggleRow
            label="خواندن معنی فارسی در پخش پشت‌سرهم"
            desc="حالت پیش‌فرض پخش پشت‌سرهم لغات را روی «لغت + معنی فارسی» قرار می‌دهد"
            checked={settings.readPersianInAutoPlay}
            onChange={(v) => onUpdateSettings({ readPersianInAutoPlay: v })}
          />
        </div>
      </section>

      {/* Study Goal & Flashcard Defaults */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-5">
        <h2 className="text-[16.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Target className="w-5 h-5 text-amber-500" />
          هدف روزانه و پیش‌فرض فلش‌کارت
        </h2>

        <div className="space-y-2">
          <p className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-200">
            هدف مرور روزانه (تعداد کارت)
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {DAILY_GOALS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onUpdateSettings({ dailyGoal: g })}
                className={`py-2.5 rounded-xl border font-mono-num text-[14px] font-bold cursor-pointer transition-all ${
                  settings.dailyGoal === g
                    ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-300'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-200">
            جهت پیش‌فرض کارت‌ها
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { id: 'de-fa', label: 'آلمانی ← فارسی' },
                { id: 'fa-de', label: 'فارسی ← آلمانی' },
                { id: 'mixed', label: 'تصادفی (دوطرفه)' },
              ] as const
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onUpdateSettings({ defaultCardDirection: d.id })}
                className={`py-2.5 rounded-xl border text-[13px] font-semibold cursor-pointer ${
                  settings.defaultCardDirection === d.id
                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-300'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* AI Assistant Settings */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4">
        <h2 className="text-[16.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-violet-500" />
          تنظیمات هوش مصنوعی (JD AI)
        </h2>

        <div className="space-y-2">
          <p className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-200">
            سبک توضیح معلم هوش مصنوعی
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { id: 'beginner', label: 'خیلی ساده (از صفر)' },
                { id: 'balanced', label: 'متعادل و کاربردی' },
                { id: 'advanced', label: 'دقیق و گرامری' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ aiStyle: opt.id })}
                className={`py-2.5 px-3 rounded-xl border text-[13px] font-semibold cursor-pointer ${
                  (settings.aiStyle || 'beginner') === opt.id
                    ? 'border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-300'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-200">
            تعداد مثال‌ها هنگام پر کردن هوشمند لغت
          </p>
          <div className="grid grid-cols-2 gap-2">
            {([2, 4] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => onUpdateSettings({ aiExampleCount: cnt })}
                className={`py-2.5 rounded-xl border text-[13px] font-semibold cursor-pointer ${
                  (settings.aiExampleCount || 2) === cnt
                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-300'
                }`}
              >
                {cnt} مثال (سریع و خلاصه{cnt === 4 ? ' — کامل‌تر' : ''})
              </button>
            ))}
          </div>
        </div>

        <div className="pt-1 border-t border-slate-200/80 dark:border-slate-800/80">
          <ToggleRow
            label="تحلیل خودکار جملات با هوش مصنوعی"
            desc="خاموش (پیشنهادی): اول تحلیل فوری JSON کتاب نمایش داده می‌شود و هر وقت خواستید روی دکمه هوش مصنوعی می‌زنید."
            checked={Boolean(settings.aiAutoAnalyzeSentences)}
            onChange={(v) => onUpdateSettings({ aiAutoAnalyzeSentences: v })}
          />
        </div>

        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3.5 py-2.5 text-[12px] text-emerald-800 dark:text-emerald-200 leading-relaxed">
          اتصال هوش مصنوعی از طریق سرور مرکزی و امن برنامه انجام می‌شود و کلید API در پنل <b>Settings &gt; Secrets</b> سرور تنظیم شده است؛ بنابراین کاربران نیازی به وارد کردن کلید در مرورگر ندارند.
        </div>
      </section>

      {/* Data Management */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4">
        <h2 className="text-[16.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Database className="w-5 h-5 text-sky-500" />
          داده‌ها و پشتیبان‌گیری
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenJsonStudio}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-100 hover:border-indigo-400 cursor-pointer"
          >
            <FileJson className="w-4 h-4 text-indigo-500" />
            مدیریت و خروجی JSON
          </button>

          <a
            href="/download-zip"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-100 hover:border-emerald-400"
          >
            <Download className="w-4 h-4 text-emerald-500" />
            دانلود فایل پشتیبان (ZIP)
          </a>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-semibold border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 cursor-pointer mr-auto"
            >
              <RotateCcw className="w-4 h-4" />
              بازنشانی فقط تنظیمات
            </button>
          ) : (
            <div className="flex items-center gap-2 mr-auto">
              <button
                type="button"
                onClick={() => {
                  onResetSettings();
                  setConfirmReset(false);
                }}
                className="px-3.5 py-2 rounded-xl text-[12.5px] font-bold bg-rose-600 text-white cursor-pointer"
              >
                تأیید بازنشانی
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2 text-[12.5px] text-slate-500 cursor-pointer"
              >
                انصراف
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
