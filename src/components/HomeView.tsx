'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Search,
  Layers,
  FolderOpen,
  Shield,
  GraduationCap,
  Volume2,
} from 'lucide-react';
import type { ActiveRoute, BookData } from '@/types';
import type { CatalogBookMeta } from '@/lib/cloudCatalog';
import { speakGerman } from '@/lib/audio';

const HERO_IMG = '/images/berlin_study_hero_1797685575492.jpg';

interface HomeViewProps {
  books: BookData[];
  cloudBooks: CatalogBookMeta[];
  totalWordsIndexed: number;
  isSignedIn: boolean;
  onNavigate: (route: ActiveRoute) => void;
  onSearchDictionary: (query: string) => void;
  onOpenBook: (bookId: string) => void;
  onOpenCloudBook: (meta: CatalogBookMeta) => Promise<void>;
  onOpenAuth: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  books,
  cloudBooks,
  totalWordsIndexed,
  isSignedIn,
  onNavigate,
  onSearchDictionary,
  onOpenBook,
  onOpenCloudBook,
  onOpenAuth,
}) => {
  const [dictQuery, setDictQuery] = useState('');

  const featuredBooks = useMemo(() => {
    const items: Array<{
      key: string;
      name: string;
      level: string;
      category: string;
      lessons: number;
      words: number;
      description: string;
      coverImage?: string;
      coverColor: string;
      isCloud: boolean;
      localId?: string;
      cloudMeta?: CatalogBookMeta;
    }> = [];

    for (const b of cloudBooks.slice(0, 3)) {
      items.push({
        key: `cloud-${b.id}`,
        name: b.name,
        level: b.level,
        category: b.category || 'کتاب درسی',
        lessons: b.lessonCount,
        words: b.wordCount,
        description: b.description || 'مجموعه درس‌ها، لغات، مثال‌ها و تمرین‌های سطح‌بندی‌شده.',
        coverImage: b.coverImage,
        coverColor: b.coverColor || '#3b5bdb',
        isCloud: true,
        cloudMeta: b,
      });
    }

    if (items.length < 3) {
      for (const b of books) {
        if (items.length >= 3) break;
        if (items.some((x) => x.name === b.name)) continue;
        const wc = b.lessons.reduce((s, l) => s + (l.words?.length || 0), 0);
        items.push({
          key: `local-${b.id}`,
          name: b.name,
          level: b.level,
          category: b.category || 'کتاب درسی',
          lessons: b.lessons.length,
          words: wc,
          description: b.description || 'شامل لغات، فلش‌کارت SRS، متون، گرامر و آزمون‌های کامل.',
          coverImage: b.coverImage,
          coverColor: b.coverColor || '#3b5bdb',
          isCloud: false,
          localId: b.id,
        });
      }
    }

    return items;
  }, [books, cloudBooks]);

  const handleDictSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchDictionary(dictQuery.trim());
  };

  return (
    <div className="space-y-16 sm:space-y-24 pb-8">
      {/* 1. Split Hero — Clear purpose in 3 seconds */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch pt-2 sm:pt-6">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
          <div className="space-y-4">
            <p className="text-[13px] font-semibold text-indigo-600 dark:text-indigo-400">
              JD Deutsch · پلتفرم شخصی و اشتراکی یادگیری آلمانی
            </p>
            <h1
              className="text-[clamp(1.9rem,3.6vw,3.1rem)] font-extrabold leading-[1.22] text-slate-900 dark:text-white tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              کتاب‌های آلمانی‌ات را بساز، لغات را منظم کن و با روش هوشمند یاد بگیر
            </h1>
            <p className="text-[15.5px] sm:text-[16.5px] leading-[1.8] text-slate-600 dark:text-slate-300 max-w-2xl">
              در یک محیط آرام و یکپارچه می‌توانی کتاب‌های آماده سطح‌بندی‌شده را دانلود کنی یا کتاب
              و درس‌های خودت را بسازی، لغات را در پوشه‌های دلخواه دسته‌بندی کنی و با فلش‌کارت،
              متون، گرامر، صرف افعال و آزمون‌ها مسلط شوی.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={() => onNavigate(isSignedIn ? 'overview' : 'library')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-[14.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSignedIn ? 'رفتن به داشبورد من' : 'شروع یادگیری'}
              <ArrowLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="inline-flex items-center gap-1.5 px-3 py-3 text-[14px] font-semibold text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              مرور کتابخانه ({books.length + cloudBooks.length} کتاب)
            </button>

            {!isSignedIn && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="text-[14px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                ورود با حساب گوگل
              </button>
            )}
          </div>

          {/* Quiet factual summary row (zero pills) */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              <strong className="text-slate-900 dark:text-slate-100 font-bold">
                {totalWordsIndexed.toLocaleString('fa-IR')}
              </strong>{' '}
              لغت در دسترس در دیکشنری
            </span>
            <span aria-hidden="true">·</span>
            <span>سطح‌های A1 تا C2</span>
            <span aria-hidden="true">·</span>
            <span>قابل نصب روی گوشی و دسکتاپ</span>
          </div>
        </div>

        <div className="lg:col-span-5 relative aspect-[4/3] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[380px] rounded-2xl overflow-hidden bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <img
            src={HERO_IMG}
            alt="محیط مطالعه زبان آلمانی JD Deutsch"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
          <div className="absolute bottom-0 inset-x-0 p-4 sm:p-6 text-white space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p dir="ltr" className="font-de text-[17px] sm:text-[18px] font-bold tracking-tight">
                der Bahnhof
              </p>
              <button
                type="button"
                onClick={() => speakGerman('der Bahnhof')}
                className="w-10 h-10 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="تلفظ آلمانی"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] text-slate-200">
              ایستگاه قطار · جمع: <span dir="ltr" className="font-de">die Bahnhöfe</span> · مثال،
              تحلیل دستوری و فلش‌کارت SRS آماده
            </p>
          </div>
        </div>
      </section>

      {/* 2. Instant Shared Dictionary Search */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-5 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-[19px] sm:text-[22px] font-bold text-slate-900 dark:text-white">
              جستجو در دیکشنری مشترک JD Deutsch
            </h2>
            <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
              هر لغتی که یک بار در کتاب‌ها منتشر یا با هوش مصنوعی تکمیل شود، در دیکشنری مشترک
              ذخیره می‌شود تا دیگران بدون مصرف دوباره توکن همان لحظه از آن استفاده کنند.
            </p>
          </div>

          <form
            onSubmit={handleDictSubmit}
            className="w-full lg:max-w-md flex items-center gap-2"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={dictQuery}
                onChange={(e) => setDictQuery(e.target.value)}
                placeholder="لغت آلمانی یا فارسی..."
                className="w-full h-11 pr-10 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[14px] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              جستجو
            </button>
          </form>
        </div>
      </section>

      {/* 3. How it works — clean 3-step hairline strip */}
      <section className="space-y-8">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-[22px] sm:text-[26px] font-bold text-slate-900 dark:text-white">
            همه‌چیز برای مدیریت حرفه‌ای لغات آلمانی
          </h2>
          <p className="text-[14.5px] text-slate-600 dark:text-slate-300">
            بدون شلوغی و منوهای تو در تو، دقیقاً با همان روشی کار کن که سریع‌تر یاد می‌گیری.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-6 border-t border-slate-200 dark:border-slate-800">
          <div className="space-y-2.5">
            <span className="font-mono-num text-[13px] font-bold text-indigo-600 dark:text-indigo-400">
              ۰۱
            </span>
            <h3 className="text-[17px] font-bold text-slate-900 dark:text-white">
              کتاب بساز یا دانلود کن
            </h3>
            <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
              از کتابخانه سطح‌بندی‌شده A1 تا C2 کتاب بردار یا کتاب شخصی خودت را با درس‌های
              دلخواه بساز و در صورت تمایل عمومی منتشر کن.
            </p>
          </div>

          <div className="space-y-2.5">
            <span className="font-mono-num text-[13px] font-bold text-indigo-600 dark:text-indigo-400">
              ۰۲
            </span>
            <h3 className="text-[17px] font-bold text-slate-900 dark:text-white">
              لغات را دقیق مدیریت کن
            </h3>
            <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
              آرتیکل، جمع، مثال، تلفظ و تحلیل کلمه‌به‌کلمه را از دیکشنری مشترک یا هوش مصنوعی
              پر کن و هر لغت را در پوشه‌های شخصی‌ات دسته‌بندی کن.
            </p>
          </div>

          <div className="space-y-2.5">
            <span className="font-mono-num text-[13px] font-bold text-indigo-600 dark:text-indigo-400">
              ۰۳
            </span>
            <h3 className="text-[17px] font-bold text-slate-900 dark:text-white">
              وارد محیط کتاب شو و تمرین کن
            </h3>
            <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
              روی هر کتاب کلیک کن تا وارد فضای اختصاصی‌اش شوی: لغات، فلش‌کارت SRS، تمرین،
              متون، گرامر، صرف افعال و آزمون پایان درس.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Core Capabilities — Spacious 2x2 editorial grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10 pt-8 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-start gap-4">
          <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-1" />
          <div className="space-y-1.5">
            <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
              محیط یکپارچه برای هر کتاب
            </h3>
            <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
              هر کتاب فضای مستقل خودش را دارد؛ وقتی واردش می‌شوی فقط درس‌ها، لغات، گرامر، افعال
              و آزمون‌های همان کتاب را می‌بینی.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4">
          <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-1" />
          <div className="space-y-1.5">
            <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
              مرور هوشمند با جعبه لایتنر (SRS)
            </h3>
            <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
              لغاتی که فراموش می‌کنی زودتر برمی‌گردند و کلمات بلد‌شده به فواصل طولانی‌تر منتقل
              می‌شوند تا هیچ لغتی از ذهن نرود.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4">
          <FolderOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-1" />
          <div className="space-y-1.5">
            <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
              دسته‌بندی شخصی و همگام‌سازی ابری
            </h3>
            <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
              لغات مهم را در پوشه‌های دلخواه مثل سفر، کار یا امتحان ذخیره کن و پیشرفتت را روی
              گوشی و کامپیوتر همیشه همراه داشته باش.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4">
          <Shield className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-1" />
          <div className="space-y-1.5">
            <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
              حفظ حقوق نویسندگان کتاب
            </h3>
            <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
              کتاب‌هایی که دانلود می‌کنی برای همیشه مال خودت می‌مانند، اما امکان خروجی JSON یا
              انتشار مجدد به نام دیگران ندارند.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Featured Books Preview (max 3) */}
      {featuredBooks.length > 0 && (
        <section className="space-y-6 pt-8 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div className="space-y-1">
              <h2 className="text-[22px] font-bold text-slate-900 dark:text-white">
                کتاب‌های برگزیده
              </h2>
              <p className="text-[14px] text-slate-500 dark:text-slate-400">
                مستقیم وارد محیط کتاب شو یا تمام سطوح را در کتابخانه ببین.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              مشاهده همه کتاب‌ها
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-4">
            {featuredBooks.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  if (item.isCloud && item.cloudMeta) {
                    void onOpenCloudBook(item.cloudMeta);
                  } else if (item.localId) {
                    onOpenBook(item.localId);
                  }
                }}
                className="group text-right rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] hover:border-indigo-500/60 overflow-hidden transition-all hover:shadow-md hover:shadow-indigo-950/10 cursor-pointer flex items-stretch gap-3 p-2.5 sm:p-3"
              >
                <div
                  className="relative w-20 sm:w-24 aspect-[3/4] rounded-xl flex items-center justify-center text-white overflow-hidden shrink-0"
                  style={{
                    background: `linear-gradient(145deg, ${item.coverColor} 0%, #0f172a 100%)`,
                  }}
                >
                  {item.coverImage ? (
                    <>
                      <img
                        src={item.coverImage}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover scale-110 blur-md opacity-45"
                      />
                      <img
                        src={item.coverImage}
                        alt={item.name}
                        className="relative z-[1] w-full h-full object-contain p-1 drop-shadow"
                      />
                    </>
                  ) : (
                    <GraduationCap className="relative z-[1] w-6 h-6 opacity-90" />
                  )}
                </div>
                <div className="py-0.5 space-y-1.5 flex-1 flex flex-col min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                      سطح {item.level}
                    </span>
                    <span className="truncate">{item.category}</span>
                  </div>
                  <h3 className="font-de text-[15px] sm:text-[16px] font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                    {item.name}
                  </h3>
                  <p className="text-[12px] leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-2">
                    {item.description}
                  </p>
                  <p className="mt-auto pt-1 text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {item.lessons} درس · {item.words} لغت
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 6. Quiet Minimal Footer */}
      <footer className="pt-8 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-slate-500 dark:text-slate-400 text-center sm:text-right">
        <span className="font-de font-bold text-slate-800 dark:text-slate-200">
          JD Deutsch
        </span>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5">
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            داشبورد من
          </button>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            کتابخانه
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dictionary')}
            className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            دیکشنری مشترک
          </button>
          <button
            type="button"
            onClick={() => onNavigate('media')}
            className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            رسانه
          </button>
        </div>
        <span>یادگیری منظم زبان آلمانی</span>
      </footer>
    </div>
  );
};
