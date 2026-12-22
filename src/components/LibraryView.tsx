'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Library,
  BookOpen,
  Plus,
  Trash2,
  FileJson,
  ArrowLeft,
  ArrowRight,
  Check,
  Languages,
  MessageSquare,
  GraduationCap,
  Sparkles,
  X,
  Search,
  Cloud,
  Download,
  Loader2,
  UploadCloud,
  Pencil,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  User,
  Tag,
  AlertTriangle,
  FolderOpen,
  Crown,
  ShoppingBag,
  ShieldCheck,
} from 'lucide-react';
import type { ActiveRoute, BookAccessTier, BookData, CustomFolder } from '../types';
import type { CatalogBookMeta } from '@/lib/cloudCatalog';
import { BookReviewsSection } from './BookReviewsSection';
import { PublishTermsSection } from './PublishTermsSection';
import { canExportBookJson, canPublishBook, DOWNLOADED_LOCK_NOTICE } from '@/lib/bookPermissions';
import { CoverImagePicker } from './CoverImagePicker';
import { ColorSwatchPicker } from './ColorSwatchPicker';

export interface AddBookExtra {
  category?: string;
  author?: string;
  coverColor?: string;
  coverImage?: string;
}

interface LibraryViewProps {
  books: BookData[];
  folders?: CustomFolder[];
  cloudBooks: CatalogBookMeta[];
  cloudHasMore: boolean;
  cloudLoading: boolean;
  activeBookId: string | null;
  activeLessonId: string | null;
  isAdmin?: boolean;
  hasActiveSubscription?: boolean;
  userUid?: string | null;
  userDisplayName?: string;
  initialTab?: 'all' | 'mine' | 'downloaded' | 'cloud';
  initialBookId?: string | null;
  initialShowAddBook?: boolean;
  onClearInitialHints?: () => void;
  onSelectLesson: (bookId: string, lessonId: string, routeHint?: ActiveRoute) => void;
  onAddBook: (name: string, level: string, description: string, extra?: AddBookExtra) => string | void;
  onUpdateBook?: (bookId: string, patch: Partial<BookData>) => void;
  onDeleteBook: (bookId: string) => void;
  onAddLesson: (bookId: string, title: string) => void;
  onRenameLesson?: (bookId: string, lessonId: string, title: string) => void;
  onDeleteLesson: (bookId: string, lessonId: string) => void;
  onOpenJsonStudio: () => void;
  onLoadMoreCloud: () => void;
  onOpenCloudBook: (meta: CatalogBookMeta) => Promise<void>;
  onPublishBook?: (
    book: BookData,
    opts: {
      category: string;
      accessTier: BookAccessTier;
      priceToman: number;
      isOfficial: boolean;
      termsAccepted?: boolean;
    }
  ) => Promise<void>;
  onRequireSubscription?: (reason: string) => void;
  onRequirePaidBook?: (meta: CatalogBookMeta) => void;
  onRequireSignIn?: () => void;
  onNotify?: (msg: string) => void;
}

const BOOK_LEVELS = ['A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2', 'B2', 'C1', 'C2'];

const BOOK_CATEGORIES = [
  'کتاب درسی',
  'داستان و رمان',
  'آزمون و گرامر',
  'لغت تخصصی',
  'مکالمه و سفر',
  'عمومی',
];

const COVER_COLORS = [
  '#4f46e5',
  '#0284c7',
  '#059669',
  '#e11d48',
  '#7c3aed',
  '#d97706',
  '#0f766e',
  '#334155',
];

const PAGE_SIZE_OPTIONS = [12, 24] as const;

type LibraryTab = 'all' | 'mine' | 'downloaded' | 'cloud';
type SortMode = 'newest' | 'name' | 'words' | 'progress';

function getSourceMeta(book: BookData): { label: string; className: string } {
  switch (book.source) {
    case 'created':
      return {
        label: 'ساخته‌شده توسط شما',
        className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
      };
    case 'imported':
      return {
        label: 'واردشده از JSON',
        className: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25',
      };
    case 'downloaded':
      return {
        label: 'دانلود‌شده از ابر',
        className: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
      };
    default:
      return {
        label: 'کتاب پایه',
        className: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
      };
  }
}

function getBookStats(book: BookData) {
  const words = book.lessons.flatMap((l) => l.words || []);
  const mastered = words.filter((w) => w.status === 'mastered').length;
  const pct = words.length ? Math.round((mastered / words.length) * 100) : 0;
  const reading = book.lessons.reduce(
    (s, l) =>
      s +
      (l.stories?.length || 0) +
      (l.dialogues?.length || 0) +
      (l.chats?.length || 0) +
      (l.letters?.length || 0),
    0
  );
  const grammar = book.lessons.reduce((s, l) => s + (l.grammar?.length || 0), 0);
  const verbs = book.lessons.reduce((s, l) => s + (l.verbs?.length || 0), 0);
  return { totalWords: words.length, mastered, pct, reading, grammar, verbs };
}

function downloadBookJson(book: BookData) {
  const blob = new Blob([JSON.stringify(book, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = book.name.replace(/[^\w\u0600-\u06FF-]+/g, '_').slice(0, 60) || 'jd-book';
  a.href = url;
  a.download = `${safeName}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  books,
  folders = [],
  cloudBooks,
  cloudHasMore,
  cloudLoading,
  activeBookId,
  activeLessonId,
  isAdmin = false,
  hasActiveSubscription = false,
  userUid = null,
  userDisplayName,
  initialTab,
  initialBookId,
  initialShowAddBook,
  onClearInitialHints,
  onSelectLesson,
  onAddBook,
  onUpdateBook,
  onDeleteBook,
  onAddLesson,
  onRenameLesson,
  onDeleteLesson,
  onOpenJsonStudio,
  onLoadMoreCloud,
  onOpenCloudBook,
  onPublishBook,
  onRequireSubscription,
  onRequirePaidBook,
  onRequireSignIn,
  onNotify,
}) => {
  const [viewTab, setViewTab] = useState<LibraryTab>(initialTab || 'all');
  const [selectedLocalBookId, setSelectedLocalBookId] = useState<string | null>(
    initialBookId || null
  );
  const [selectedCloudBook, setSelectedCloudBook] = useState<CatalogBookMeta | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(12);

  // Add Book modal
  const [showAddBook, setShowAddBook] = useState(Boolean(initialShowAddBook));
  const [bookName, setBookName] = useState('');
  const [bookLevel, setBookLevel] = useState('A1.2');
  const [bookCategory, setBookCategory] = useState(BOOK_CATEGORIES[0]);
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookDesc, setBookDesc] = useState('');
  const [bookColor, setBookColor] = useState(COVER_COLORS[0]);
  const [bookCoverImage, setBookCoverImage] = useState('');

  // Edit Book modal
  const [editingBook, setEditingBook] = useState(false);
  const [editName, setEditName] = useState('');
  const [editLevel, setEditLevel] = useState('A1.2');
  const [editCategory, setEditCategory] = useState(BOOK_CATEGORIES[0]);
  const [editAuthor, setEditAuthor] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editColor, setEditColor] = useState(COVER_COLORS[0]);

  // Detail view lesson controls
  const [lessonSearch, setLessonSearch] = useState('');
  const [showAddLesson, setShowAddLesson] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [renamingLessonId, setRenamingLessonId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteLessonId, setConfirmDeleteLessonId] = useState<string | null>(null);

  // Delete book modal
  const [deleteBookTarget, setDeleteBookTarget] = useState<BookData | null>(null);

  // Cloud actions & marketplace filters
  const [tierFilter, setTierFilter] = useState<'all' | BookAccessTier>('all');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [publishModalBook, setPublishModalBook] = useState<BookData | null>(null);
  const [pubTier, setPubTier] = useState<BookAccessTier>('free');
  const [pubPrice, setPubPrice] = useState('');
  const [pubOfficial, setPubOfficial] = useState(false);
  const [pubCategory, setPubCategory] = useState(BOOK_CATEGORIES[0]);
  const [pubTermsAccepted, setPubTermsAccepted] = useState(false);

  useEffect(() => {
    if (initialTab) setViewTab(initialTab);
    if (initialBookId) {
      setSelectedLocalBookId(initialBookId);
      setSelectedCloudBook(null);
    }
    if (initialShowAddBook) setShowAddBook(true);
    if (initialTab || initialBookId || initialShowAddBook) {
      onClearInitialHints?.();
    }
  }, [initialTab, initialBookId, initialShowAddBook, onClearInitialHints]);

  // Reset pagination when filters change
  useEffect(() => {
    setPage(1);
  }, [viewTab, searchQuery, levelFilter, categoryFilter, sortMode, pageSize]);

  // Build quick lookup: how many words per lesson are saved in personal folders
  const savedCountByLesson = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const f of folders) {
      for (const item of f.items || []) {
        if (item.type !== 'word') continue;
        const k = `${item.bookId}:${item.lessonId}`;
        if (!map.has(k)) map.set(k, new Set());
        map.get(k)!.add(item.refId || item.de);
      }
    }
    return map;
  }, [folders]);

  const totalLessons = books.reduce((sum, b) => sum + b.lessons.length, 0);
  const totalWords = books.reduce(
    (sum, b) => sum + b.lessons.reduce((ls, l) => ls + (l.words?.length || 0), 0),
    0
  );
  const mineCount = books.filter((b) => b.source === 'created' || b.source === 'imported').length;
  const downloadedCount = books.filter(
    (b) => !b.source || b.source === 'downloaded' || b.source === 'default'
  ).length;

  const availableCategories = useMemo(() => {
    const set = new Set<string>(BOOK_CATEGORIES);
    for (const b of books) if (b.category) set.add(b.category);
    for (const cb of cloudBooks) if (cb.category) set.add(cb.category);
    return Array.from(set);
  }, [books, cloudBooks]);

  const filteredLocalBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = books.filter((b) => {
      if (viewTab === 'mine' && b.source !== 'created' && b.source !== 'imported') return false;
      if (
        viewTab === 'downloaded' &&
        b.source &&
        b.source !== 'downloaded' &&
        b.source !== 'default'
      ) {
        return false;
      }
      if (levelFilter !== 'all' && b.level !== levelFilter) return false;
      if (categoryFilter !== 'all' && (b.category || 'کتاب درسی') !== categoryFilter) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        (b.description || '').toLowerCase().includes(q) ||
        (b.author || '').toLowerCase().includes(q) ||
        (b.category || '').toLowerCase().includes(q) ||
        b.level.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'name') return a.name.localeCompare(b.name, 'de');
      if (sortMode === 'words') return getBookStats(b).totalWords - getBookStats(a).totalWords;
      if (sortMode === 'progress') return getBookStats(b).pct - getBookStats(a).pct;
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
  }, [books, viewTab, searchQuery, levelFilter, categoryFilter, sortMode]);

  const filteredCloudBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = cloudBooks.filter((b) => {
      if (tierFilter !== 'all' && b.accessTier !== tierFilter) return false;
      if (levelFilter !== 'all' && b.level !== levelFilter) return false;
      if (categoryFilter !== 'all' && (b.category || 'کتاب درسی') !== categoryFilter) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        (b.description || '').toLowerCase().includes(q) ||
        (b.authorName || '').toLowerCase().includes(q) ||
        (b.category || '').toLowerCase().includes(q) ||
        b.level.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortMode === 'name') return a.name.localeCompare(b.name, 'de');
      if (sortMode === 'words') return b.wordCount - a.wordCount;
      return 0;
    });
  }, [cloudBooks, tierFilter, searchQuery, levelFilter, categoryFilter, sortMode]);

  const totalLocalPages = Math.max(1, Math.ceil(filteredLocalBooks.length / pageSize));
  const safePage = Math.min(page, totalLocalPages);
  const pagedLocalBooks = filteredLocalBooks.slice((safePage - 1) * pageSize, safePage * pageSize);

  const selectedLocalBook = useMemo(
    () => (selectedLocalBookId ? books.find((b) => b.id === selectedLocalBookId) || null : null),
    [books, selectedLocalBookId]
  );

  const openEditBook = (book: BookData) => {
    setEditName(book.name);
    setEditLevel(book.level || 'A1.2');
    setEditCategory(book.category || 'کتاب درسی');
    setEditAuthor(book.author || '');
    setEditDesc(book.description || '');
    setEditColor(book.coverColor || COVER_COLORS[0]);
    setEditingBook(true);
  };

  const handleCreateBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookName.trim()) return;
    const createdId = onAddBook(bookName.trim(), bookLevel.trim() || 'A1.2', bookDesc.trim(), {
      category: bookCategory,
      author: bookAuthor.trim() || undefined,
      coverColor: bookColor,
      coverImage: bookCoverImage.trim() || undefined,
    });
    setBookName('');
    setBookAuthor('');
    setBookDesc('');
    setBookCoverImage('');
    setShowAddBook(false);
    if (typeof createdId === 'string' && createdId) {
      setSelectedLocalBookId(createdId);
      setSelectedCloudBook(null);
    }
  };

  const handleSaveBookEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLocalBook || !editName.trim() || !onUpdateBook) return;
    onUpdateBook(selectedLocalBook.id, {
      name: editName.trim(),
      level: editLevel,
      category: editCategory,
      author: editAuthor.trim() || undefined,
      description: editDesc.trim() || undefined,
      coverColor: editColor,
      updatedAt: Date.now(),
    });
    setEditingBook(false);
  };

  const handleCreateLesson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLocalBook || !newLessonTitle.trim()) return;
    onAddLesson(selectedLocalBook.id, newLessonTitle.trim());
    setNewLessonTitle('');
    setShowAddLesson(false);
  };

  const handleConfirmRenameLesson = (lessonId: string) => {
    if (!selectedLocalBook || !renameDraft.trim() || !onRenameLesson) return;
    onRenameLesson(selectedLocalBook.id, lessonId, renameDraft.trim());
    setRenamingLessonId(null);
    setRenameDraft('');
  };

  const openPublishModal = (book: BookData) => {
    if (!userUid) {
      onRequireSignIn?.();
      return;
    }
    setPublishModalBook(book);
    setPubCategory(book.category || BOOK_CATEGORIES[0]);
    setPubTier(isAdmin ? book.accessTier || 'subscription' : 'free');
    setPubPrice(book.priceToman ? String(book.priceToman) : '');
    setPubOfficial(Boolean(isAdmin));
    setPubTermsAccepted(false);
  };

  const handleConfirmPublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publishModalBook || !onPublishBook) return;
    if (!isAdmin && !pubTermsAccepted) {
      onNotify?.('لطفاً ابتدا شرایط و ضوابط انتشار را مطالعه و تأیید کنید.');
      return;
    }
    setPublishingId(publishModalBook.id);
    try {
      await onPublishBook(publishModalBook, {
        category: pubCategory,
        accessTier: !isAdmin && pubTier === 'subscription' ? 'free' : pubTier,
        priceToman: pubTier === 'paid' ? Math.max(0, Math.floor(Number(pubPrice) || 0)) : 0,
        isOfficial: Boolean(isAdmin && pubOfficial),
        termsAccepted: isAdmin ? true : pubTermsAccepted,
      });
      setPublishModalBook(null);
      setPubTermsAccepted(false);
    } finally {
      setPublishingId(null);
    }
  };

  const handleCloudBookDownload = async (cb: CatalogBookMeta) => {
    if (cb.accessTier === 'subscription' && !hasActiveSubscription && !isAdmin) {
      onRequireSubscription?.(
        `کتاب «${cb.name}» مخصوص مشترکین ویژه است. کتاب‌های آزاد و رایگان همیشه برای همه در دسترس هستند.`
      );
      return;
    }
    if (cb.accessTier === 'paid' && !isAdmin && cb.authorUid !== userUid) {
      onRequirePaidBook?.(cb);
      return;
    }
    setDownloadingId(cb.id);
    try {
      await onOpenCloudBook(cb);
      setSelectedCloudBook(null);
    } finally {
      setDownloadingId(null);
    }
  };

  // ==================== LEVEL 2: LOCAL BOOK DETAIL VIEW ====================
  if (selectedLocalBook) {
    const stats = getBookStats(selectedLocalBook);
    const sourceMeta = getSourceMeta(selectedLocalBook);
    const isActiveBook = selectedLocalBook.id === activeBookId;
    const coverHex = selectedLocalBook.coverColor || '#4f46e5';
    const filteredLessons = selectedLocalBook.lessons.filter((l) =>
      lessonSearch.trim() ? l.title.toLowerCase().includes(lessonSearch.trim().toLowerCase()) : true
    );
    const isPublished = cloudBooks.some(
      (cb) => cb.id === selectedLocalBook.id || cb.id === selectedLocalBook.cloudBookId
    );

    return (
      <div className="space-y-6">
        {/* Back Breadcrumb */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setSelectedLocalBookId(null);
              setLessonSearch('');
              setShowAddLesson(false);
              setEditingBook(false);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[13px] font-bold border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            بازگشت به کتابخانه
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            {onPublishBook && canPublishBook(selectedLocalBook, isAdmin) && (
              <button
                type="button"
                disabled={publishingId === selectedLocalBook.id}
                onClick={() => openPublishModal(selectedLocalBook)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[12.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm cursor-pointer disabled:opacity-50"
              >
                {publishingId === selectedLocalBook.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UploadCloud className="w-4 h-4" />
                )}
                {isPublished ? 'مدیریت انتشار / قیمت' : 'انتشار در مارکت‌پلیس (رایگان / فروشی)'}
              </button>
            )}
            {canExportBookJson(selectedLocalBook, isAdmin) ? (
              <button
                type="button"
                onClick={() => downloadBookJson(selectedLocalBook)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                خروجی JSON
              </button>
            ) : (
              <span className="text-[12px] text-slate-500 dark:text-slate-400">
                {DOWNLOADED_LOCK_NOTICE}
              </span>
            )}
            {onUpdateBook && (
              <button
                type="button"
                onClick={() => openEditBook(selectedLocalBook)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                ویرایش اطلاعات
              </button>
            )}
            {books.length > 1 && (
              <button
                type="button"
                onClick={() => setDeleteBookTarget(selectedLocalBook)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border border-rose-500/30 bg-rose-500/8 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف کتاب
              </button>
            )}
          </div>
        </div>

        {/* Book Hero Card */}
        <section
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl text-white p-4 sm:p-8 shadow-xl"
          style={{
            background: `linear-gradient(135deg, ${coverHex} 0%, #0f172a 100%)`,
          }}
        >
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-5 min-w-0">
              {selectedLocalBook.coverImage ? (
                <img
                  src={selectedLocalBook.coverImage}
                  alt={selectedLocalBook.name}
                  className="w-24 h-32 rounded-2xl object-cover border border-white/25 shadow-lg shrink-0"
                />
              ) : (
                <div className="w-20 h-28 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex flex-col items-center justify-center shrink-0 shadow-lg">
                  <BookOpen className="w-8 h-8" />
                  <span className="font-de text-[13px] font-extrabold mt-2">
                    {selectedLocalBook.level}
                  </span>
                </div>
              )}

              <div className="space-y-2 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 backdrop-blur-sm">
                    {selectedLocalBook.category || 'کتاب درسی'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-black/25">
                    {sourceMeta.label}
                  </span>
                  {isActiveBook && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/25 text-emerald-100">
                      کتاب فعال
                    </span>
                  )}
                  {isPublished && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-400/25 text-sky-100">
                      منتشرشده در ابر
                    </span>
                  )}
                </div>

                <h1 className="font-de text-[26px] sm:text-[32px] font-extrabold leading-tight">
                  {selectedLocalBook.name}
                </h1>

                {selectedLocalBook.author && (
                  <p className="text-[13px] text-white/80 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    نویسنده / ناشر: {selectedLocalBook.author}
                  </p>
                )}

                {selectedLocalBook.description && (
                  <p className="text-[13.5px] text-white/85 max-w-2xl leading-relaxed">
                    {selectedLocalBook.description}
                  </p>
                )}
              </div>
            </div>

            {/* Mastery Block */}
            <div className="bg-black/25 backdrop-blur-md border border-white/15 rounded-2xl p-4 w-full sm:w-64 shrink-0 space-y-2.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-white/80">پیشرفت تسلط</span>
                <span className="font-mono-num text-[18px] font-extrabold">{stats.pct}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-300 transition-all duration-300"
                  style={{ width: `${stats.pct}%` }}
                />
              </div>
              <p className="text-[12px] text-white/75 tabular-nums">
                {stats.mastered} از {stats.totalWords} لغت مسلط شده
              </p>
            </div>
          </div>

          {/* Stats Strip */}
          <div className="relative z-10 mt-6 pt-5 border-t border-white/15 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 sm:gap-3">
            {[
              { label: 'درس‌ها', value: selectedLocalBook.lessons.length, icon: FolderOpen },
              { label: 'لغات', value: stats.totalWords, icon: Languages },
              { label: 'متون و چت', value: stats.reading, icon: MessageSquare },
              { label: 'نکات گرامر', value: stats.grammar, icon: GraduationCap },
              { label: 'افعال', value: stats.verbs, icon: Sparkles },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.label}
                  className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/10 px-3.5 py-2.5 flex items-center gap-2.5"
                >
                  <Icon className="w-4 h-4 text-white/80 shrink-0" />
                  <div>
                    <p className="font-mono-num text-[16px] font-extrabold leading-none">
                      {s.value}
                    </p>
                    <p className="text-[11px] text-white/70 mt-1">{s.label}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Edit Book Inline Form */}
        {editingBook && (
          <form
            onSubmit={handleSaveBookEdit}
            className="rounded-2xl sm:rounded-3xl border border-indigo-500/40 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3 sm:space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
                ویرایش اطلاعات کتاب
              </h2>
              <button
                type="button"
                onClick={() => setEditingBook(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="نام کتاب"
                className="lg:col-span-2 px-3.5 py-2.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
                required
              />
              <select
                value={editLevel}
                onChange={(e) => setEditLevel(e.target.value)}
                className="px-3 py-2.5 rounded-xl text-[13.5px] font-de border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
              >
                {BOOK_LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
              <select
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                className="px-3 py-2.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
              >
                {availableCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={editAuthor}
                onChange={(e) => setEditAuthor(e.target.value)}
                placeholder="نویسنده یا ناشر (اختیاری)"
                className="px-3.5 py-2.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
              />
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]">
                <span className="text-[12px] text-slate-500 shrink-0">رنگ جلد:</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {COVER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEditColor(c)}
                      className={`w-6 h-6 rounded-full cursor-pointer border-2 transition-transform ${
                        editColor === c
                          ? 'border-slate-900 dark:border-white scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
            <textarea
              rows={2}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              placeholder="توضیحات کتاب..."
              className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingBook(false)}
                className="px-4 py-2 rounded-xl text-[13px] text-slate-500 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                ذخیره تغییرات
              </button>
            </div>
          </form>
        )}

        {/* Lessons Management Section */}
        <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-3.5 sm:p-6 space-y-3.5 sm:space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-extrabold text-slate-900 dark:text-white">
                فهرست درس‌ها ({selectedLocalBook.lessons.length})
              </h2>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                هر درس را باز کنید، لغاتش را در پوشه‌های شخصی دسته‌بندی کنید یا درس جدید بسازید.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lessonSearch}
                  onChange={(e) => setLessonSearch(e.target.value)}
                  placeholder="جستجو در درس‌ها..."
                  className="pr-9 pl-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white w-48 sm:w-56"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddLesson((v) => !v);
                  setNewLessonTitle('');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                {showAddLesson ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                افزودن درس جدید
              </button>
            </div>
          </div>

          {showAddLesson && (
            <form
              onSubmit={handleCreateLesson}
              className="rounded-2xl border border-indigo-500/35 bg-indigo-500/5 p-4 flex flex-wrap items-center gap-2.5"
            >
              <input
                type="text"
                autoFocus
                value={newLessonTitle}
                onChange={(e) => setNewLessonTitle(e.target.value)}
                placeholder="نام درس جدید (مثلاً Lektion 14 - Reisen)"
                className="flex-1 min-w-0 basis-52 px-3.5 py-2.5 rounded-xl text-[13.5px] font-de border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1224] text-slate-900 dark:text-white"
                required
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                ثبت درس
              </button>
              <button
                type="button"
                onClick={() => setShowAddLesson(false)}
                className="px-3 py-2 text-[12.5px] text-slate-500 cursor-pointer"
              >
                انصراف
              </button>
            </form>
          )}

          {filteredLessons.length === 0 ? (
            <div className="py-10 text-center text-[13.5px] text-slate-500">
              درسی مطابق جستجوی شما پیدا نشد.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredLessons.map((l, idx) => {
                const isCurrent = isActiveBook && l.id === activeLessonId;
                const lWords = l.words || [];
                const lMastered = lWords.filter((w) => w.status === 'mastered').length;
                const lPct = lWords.length ? Math.round((lMastered / lWords.length) * 100) : 0;
                const lReading =
                  (l.stories?.length || 0) +
                  (l.dialogues?.length || 0) +
                  (l.chats?.length || 0) +
                  (l.letters?.length || 0);
                const folderSavedCount =
                  savedCountByLesson.get(`${selectedLocalBook.id}:${l.id}`)?.size || 0;

                return (
                  <div
                    key={l.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-all ${
                      isCurrent
                        ? 'border-indigo-500 bg-indigo-500/8 dark:bg-indigo-500/12 ring-1 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1224]'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        {renamingLessonId === l.id ? (
                          <div className="flex-1 flex items-center gap-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleConfirmRenameLesson(l.id);
                                if (e.key === 'Escape') setRenamingLessonId(null);
                              }}
                              className="flex-1 px-2.5 py-1 rounded-lg text-[13px] font-de border border-indigo-400 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleConfirmRenameLesson(l.id)}
                              className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingLessonId(null)}
                              className="p-1.5 rounded-lg text-slate-400 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="min-w-0">
                              <span className="text-[10.5px] font-mono-num text-slate-400">
                                درس {idx + 1}
                              </span>
                              <h3 className="font-de text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                                {l.title}
                              </h3>
                            </div>
                            {isCurrent && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-indigo-600 text-white shrink-0">
                                <Check className="w-3 h-3" />
                                فعال
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {lWords.length} لغت · {lReading} متن · {l.grammar?.length || 0} گرامر ·{' '}
                        {l.verbs?.length || 0} فعل
                      </p>

                      {folderSavedCount > 0 && (
                        <p className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                          <Bookmark className="w-3 h-3" />
                          {folderSavedCount} لغت در پوشه‌های شخصی
                        </p>
                      )}

                      <div className="space-y-1">
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${lPct}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {lMastered} از {lWords.length} مسلط ({lPct}%)
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200/70 dark:border-slate-800/80">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectLesson(selectedLocalBook.id, l.id, 'overview')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-bold cursor-pointer ${
                            isCurrent
                              ? 'bg-indigo-600 text-white'
                              : 'bg-white dark:bg-[#131a30] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-indigo-400'
                          }`}
                        >
                          {isCurrent ? 'مطالعه درس' : 'باز کردن'}
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectLesson(selectedLocalBook.id, l.id, 'words')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-600 dark:text-slate-300 hover:border-indigo-400 cursor-pointer"
                          title="مشاهده و پوشه‌بندی لغات درس"
                        >
                          <Languages className="w-3.5 h-3.5" />
                          لغات
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        {onRenameLesson && renamingLessonId !== l.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingLessonId(l.id);
                              setRenameDraft(l.title);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-500 cursor-pointer"
                            title="تغییر نام درس"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {selectedLocalBook.lessons.length > 1 &&
                          (confirmDeleteLessonId === l.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteLesson(selectedLocalBook.id, l.id);
                                  setConfirmDeleteLessonId(null);
                                }}
                                className="px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-600 text-white cursor-pointer"
                              >
                                حذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteLessonId(null)}
                                className="px-1.5 py-1 text-[11px] text-slate-500 cursor-pointer"
                              >
                                لغو
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteLessonId(l.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                              title="حذف درس"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Delete Book Confirmation Modal */}
        {deleteBookTarget && (
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setDeleteBookTarget(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full max-w-md rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-[16px] font-extrabold text-slate-900 dark:text-white">
                    حذف کتاب «{deleteBookTarget.name}»
                  </h3>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    تمام {deleteBookTarget.lessons.length} درس این کتاب از کتابخانه محلی شما حذف می‌شود. لغاتی که قبلاً در پوشه‌های شخصی کپی کرده‌اید همچنان محفوظ می‌مانند.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteBookTarget(null)}
                  className="px-4 py-2 rounded-xl text-[13px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteBook(deleteBookTarget.id);
                    setDeleteBookTarget(null);
                    setSelectedLocalBookId(null);
                  }}
                  className="px-5 py-2 rounded-xl text-[13px] font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                >
                  حذف قطعی کتاب
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Reviews for published local book */}
        {isPublished && (
          <BookReviewsSection
            bookId={selectedLocalBook.cloudBookId || selectedLocalBook.id}
            bookName={selectedLocalBook.name}
            userUid={userUid}
            userDisplayName={userDisplayName}
            isAdmin={isAdmin}
            onRequireSignIn={onRequireSignIn}
            onNotify={onNotify}
          />
        )}

        {/* Creator / Admin Publish Modal */}
        {publishModalBook && (
          <div
            className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-xs"
            onClick={() => setPublishModalBook(null)}
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleConfirmPublish}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-extrabold text-slate-900 dark:text-white">
                  انتشار «{publishModalBook.name}»
                </h3>
                <button
                  type="button"
                  onClick={() => setPublishModalBook(null)}
                  className="p-1.5 text-slate-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                کتاب خود را رایگان برای همه یا به‌صورت فروشی در مارکت‌پلیس JD Deutsch منتشر کنید.
              </p>

              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-[12px] font-bold text-slate-700 dark:text-slate-200">
                    دسته‌بندی
                  </span>
                  <select
                    value={pubCategory}
                    onChange={(e) => setPubCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                  >
                    {availableCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[12px] font-bold text-slate-700 dark:text-slate-200">
                    نوع دسترسی در مارکت‌پلیس
                  </span>
                  <select
                    value={pubTier}
                    onChange={(e) => setPubTier(e.target.value as BookAccessTier)}
                    className="w-full px-3 py-2 rounded-xl text-[13px] font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                  >
                    <option value="free">رایگان عمومی (آزاد برای همه)</option>
                    {isAdmin && (
                      <option value="subscription">ویژه اشتراک (مخصوص مشترکین)</option>
                    )}
                    <option value="paid">فروشی (تعیین قیمت)</option>
                  </select>
                </label>

                {pubTier === 'paid' && (
                  <label className="block space-y-1">
                    <span className="text-[12px] font-bold text-slate-700 dark:text-slate-200">
                      قیمت پیشنهادی (تومان)
                    </span>
                    <input
                      type="number"
                      min={1000}
                      value={pubPrice}
                      onChange={(e) => setPubPrice(e.target.value)}
                      placeholder="مثلاً 120000"
                      className="w-full px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                      required
                    />
                  </label>
                )}

                {isAdmin && (
                  <label className="flex items-center gap-2 text-[12.5px] font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pubOfficial}
                      onChange={(e) => setPubOfficial(e.target.checked)}
                    />
                    انتشار با نشان «کتاب رسمی JD Deutsch»
                  </label>
                )}

                <PublishTermsSection
                  isAdmin={isAdmin}
                  isPaid={pubTier === 'paid'}
                  priceToman={Number(pubPrice) || 0}
                  termsAccepted={pubTermsAccepted}
                  onTermsAcceptedChange={setPubTermsAccepted}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPublishModalBook(null)}
                  className="px-4 py-2 rounded-xl text-[13px] text-slate-500 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={publishingId === publishModalBook.id || (!isAdmin && !pubTermsAccepted)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-[13px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                >
                  {publishingId === publishModalBook.id && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  {isAdmin ? 'ثبت و انتشار کتاب' : 'ارسال برای بررسی مدیر'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // ==================== LEVEL 2: CLOUD BOOK DETAIL VIEW ====================
  if (selectedCloudBook) {
    const localCopy = books.find(
      (b) => b.cloudBookId === selectedCloudBook.id || b.id === selectedCloudBook.id
    );
    const busy = downloadingId === selectedCloudBook.id;
    const coverHex = selectedCloudBook.coverColor || '#0284c7';

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectedCloudBook(null)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[13px] font-bold border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            بازگشت به کاتالوگ ابری
          </button>
        </div>

        <section
          className="rounded-2xl sm:rounded-3xl text-white p-4 sm:p-8 shadow-xl space-y-4 sm:space-y-6"
          style={{ background: `linear-gradient(135deg, ${coverHex} 0%, #0f172a 100%)` }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-5">
              {selectedCloudBook.coverImage ? (
                <img
                  src={selectedCloudBook.coverImage}
                  alt={selectedCloudBook.name}
                  className="w-24 h-32 rounded-2xl object-cover border border-white/25 shrink-0"
                />
              ) : (
                <div className="w-20 h-28 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex flex-col items-center justify-center shrink-0">
                  <Cloud className="w-8 h-8" />
                  <span className="font-de text-[13px] font-extrabold mt-2">
                    {selectedCloudBook.level}
                  </span>
                </div>
              )}
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20">
                    {selectedCloudBook.accessTier === 'free'
                      ? 'رایگان عمومی'
                      : selectedCloudBook.accessTier === 'subscription'
                      ? 'ویژه اشتراک'
                      : `فروشی${selectedCloudBook.priceToman ? ` · ${selectedCloudBook.priceToman.toLocaleString('fa-IR')} تومان` : ''}`}
                  </span>
                  {selectedCloudBook.isOfficial && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-400/30 text-indigo-50">
                      <ShieldCheck className="w-3 h-3" />
                      کتاب رسمی
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-black/25">
                    {selectedCloudBook.category}
                  </span>
                  {localCopy && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/25 text-emerald-100">
                      موجود در کتابخانه شما
                    </span>
                  )}
                </div>
                <h1 className="font-de text-[24px] sm:text-[32px] font-extrabold">
                  {selectedCloudBook.name}
                </h1>
                {selectedCloudBook.authorName && (
                  <p className="text-[12.5px] text-white/80 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    منتشرشده توسط: {selectedCloudBook.authorName}
                  </p>
                )}
                {selectedCloudBook.description && (
                  <p className="text-[13.5px] sm:text-[14px] text-white/85 max-w-2xl leading-relaxed">
                    {selectedCloudBook.description}
                  </p>
                )}
                <p className="text-[13px] text-white/80 tabular-nums pt-1">
                  {selectedCloudBook.lessonCount} درس · {selectedCloudBook.wordCount} لغت · سطح{' '}
                  {selectedCloudBook.level}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 shrink-0 w-full sm:w-auto sm:min-w-[210px]">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCloudBookDownload(selectedCloudBook)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-[13.5px] font-bold bg-white text-slate-900 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : selectedCloudBook.accessTier === 'paid' && !isAdmin ? (
                  <ShoppingBag className="w-4 h-4 text-violet-600" />
                ) : selectedCloudBook.accessTier === 'subscription' && !hasActiveSubscription ? (
                  <Crown className="w-4 h-4 text-amber-500" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                {selectedCloudBook.accessTier === 'paid' && !isAdmin && selectedCloudBook.authorUid !== userUid
                  ? 'درخواست خرید کتاب'
                  : selectedCloudBook.accessTier === 'subscription' && !hasActiveSubscription && !isAdmin
                  ? 'تهیه اشتراک و دانلود'
                  : localCopy
                  ? 'بروزرسانی و دانلود نسخه جدید'
                  : 'دانلود و افزودن به کتابخانه من'}
              </button>

              {localCopy && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCloudBook(null);
                    setSelectedLocalBookId(localCopy.id);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-[13px] font-semibold bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  مشاهده نسخه محلی ({localCopy.lessons.length} درس)
                </button>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 sm:p-6 text-center space-y-2">
          <p className="text-[13.5px] sm:text-[14px] font-semibold text-slate-800 dark:text-slate-100">
            برای مشاهده و مطالعه تمام {selectedCloudBook.lessonCount} درس و {selectedCloudBook.wordCount} لغت، این کتاب را به کتابخانه شخصی خود اضافه کنید.
          </p>
          <p className="text-[12px] sm:text-[12.5px] text-slate-500 dark:text-slate-400">
            پس از دانلود، بدون اینترنت هم در دسترس است و می‌توانید لغات هر درس را در پوشه‌های شخصی دسته‌بندی کنید.
          </p>
        </section>

        {/* Reviews & Star Ratings */}
        <BookReviewsSection
          bookId={selectedCloudBook.id}
          bookName={selectedCloudBook.name}
          userUid={userUid}
          userDisplayName={userDisplayName}
          isAdmin={isAdmin}
          onRequireSignIn={onRequireSignIn}
          onNotify={onNotify}
        />
      </div>
    );
  }

  // ==================== LEVEL 1: SCALABLE BOOKS GRID ====================
  return (
    <div className="space-y-6">
      {/* Banner Header */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-[#10162d] text-white min-h-[168px] flex flex-col justify-end">
        <img
          src="/images/library_archive_banner_1797689446313.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-[#0b1024]/95 via-[#0f1632]/82 to-[#0b1024]/45" />
        <div className="relative z-10 p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div className="space-y-1">
            <h1 className="text-[24px] font-extrabold text-white flex items-center gap-2.5">
              <Library className="w-6 h-6 text-indigo-300" />
              کتابخانه دسته‌بندی‌شده و کاتالوگ
            </h1>
            <p className="text-[13px] text-slate-200/85 tabular-nums">
              {books.length} کتاب محلی · {cloudBooks.length} کتاب ابری · {totalLessons} درس ·{' '}
              {totalWords} واژه — برای مشاهده درس‌ها روی هر کتاب کلیک کنید
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenJsonStudio}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-semibold bg-white/12 hover:bg-white/22 border border-white/20 text-white cursor-pointer whitespace-nowrap backdrop-blur-sm"
            >
              <FileJson className="w-4 h-4 text-emerald-300" />
              ورود کتاب از JSON
            </button>
            <button
              type="button"
              onClick={() => {
                if (!showAddBook && !hasActiveSubscription && !isAdmin) {
                  onRequireSubscription?.(
                    'ساخت کتاب جدید در حساب شخصی ویژه مشترکین JD Deutsch است. برای دسترسی نامحدود، درخواست اشتراک ثبت کنید.'
                  );
                  return;
                }
                setShowAddBook((v) => !v);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold bg-indigo-500 hover:bg-indigo-400 text-white shadow-md cursor-pointer whitespace-nowrap"
            >
              {showAddBook ? (
                <X className="w-4 h-4" />
              ) : !hasActiveSubscription && !isAdmin ? (
                <Crown className="w-4 h-4 text-amber-300" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              {showAddBook ? 'بستن فرم' : 'ساخت کتاب جدید'}
            </button>
          </div>
        </div>
      </section>

      {/* Add Book Modal / Form */}
      {showAddBook && (
        <form
          onSubmit={handleCreateBook}
          className="rounded-2xl sm:rounded-3xl border border-indigo-500/35 bg-white dark:bg-[#131a30] p-4 sm:p-6 space-y-3 sm:space-y-4 shadow-lg"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-extrabold text-slate-900 dark:text-white">
              ساخت کتاب جدید در کتابخانه شخصی
            </h2>
            <button
              type="button"
              onClick={() => setShowAddBook(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              autoFocus
              value={bookName}
              onChange={(e) => setBookName(e.target.value)}
              placeholder="نام کتاب (مثلاً Schritte Plus A2.1)"
              className="lg:col-span-2 px-3.5 py-2.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
              required
            />
            <select
              value={bookLevel}
              onChange={(e) => setBookLevel(e.target.value)}
              className="px-3 py-2.5 rounded-xl text-[13.5px] font-de border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            >
              {BOOK_LEVELS.map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>
            <select
              value={bookCategory}
              onChange={(e) => setBookCategory(e.target.value)}
              className="px-3 py-2.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            >
              {BOOK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={bookAuthor}
              onChange={(e) => setBookAuthor(e.target.value)}
              placeholder="نام نویسنده یا ناشر (اختیاری)"
              className="px-3.5 py-2.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            />
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]">
              <span className="text-[12px] text-slate-500 shrink-0">رنگ پیش‌فرض جلد:</span>
              <ColorSwatchPicker
                value={bookColor}
                onChange={setBookColor}
                colors={COVER_COLORS}
                size="sm"
                label="رنگ جلد"
              />
            </div>
          </div>

          <CoverImagePicker
            value={bookCoverImage}
            onChange={setBookCoverImage}
            fallbackColor={bookColor}
            label="عکس روی جلد کتاب (اختیاری)"
          />

          <input
            type="text"
            value={bookDesc}
            onChange={(e) => setBookDesc(e.target.value)}
            placeholder="توضیح کوتاه درباره محتوا و هدف کتاب (اختیاری)"
            className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddBook(false)}
              className="px-4 py-2 rounded-xl text-[13px] text-slate-500 cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              ایجاد و باز کردن کتاب
            </button>
          </div>
        </form>
      )}

      {/* Source Tabs + Search + Filters */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-4 space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { id: 'all' as LibraryTab, label: `همه (${books.length})`, icon: BookOpen },
            { id: 'mine' as LibraryTab, label: `کتاب‌های من (${mineCount})`, icon: User },
            {
              id: 'downloaded' as LibraryTab,
              label: `دانلودشده و پایه (${downloadedCount})`,
              icon: Download,
            },
            {
              id: 'cloud' as LibraryTab,
              label: `کاتالوگ ابری (${cloudBooks.length})`,
              icon: Cloud,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = viewTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-bold whitespace-nowrap cursor-pointer shrink-0 transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-[#0d1224] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 hover:border-indigo-400/50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="relative lg:col-span-5">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی نام کتاب، نویسنده، سطح یا دسته‌بندی..."
              className="w-full pr-9 pl-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            />
          </div>
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="lg:col-span-2 px-2.5 py-2 rounded-xl text-[12.5px] font-de border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
          >
            <option value="all">همه سطوح</option>
            {BOOK_LEVELS.map((lv) => (
              <option key={lv} value={lv}>
                {lv}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="lg:col-span-3 px-2.5 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
          >
            <option value="all">همه دسته‌بندی‌ها</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="lg:col-span-2 px-2.5 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
          >
            <option value="newest">جدیدترین</option>
            <option value="name">مرتب‌سازی نام</option>
            <option value="words">بیشترین لغت</option>
            {viewTab !== 'cloud' && <option value="progress">بیشترین پیشرفت</option>}
          </select>
        </div>
      </section>

      {/* Cloud Catalog / Marketplace Cards Grid */}
      {viewTab === 'cloud' && (
        <section className="space-y-3 sm:space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: 'همه کتاب‌ها' },
                { id: 'free', label: 'رایگان عمومی' },
                { id: 'subscription', label: 'ویژه اشتراک' },
                { id: 'paid', label: 'فروشی' },
              ] as const
            ).map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTierFilter(tf.id)}
                className={`px-3 py-1.5 rounded-xl text-[12px] font-bold whitespace-nowrap cursor-pointer border transition-colors ${
                  tierFilter === tf.id
                    ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-200'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] text-slate-600 dark:text-slate-300'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          {filteredCloudBooks.length === 0 ? (
            <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-8 sm:p-12 text-center space-y-3">
              <Cloud className="w-11 h-11 text-indigo-400 mx-auto" />
              <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
                {cloudLoading ? 'در حال بارگذاری کاتالوگ ابری...' : 'کتابی با این فیلتر پیدا نشد'}
              </h3>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                مدیر سایت یا کاربران می‌توانند کتاب‌های خود را به‌صورت رایگان یا فروشی از صفحه هر کتاب منتشر کنند.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
              {filteredCloudBooks.map((cb) => {
                const alreadyLocal = books.some(
                  (b) => b.cloudBookId === cb.id || b.id === cb.id
                );
                const busy = downloadingId === cb.id;
                const hex = cb.coverColor || '#0284c7';
                return (
                  <div
                    key={cb.id}
                    className="card-lift rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] overflow-hidden flex flex-col justify-between"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCloudBook(cb)}
                      className="text-right w-full cursor-pointer"
                    >
                      <div
                        className="h-24 p-3.5 flex items-end justify-between text-white relative gap-2"
                        style={{ background: `linear-gradient(135deg, ${hex} 0%, #0f172a 100%)` }}
                      >
                        <span className="font-de text-[12px] font-extrabold px-2 py-0.5 rounded-lg bg-black/35 backdrop-blur-xs">
                          {cb.level}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold backdrop-blur-xs ${
                            cb.accessTier === 'free'
                              ? 'bg-emerald-500/80 text-white'
                              : cb.accessTier === 'subscription'
                              ? 'bg-amber-500/85 text-white'
                              : 'bg-violet-600/90 text-white'
                          }`}
                        >
                          {cb.accessTier === 'free'
                            ? 'رایگان'
                            : cb.accessTier === 'subscription'
                            ? 'ویژه اشتراک'
                            : cb.priceToman > 0
                            ? `${cb.priceToman.toLocaleString('fa-IR')} ت`
                            : 'فروشی'}
                        </span>
                      </div>
                      <div className="p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 truncate">
                            <Tag className="w-3 h-3 shrink-0" />
                            {cb.category}
                          </p>
                          {cb.isOfficial && (
                            <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-500/12 px-1.5 py-0.5 rounded shrink-0">
                              رسمی
                            </span>
                          )}
                        </div>
                        <h3 className="font-de text-[15.5px] font-extrabold text-slate-900 dark:text-white line-clamp-1">
                          {cb.name}
                        </h3>
                        {cb.authorName && (
                          <p className="text-[11px] text-slate-400 truncate">{cb.authorName}</p>
                        )}
                        {cb.description && (
                          <p className="text-[12px] text-slate-500 dark:text-slate-400 line-clamp-2 min-h-[34px]">
                            {cb.description}
                          </p>
                        )}
                        <p className="text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums pt-1">
                          {cb.lessonCount} درس · {cb.wordCount} لغت
                          {alreadyLocal ? ' · دانلودشده' : ''}
                        </p>
                      </div>
                    </button>

                    <div className="px-3.5 pb-3.5 pt-1 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleCloudBookDownload(cb)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
                      >
                        {busy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : cb.accessTier === 'paid' && !isAdmin ? (
                          <ShoppingBag className="w-3.5 h-3.5" />
                        ) : cb.accessTier === 'subscription' && !hasActiveSubscription && !isAdmin ? (
                          <Crown className="w-3.5 h-3.5" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        {cb.accessTier === 'paid' && !isAdmin && cb.authorUid !== userUid
                          ? 'خرید'
                          : cb.accessTier === 'subscription' && !hasActiveSubscription && !isAdmin
                          ? 'اشتراک'
                          : alreadyLocal
                          ? 'بروزرسانی'
                          : 'دانلود'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedCloudBook(cb)}
                        className="px-3 py-2 rounded-xl text-[12px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer"
                      >
                        جزئیات و نظرات
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {cloudHasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={cloudLoading}
                onClick={onLoadMoreCloud}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-[13px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-800 dark:text-slate-100 hover:border-indigo-400 cursor-pointer disabled:opacity-50"
              >
                {cloudLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                بارگذاری کتاب‌های بیشتر
              </button>
            </div>
          )}
        </section>
      )}

      {/* Local Books Grid (Compact Cards, Paginated) */}
      {viewTab !== 'cloud' && (
        <section className="space-y-4">
          {filteredLocalBooks.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-12 text-center space-y-4">
              <BookOpen className="w-12 h-12 text-slate-400 mx-auto" />
              <p className="text-[16px] font-bold text-slate-900 dark:text-white">
                {books.length === 0
                  ? 'کتابخانه شما خالی است'
                  : 'کتابی مطابق این فیلتر یا تب پیدا نشد'}
              </p>
              <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
                یک کتاب جدید بسازید، از JSON وارد کنید یا از تب «کاتالوگ ابری» دانلود نمایید.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {pagedLocalBooks.map((book) => {
                  const stats = getBookStats(book);
                  const sourceMeta = getSourceMeta(book);
                  const isActiveBook = book.id === activeBookId;
                  const hex = book.coverColor || '#4f46e5';

                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => setSelectedLocalBookId(book.id)}
                      className={`card-lift text-right rounded-2xl border overflow-hidden bg-white dark:bg-[#131a30] flex flex-col justify-between cursor-pointer transition-all ${
                        isActiveBook
                          ? 'border-indigo-500 ring-1 ring-indigo-500/25'
                          : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400/60'
                      }`}
                    >
                      <div className="w-full">
                        <div
                          className="h-24 p-4 flex items-end justify-between text-white relative overflow-hidden"
                          style={{
                            background: `linear-gradient(135deg, ${hex} 0%, #0f172a 100%)`,
                          }}
                        >
                          {book.coverImage && (
                            <img
                              src={book.coverImage}
                              alt=""
                              className="absolute inset-0 w-full h-full object-cover opacity-35"
                            />
                          )}
                          <span className="relative z-10 font-de text-[12px] font-extrabold px-2 py-0.5 rounded-lg bg-black/35 backdrop-blur-xs">
                            {book.level}
                          </span>
                          {isActiveBook && (
                            <span className="relative z-10 px-2 py-0.5 rounded-lg text-[10.5px] font-bold bg-emerald-400/30 text-emerald-50">
                              فعال
                            </span>
                          )}
                        </div>

                        <div className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 truncate">
                              {book.category || 'کتاب درسی'}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${sourceMeta.className}`}
                            >
                              {book.source === 'created'
                                ? 'شخصی'
                                : book.source === 'imported'
                                ? 'JSON'
                                : book.source === 'downloaded'
                                ? 'دانلودی'
                                : 'پایه'}
                            </span>
                          </div>

                          <h3 className="font-de text-[16px] font-extrabold text-slate-900 dark:text-white line-clamp-1">
                            {book.name}
                          </h3>

                          {book.author && (
                            <p className="text-[11.5px] text-slate-400 truncate">{book.author}</p>
                          )}

                          {book.description && (
                            <p className="text-[12.5px] text-slate-500 dark:text-slate-400 line-clamp-2 min-h-[36px]">
                              {book.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="w-full px-4 pb-4 space-y-2.5">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                            <span>
                              {book.lessons.length} درس · {stats.totalWords} لغت
                            </span>
                            <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                              {stats.pct}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all"
                              style={{ width: `${stats.pct}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[12px] font-bold text-indigo-600 dark:text-indigo-400">
                          <span>مشاهده اطلاعات و درس‌ها</span>
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Pagination Controls */}
              {(totalLocalPages > 1 || filteredLocalBooks.length > 12) && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-2 text-[12.5px] text-slate-500">
                    <span>نمایش در صفحه:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => setPageSize(Number(e.target.value))}
                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-800 dark:text-slate-100 font-mono-num"
                    >
                      {PAGE_SIZE_OPTIONS.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                      قبلی
                    </button>
                    <span className="font-mono-num text-[12.5px] text-slate-600 dark:text-slate-300 px-2">
                      {safePage} / {totalLocalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalLocalPages}
                      onClick={() => setPage((p) => Math.min(totalLocalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] disabled:opacity-40 cursor-pointer"
                    >
                      بعدی
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
};
