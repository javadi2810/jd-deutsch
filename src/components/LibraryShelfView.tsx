'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  ChevronRight,
  ChevronLeft,
  Lock,
  Loader2,
  X,
  BookOpen,
} from 'lucide-react';
import type { BookData } from '@/types';
import type { CatalogBookMeta } from '@/lib/cloudCatalog';
import { getBookSourceLabel, isDownloadedBook } from '@/lib/bookPermissions';
import type { AddBookExtra } from './LibraryView';
import { CoverImagePicker } from './CoverImagePicker';
import { ColorSwatchPicker } from './ColorSwatchPicker';

const LEVEL_ORDER = ['A1.1', 'A1.2', 'A1', 'A2.1', 'A2.2', 'A2', 'B1.1', 'B1.2', 'B1', 'B2', 'C1', 'C2', 'Other'];
const BOOK_LEVELS = ['A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2', 'B2', 'C1', 'C2'];
const BOOK_CATEGORIES = [
  'کتاب درسی',
  'داستان و رمان',
  'آزمون و گرامر',
  'لغت تخصصی',
  'مکالمه و سفر',
  'عمومی',
];
const COVER_COLORS = ['#3b5bdb', '#0284c7', '#059669', '#e11d48', '#7c3aed', '#d97706', '#0f766e', '#334155'];

type FilterTab = 'all' | 'mine' | 'downloaded' | 'cloud';

interface ShelfBook {
  key: string;
  name: string;
  level: string;
  category: string;
  description: string;
  coverImage?: string;
  coverColor: string;
  lessons: number;
  words: number;
  masteredPct?: number;
  sourceLabel: string;
  isLockedDownloaded: boolean;
  isCloudOnly: boolean;
  tierText?: string;
  localBook?: BookData;
  cloudMeta?: CatalogBookMeta;
}

interface LibraryShelfViewProps {
  books: BookData[];
  cloudBooks: CatalogBookMeta[];
  cloudHasMore: boolean;
  cloudLoading: boolean;
  isAdmin: boolean;
  hasActiveSubscription: boolean;
  initialTab?: FilterTab;
  initialShowAddBook?: boolean;
  onClearInitialHints?: () => void;
  onOpenLocalBook: (bookId: string) => void;
  onOpenCloudBook: (meta: CatalogBookMeta) => Promise<void>;
  onAddBook: (name: string, level: string, description: string, extra?: AddBookExtra) => string | void;
  onOpenJsonStudio: () => void;
  onLoadMoreCloud: () => void;
  onRequireSubscription: (reason: string) => void;
}

function getTierText(meta: CatalogBookMeta): string {
  if (meta.accessTier === 'paid') {
    return meta.priceToman ? `فروشی · ${meta.priceToman.toLocaleString('fa-IR')} تومان` : 'فروشی';
  }
  if (meta.accessTier === 'subscription') return 'ویژه اشتراک';
  return 'رایگان';
}

function sortLevelKeys(keys: string[]): string[] {
  return [...keys].sort((a, b) => {
    const ia = LEVEL_ORDER.indexOf(a);
    const ib = LEVEL_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
}

export const LibraryShelfView: React.FC<LibraryShelfViewProps> = ({
  books,
  cloudBooks,
  cloudHasMore,
  cloudLoading,
  isAdmin,
  hasActiveSubscription,
  initialTab,
  initialShowAddBook,
  onClearInitialHints,
  onOpenLocalBook,
  onOpenCloudBook,
  onAddBook,
  onOpenJsonStudio,
  onLoadMoreCloud,
  onRequireSubscription,
}) => {
  const [tab, setTab] = useState<FilterTab>(initialTab || 'all');
  const [search, setSearch] = useState('');
  const [expandedLevels, setExpandedLevels] = useState<Record<string, boolean>>({});
  const [offsets, setOffsets] = useState<Record<string, number>>({});
  const [openingId, setOpeningId] = useState<string | null>(null);

  // Add book modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newLevel, setNewLevel] = useState('A1.1');
  const [newCategory, setNewCategory] = useState('کتاب درسی');
  const [newDesc, setNewDesc] = useState('');
  const [newColor, setNewColor] = useState('#3b5bdb');
  const [newCoverImage, setNewCoverImage] = useState('');

  useEffect(() => {
    if (initialTab) setTab(initialTab);
    if (initialShowAddBook) {
      if (isAdmin || hasActiveSubscription) {
        setAddOpen(true);
      } else {
        onRequireSubscription('ساخت کتاب شخصی جدید مخصوص مشترکین ویژه JD Deutsch است.');
      }
    }
    if (initialTab || initialShowAddBook) onClearInitialHints?.();
  }, [initialTab, initialShowAddBook, isAdmin, hasActiveSubscription, onClearInitialHints, onRequireSubscription]);

  const items = useMemo<ShelfBook[]>(() => {
    const localList: ShelfBook[] = books.map((b) => {
      const allWords = b.lessons.flatMap((l) => l.words || []);
      const mastered = allWords.filter((w) => w.status === 'mastered').length;
      const pct = allWords.length ? Math.round((mastered / allWords.length) * 100) : 0;
      return {
        key: `local-${b.id}`,
        name: b.name,
        level: b.level || 'Other',
        category: b.category || 'کتاب درسی',
        description: b.description || 'مجموعه درس‌ها، لغات، گرامر و آزمون‌های کامل.',
        coverImage: b.coverImage,
        coverColor: b.coverColor || '#3b5bdb',
        lessons: b.lessons.length,
        words: allWords.length,
        masteredPct: pct,
        sourceLabel: getBookSourceLabel(b),
        isLockedDownloaded: isDownloadedBook(b),
        isCloudOnly: false,
        localBook: b,
      };
    });

    const localCloudIds = new Set(books.map((b) => b.cloudBookId || b.id));
    const localNames = new Set(books.map((b) => b.name.trim().toLowerCase()));

    const cloudList: ShelfBook[] = cloudBooks.map((cb) => {
      const alreadyOwned =
        localCloudIds.has(cb.id) || localNames.has(cb.name.trim().toLowerCase());
      return {
        key: `cloud-${cb.id}`,
        name: cb.name,
        level: cb.level || 'Other',
        category: cb.category || 'کتاب درسی',
        description: cb.description || 'کتاب منتشرشده در کتابخانه عمومی JD Deutsch.',
        coverImage: cb.coverImage,
        coverColor: cb.coverColor || '#3b5bdb',
        lessons: cb.lessonCount,
        words: cb.wordCount,
        sourceLabel: alreadyOwned ? 'اضافه‌شده به کتابخانه شما' : 'کتابخانه عمومی',
        isLockedDownloaded: true,
        isCloudOnly: !alreadyOwned,
        tierText: getTierText(cb),
        cloudMeta: cb,
      };
    });

    let base: ShelfBook[] = [];
    if (tab === 'mine') {
      base = localList.filter(
        (x) =>
          x.localBook?.source === 'created' ||
          x.localBook?.source === 'imported' ||
          x.localBook?.source === 'default'
      );
    } else if (tab === 'downloaded') {
      base = localList.filter((x) => x.localBook?.source === 'downloaded');
    } else if (tab === 'cloud') {
      base = cloudList;
    } else {
      base = [
        ...localList,
        ...cloudList.filter((c) => c.isCloudOnly),
      ];
    }

    const q = search.trim().toLowerCase();
    if (q) {
      base = base.filter((it) =>
        `${it.name} ${it.level} ${it.category} ${it.description}`.toLowerCase().includes(q)
      );
    }
    return base;
  }, [books, cloudBooks, tab, search]);

  const groupedByLevel = useMemo(() => {
    const map = new Map<string, ShelfBook[]>();
    for (const item of items) {
      const key = item.level || 'Other';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    }
    return sortLevelKeys(Array.from(map.keys())).map((level) => ({
      level,
      books: map.get(level)!,
    }));
  }, [items]);

  const handleCardClick = async (item: ShelfBook) => {
    if (item.localBook) {
      onOpenLocalBook(item.localBook.id);
      return;
    }
    if (item.cloudMeta) {
      setOpeningId(item.cloudMeta.id);
      try {
        await onOpenCloudBook(item.cloudMeta);
      } finally {
        setOpeningId(null);
      }
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const createdId = onAddBook(newName.trim(), newLevel, newDesc.trim(), {
      category: newCategory,
      coverColor: newColor,
      coverImage: newCoverImage.trim() || undefined,
    });
    setNewName('');
    setNewDesc('');
    setNewCoverImage('');
    setAddOpen(false);
    if (typeof createdId === 'string' && createdId) {
      onOpenLocalBook(createdId);
    }
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5">
          <h1 className="text-[26px] sm:text-[30px] font-extrabold text-slate-900 dark:text-white">
            کتابخانه سطح‌بندی‌شده
          </h1>
          <p className="text-[14px] text-slate-600 dark:text-slate-300">
            روی هر کتاب کلیک کن تا وارد محیط مستقل همان کتاب شوی. هر سطح ابتدا ۳ کتاب نمایش می‌دهد.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenJsonStudio}
            className="px-3.5 py-2.5 rounded-xl text-[13px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer whitespace-nowrap"
          >
            ورود از JSON
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isAdmin && !hasActiveSubscription) {
                onRequireSubscription('ساخت کتاب شخصی جدید مخصوص مشترکین ویژه JD Deutsch است.');
                return;
              }
              setAddOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            ساخت کتاب جدید
          </button>
        </div>
      </header>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#11172a] border border-slate-200/70 dark:border-slate-800 overflow-x-auto">
          {(
            [
              { id: 'all', label: 'همه' },
              { id: 'mine', label: 'کتاب‌های من' },
              { id: 'downloaded', label: 'دانلودشده‌ها' },
              { id: 'cloud', label: 'کتابخانه عمومی' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجوی کتاب یا سطح..."
            className="w-full h-10 pr-10 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] text-[13.5px] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
        </div>
      </div>

      {/* Level Shelves (max 3 initially with carousel arrows + Expand All) */}
      {groupedByLevel.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-12 text-center space-y-2 text-slate-500 dark:text-slate-400">
          <BookOpen className="w-7 h-7 mx-auto opacity-50" />
          <p className="text-[14.5px] font-semibold text-slate-700 dark:text-slate-200">
            کتابی در این بخش پیدا نشد
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          {groupedByLevel.map(({ level, books: levelBooks }) => {
            const isExpanded = Boolean(expandedLevels[level]);
            const offset = offsets[level] || 0;
            const maxOffset = Math.max(0, levelBooks.length - 3);
            const visibleBooks = isExpanded
              ? levelBooks
              : levelBooks.slice(offset, offset + 3);
            const hasMore = levelBooks.length > 3;

            return (
              <section key={level} className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="text-[19px] font-extrabold text-slate-900 dark:text-white">
                      {level === 'Other' ? 'سایر کتاب‌ها' : `سطح ${level}`}
                    </h2>
                    <span className="text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {levelBooks.length} کتاب
                    </span>
                  </div>

                  {hasMore && (
                    <div className="flex items-center gap-2 shrink-0">
                      {!isExpanded && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={offset <= 0}
                            onClick={() =>
                              setOffsets((p) => ({
                                ...p,
                                [level]: Math.max(0, (p[level] || 0) - 3),
                              }))
                            }
                            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-35 cursor-pointer"
                            aria-label="قبلی"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={offset >= maxOffset}
                            onClick={() =>
                              setOffsets((p) => ({
                                ...p,
                                [level]: Math.min(maxOffset, (p[level] || 0) + 3),
                              }))
                            }
                            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-35 cursor-pointer"
                            aria-label="بعدی"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedLevels((p) => ({ ...p, [level]: !p[level] }))
                        }
                        className="text-[13px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        {isExpanded ? 'نمایش خلاصه (۳ کتاب)' : `مشاهده همه (${levelBooks.length})`}
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {visibleBooks.map((item) => {
                    const isOpening = Boolean(item.cloudMeta && openingId === item.cloudMeta.id);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        disabled={isOpening}
                        onClick={() => void handleCardClick(item)}
                        className="group text-right rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] hover:border-indigo-500/60 overflow-hidden transition-colors cursor-pointer flex flex-col disabled:opacity-70"
                      >
                        <div
                          className="relative h-28 px-5 py-4 flex items-end justify-between text-white overflow-hidden"
                          style={{
                            background: `linear-gradient(135deg, ${item.coverColor} 0%, #0f172a 100%)`,
                          }}
                        >
                          {item.coverImage && (
                            <>
                              <img
                                src={item.coverImage}
                                alt={item.name}
                                className="absolute inset-0 w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
                            </>
                          )}
                          <span className="relative z-10 font-mono-num text-[12.5px] font-bold opacity-95">
                            {item.level}
                          </span>
                          {isOpening ? (
                            <Loader2 className="relative z-10 w-4 h-4 animate-spin" />
                          ) : item.tierText ? (
                            <span className="relative z-10 text-[12px] font-semibold opacity-95">
                              {item.tierText}
                            </span>
                          ) : item.isLockedDownloaded ? (
                            <Lock className="relative z-10 w-4 h-4 opacity-85" />
                          ) : null}
                        </div>

                        <div className="p-5 space-y-2.5 flex-1 flex flex-col">
                          <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {item.category} · {item.lessons} درس · {item.words} لغت
                          </p>
                          <h3 className="font-de text-[17px] font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {item.name}
                          </h3>
                          <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-2">
                            {item.description}
                          </p>

                          <div className="mt-auto pt-3 flex items-center justify-between gap-2 text-[12px] text-slate-500 dark:text-slate-400">
                            <span>{item.sourceLabel}</span>
                            {typeof item.masteredPct === 'number' && (
                              <span className="font-mono-num font-bold text-slate-800 dark:text-slate-200">
                                {item.masteredPct}%
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {cloudHasMore && (tab === 'all' || tab === 'cloud') && (
        <div className="flex justify-center pt-4">
          <button
            type="button"
            disabled={cloudLoading}
            onClick={onLoadMoreCloud}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] text-[13.5px] font-semibold text-slate-800 dark:text-slate-100 hover:border-indigo-400 cursor-pointer"
          >
            {cloudLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            بارگذاری کتاب‌های بیشتر از ابر
          </button>
        </div>
      )}

      {/* Create Book Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
          onClick={() => setAddOpen(false)}
        >
          <form
            onSubmit={handleCreateSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
                ساخت کتاب جدید
              </h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                autoFocus
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="نام کتاب (مثلاً لغات سفر آلمان)"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[14px] text-slate-900 dark:text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newLevel}
                  onChange={(e) => setNewLevel(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[13.5px] text-slate-900 dark:text-white"
                >
                  {BOOK_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      سطح {l}
                    </option>
                  ))}
                </select>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[13.5px] text-slate-900 dark:text-white"
                >
                  {BOOK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="توضیح کوتاه (اختیاری)..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[13.5px] text-slate-900 dark:text-white"
              />
              <CoverImagePicker
                value={newCoverImage}
                onChange={setNewCoverImage}
                fallbackColor={newColor}
                label="عکس روی جلد کتاب (اختیاری)"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
                  رنگ پیش‌فرض جلد
                </span>
                <ColorSwatchPicker
                  value={newColor}
                  onChange={setNewColor}
                  colors={COVER_COLORS}
                  label="انتخاب رنگ جلد"
                  align="end"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="px-4 py-2 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                ساخت و ورود به کتاب
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
