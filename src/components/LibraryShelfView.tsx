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
  Layers,
  Languages,
  GraduationCap,
  Repeat2,
  FileText,
  ListChecks,
  PlayCircle,
  Upload,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import type { BookData } from '@/types';
import type { CatalogBookMeta } from '@/lib/cloudCatalog';
import { getBookSourceLabel, isDownloadedBook } from '@/lib/bookPermissions';
import type { AddBookExtra } from './LibraryView';
import { CoverImagePicker } from './CoverImagePicker';
import { ColorSwatchPicker } from './ColorSwatchPicker';
import { BookCoverThumb } from './BookCoverThumb';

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
  grammar: number;
  verbs: number;
  reading: number;
  exercises: number;
  media: number;
  studiedWords: number;
  masteredWords: number;
  inProgressWords: number;
  startedLessons: number;
  studiedPct?: number;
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
  onDeletePublicBook?: (meta: CatalogBookMeta) => Promise<void>;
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
  onDeletePublicBook,
}) => {
  const [tab, setTab] = useState<FilterTab>(initialTab || 'all');
  const [search, setSearch] = useState('');
  const [expandedLevels, setExpandedLevels] = useState<Record<string, boolean>>({});
  const [offsets, setOffsets] = useState<Record<string, number>>({});
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CatalogBookMeta | null>(null);
  const [deletingPublic, setDeletingPublic] = useState(false);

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
      const isStudiedWord = (w: { status?: string; srs?: { correctCount?: number; wrongCount?: number } }) =>
        w.status !== 'new' || (w.srs?.correctCount || 0) + (w.srs?.wrongCount || 0) > 0;

      const masteredWords = allWords.filter((w) => w.status === 'mastered').length;
      const studiedWords = allWords.filter(isStudiedWord).length;
      const inProgressWords = Math.max(0, studiedWords - masteredWords);
      const startedLessons = b.lessons.filter((l) => (l.words || []).some(isStudiedWord)).length;

      const grammar = b.lessons.reduce((sum, l) => sum + (l.grammar?.length || 0), 0);
      const verbs = b.lessons.reduce((sum, l) => sum + (l.verbs?.length || 0), 0);
      const reading = b.lessons.reduce(
        (sum, l) =>
          sum +
          (l.stories?.length || 0) +
          (l.dialogues?.length || 0) +
          (l.chats?.length || 0) +
          (l.letters?.length || 0),
        0
      );
      const exercises = b.lessons.reduce(
        (sum, l) => sum + (l.exercises?.length || 0) + (l.quiz?.questions?.length || 0),
        0
      );
      const media = b.lessons.reduce(
        (sum, l) => sum + (l.videos?.length || 0) + (l.audioCollections?.length || 0),
        0
      );

      const masteredPct = allWords.length ? Math.round((masteredWords / allWords.length) * 100) : 0;
      const studiedPct = allWords.length ? Math.round((studiedWords / allWords.length) * 100) : 0;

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
        grammar,
        verbs,
        reading,
        exercises,
        media,
        studiedWords,
        masteredWords,
        inProgressWords,
        startedLessons,
        studiedPct,
        masteredPct,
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
        grammar: 0,
        verbs: 0,
        reading: 0,
        exercises: 0,
        media: 0,
        studiedWords: 0,
        masteredWords: 0,
        inProgressWords: 0,
        startedLessons: 0,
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

  const handleConfirmDeletePublic = async () => {
    if (!deleteTarget || !onDeletePublicBook) return;
    setDeletingPublic(true);
    try {
      await onDeletePublicBook(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setDeletingPublic(false);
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
    <div className="space-y-5 pb-8">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 pb-4 border-b border-slate-200/80 dark:border-slate-800">
        <div className="space-y-1 min-w-0">
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <h1 className="text-[22px] sm:text-[26px] font-extrabold tracking-tight text-slate-900 dark:text-white">
              کتابخانه سطح‌بندی‌شده
            </h1>
            <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {items.length} کتاب
            </span>
          </div>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed">
            انتخاب و شروع مطالعه بر اساس سطح A1 تا C2
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              if (!isAdmin && !hasActiveSubscription) {
                onRequireSubscription('ساخت کتاب شخصی جدید مخصوص مشترکین ویژه JD Deutsch است.');
                return;
              }
              setAddOpen(true);
            }}
            className="h-10 px-4 inline-flex items-center justify-center gap-1.5 rounded-xl text-[13px] font-semibold bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>ساخت کتاب جدید</span>
          </button>
          <button
            type="button"
            onClick={onOpenJsonStudio}
            className="h-10 px-4 inline-flex items-center justify-center gap-1.5 rounded-xl text-[13px] font-semibold border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#11172a] hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 shrink-0 opacity-80" />
            <span>ورود از JSON</span>
          </button>
        </div>
      </header>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 h-10 rounded-xl bg-slate-100 dark:bg-[#11172a] border border-slate-200/70 dark:border-slate-800 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'همه' },
              { id: 'mine', label: 'من' },
              { id: 'downloaded', label: 'دانلودها' },
              { id: 'cloud', label: 'عمومی' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-full px-2.5 sm:px-3.5 rounded-lg text-[12px] sm:text-[12.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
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

      {/* Level Shelves (compact bookstore grid, up to 6 initially with carousel + Expand All) */}
      {groupedByLevel.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-12 text-center space-y-2 text-slate-500 dark:text-slate-400">
          <BookOpen className="w-7 h-7 mx-auto opacity-50" />
          <p className="text-[14.5px] font-semibold text-slate-700 dark:text-slate-200">
            کتابی در این بخش پیدا نشد
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByLevel.map(({ level, books: levelBooks }) => {
            const pageSize = 6;
            const isExpanded = Boolean(expandedLevels[level]);
            const offset = offsets[level] || 0;
            const maxOffset = Math.max(0, levelBooks.length - pageSize);
            const visibleBooks = isExpanded
              ? levelBooks
              : levelBooks.slice(offset, offset + pageSize);
            const hasMore = levelBooks.length > pageSize;

            return (
              <section key={level} className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="text-[17px] sm:text-[18.5px] font-extrabold text-slate-900 dark:text-white">
                      {level === 'Other' ? 'سایر کتاب‌ها' : `سطح ${level}`}
                    </h2>
                    <span className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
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
                                [level]: Math.max(0, (p[level] || 0) - pageSize),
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
                                [level]: Math.min(maxOffset, (p[level] || 0) + pageSize),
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
                        className="text-[12.5px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        {isExpanded ? 'نمایش خلاصه' : `همه (${levelBooks.length})`}
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
                  {visibleBooks.map((item) => {
                    const isOpening = Boolean(item.cloudMeta && openingId === item.cloudMeta.id);
                    const hasProgress = typeof item.studiedPct === 'number';
                    const masteredPct = item.masteredPct ?? 0;
                    const studiedPct = item.studiedPct ?? 0;
                    const inProgressPct = Math.max(0, studiedPct - masteredPct);

                    const contentStats = [
                      { icon: Layers, label: `${item.lessons} درس`, show: true },
                      { icon: Languages, label: `${item.words} لغت`, show: true },
                      { icon: GraduationCap, label: `${item.grammar} گرامر`, show: item.grammar > 0 },
                      { icon: Repeat2, label: `${item.verbs} فعل`, show: item.verbs > 0 },
                      { icon: FileText, label: `${item.reading} متن`, show: item.reading > 0 },
                      { icon: ListChecks, label: `${item.exercises} تمرین`, show: item.exercises > 0 },
                      { icon: PlayCircle, label: `${item.media} رسانه`, show: item.media > 0 },
                    ].filter((s) => s.show);

                    const canAdminDeletePublic = Boolean(
                      isAdmin && item.cloudMeta && onDeletePublicBook
                    );

                    return (
                      <div
                        key={item.key}
                        className="group relative rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#11172a] hover:border-indigo-500/60 hover:shadow-md hover:shadow-indigo-950/10 overflow-hidden transition-all flex flex-col"
                      >
                        <button
                          type="button"
                          disabled={isOpening}
                          onClick={() => void handleCardClick(item)}
                          className="w-full h-full text-right cursor-pointer flex flex-col disabled:opacity-70"
                        >
                          <BookCoverThumb
                            name={item.name}
                            level={item.level}
                            coverImage={item.coverImage}
                            coverColor={item.coverColor}
                            className="aspect-[4/3] w-full"
                          />

                          <div className="p-2 space-y-1 flex-1 flex flex-col">
                            {/* Title */}
                            <div className="flex items-center justify-between gap-1">
                              <h3 className="font-de text-[12.5px] sm:text-[13px] font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                                <bdi dir="auto">{item.name}</bdi>
                              </h3>
                              {isOpening ? (
                                <Loader2 className="w-3 h-3 animate-spin text-indigo-500 shrink-0" />
                              ) : item.isLockedDownloaded ? (
                                <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                              ) : null}
                            </div>

                            {/* Compact inline content breakdown */}
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums leading-tight">
                              {contentStats.map(({ icon: Icon, label }) => (
                                <span key={label} className="inline-flex items-center gap-0.5 whitespace-nowrap">
                                  <Icon className="w-2.5 h-2.5 text-indigo-500/75 dark:text-indigo-400/75 shrink-0" />
                                  {label}
                                </span>
                              ))}
                            </div>

                            {/* Compact dual-segment study progress + footer */}
                            <div className="mt-auto pt-1 space-y-1">
                              {hasProgress && (
                                <div className="h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                                  {masteredPct > 0 && (
                                    <div
                                      className="h-full bg-emerald-500 transition-all duration-300"
                                      style={{ width: `${masteredPct}%` }}
                                    />
                                  )}
                                  {inProgressPct > 0 && (
                                    <div
                                      className="h-full bg-indigo-500 transition-all duration-300"
                                      style={{ width: `${inProgressPct}%` }}
                                    />
                                  )}
                                </div>
                              )}

                              <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                                {hasProgress ? (
                                  <>
                                    <span className="truncate">
                                      {item.studiedWords > 0
                                        ? `${item.studiedWords}/${item.words} (${item.masteredWords} مسلط)`
                                        : item.tierText || item.sourceLabel}
                                    </span>
                                    <span className="font-mono-num font-bold text-slate-800 dark:text-slate-100 shrink-0">
                                      {studiedPct}%
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <span className="truncate">
                                      {item.tierText ? item.tierText : item.sourceLabel}
                                    </span>
                                    {item.cloudMeta && !item.isCloudOnly && (
                                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">
                                        دارید
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </button>

                        {canAdminDeletePublic && item.cloudMeta && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(item.cloudMeta || null);
                            }}
                            className="absolute top-1.5 left-1.5 z-10 w-7 h-7 rounded-lg bg-slate-950/70 hover:bg-rose-600 text-white backdrop-blur-xs flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                            title="حذف از کتابخانه عمومی (مدیر)"
                            aria-label="حذف از کتابخانه عمومی"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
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
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] p-5 sm:p-6 space-y-4 shadow-2xl"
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

      {/* Admin Public Catalog Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
          onClick={() => !deletingPublic && setDeleteTarget(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <BookCoverThumb
                name={deleteTarget.name}
                level={deleteTarget.level}
                coverImage={deleteTarget.coverImage}
                coverColor={deleteTarget.coverColor || '#3b5bdb'}
                compact
                className="w-14 h-16 rounded-xl"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="text-[15.5px] font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>حذف از کتابخانه عمومی</span>
                </h3>
                <p className="font-de text-[13.5px] font-bold text-slate-800 dark:text-slate-100 truncate">
                  <bdi dir="auto">{deleteTarget.name}</bdi>
                </p>
                <p className="text-[12px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  این کتاب <strong>فقط از کتابخانه عمومی</strong> حذف می‌شود. نسخه شخصی و خصوصی نویسنده در کتابخانه خودش کاملاً سالم باقی می‌ماند.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={deletingPublic}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-[12.5px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={deletingPublic}
                onClick={() => void handleConfirmDeletePublic()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
              >
                {deletingPublic ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>بله، از عمومی حذف شود</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
