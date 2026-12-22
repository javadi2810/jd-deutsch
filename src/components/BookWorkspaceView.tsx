'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Plus,
  Search,
  UploadCloud,
  Download,
  Pencil,
  Trash2,
  Lock,
  Check,
  X,
  Loader2,
  Languages,
  Layers,
  BookOpen,
  ClipboardCheck,
  Film,
} from 'lucide-react';
import type { ActiveRoute, BookAccessTier, BookData } from '@/types';
import type { CatalogBookMeta } from '@/lib/cloudCatalog';
import {
  DOWNLOADED_LOCK_NOTICE,
  canEditBookStructure,
  canExportBookJson,
  canPublishBook,
  getBookSourceLabel,
} from '@/lib/bookPermissions';
import { BookReviewsSection } from './BookReviewsSection';
import { CoverImagePicker } from './CoverImagePicker';
import { PublishTermsSection } from './PublishTermsSection';
import { ColorSwatchPicker } from './ColorSwatchPicker';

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

interface BookWorkspaceViewProps {
  book: BookData;
  activeLessonId: string | null;
  cloudBooks: CatalogBookMeta[];
  isAdmin: boolean;
  userUid: string | null;
  userDisplayName: string;
  canDeleteBook: boolean;
  onBack: () => void;
  onEnterLesson: (lessonId: string, subRoute: ActiveRoute) => void;
  onUpdateBook: (bookId: string, patch: Partial<BookData>) => void;
  onDeleteBook: (bookId: string) => void;
  onAddLesson: (bookId: string, title: string) => void;
  onRenameLesson: (bookId: string, lessonId: string, title: string) => void;
  onDeleteLesson: (bookId: string, lessonId: string) => void;
  onPublishBook: (
    book: BookData,
    opts: {
      category: string;
      accessTier: BookAccessTier;
      priceToman: number;
      isOfficial: boolean;
      termsAccepted?: boolean;
    }
  ) => Promise<void>;
  onRequireSignIn: () => void;
  onNotify: (msg: string) => void;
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

export const BookWorkspaceView: React.FC<BookWorkspaceViewProps> = ({
  book,
  activeLessonId,
  cloudBooks,
  isAdmin,
  userUid,
  userDisplayName,
  canDeleteBook,
  onBack,
  onEnterLesson,
  onUpdateBook,
  onDeleteBook,
  onAddLesson,
  onRenameLesson,
  onDeleteLesson,
  onPublishBook,
  onRequireSignIn,
  onNotify,
}) => {
  const allowEdit = canEditBookStructure(book, isAdmin);
  const allowExport = canExportBookJson(book, isAdmin);
  const allowPublish = canPublishBook(book, isAdmin);

  const [lessonQuery, setLessonQuery] = useState('');
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [showAddLesson, setShowAddLesson] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [editingLessonTitle, setEditingLessonTitle] = useState('');

  // Edit book modal
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState(book.name);
  const [editLevel, setEditLevel] = useState(book.level);
  const [editCategory, setEditCategory] = useState(book.category || 'کتاب درسی');
  const [editDesc, setEditDesc] = useState(book.description || '');
  const [editColor, setEditColor] = useState(book.coverColor || '#3b5bdb');
  const [editCoverImage, setEditCoverImage] = useState(book.coverImage || '');

  // Publish modal
  const [publishOpen, setPublishOpen] = useState(false);
  const [pubCategory, setPubCategory] = useState(book.category || 'کتاب درسی');
  const [pubTier, setPubTier] = useState<BookAccessTier>(book.accessTier || 'free');
  const [pubPrice, setPubPrice] = useState<number>(book.priceToman || 0);
  const [pubOfficial, setPubOfficial] = useState<boolean>(Boolean(book.isOfficial));
  const [pubTermsAccepted, setPubTermsAccepted] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Confirm delete modal
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const stats = useMemo(() => {
    const words = book.lessons.flatMap((l) => l.words || []);
    const mastered = words.filter((w) => w.status === 'mastered').length;
    const pct = words.length ? Math.round((mastered / words.length) * 100) : 0;
    const grammar = book.lessons.reduce((s, l) => s + (l.grammar?.length || 0), 0);
    const verbs = book.lessons.reduce((s, l) => s + (l.verbs?.length || 0), 0);
    const reading = book.lessons.reduce(
      (s, l) =>
        s +
        (l.stories?.length || 0) +
        (l.dialogues?.length || 0) +
        (l.chats?.length || 0) +
        (l.letters?.length || 0),
      0
    );
    return { totalWords: words.length, mastered, pct, grammar, verbs, reading };
  }, [book]);

  const filteredLessons = useMemo(() => {
    const q = lessonQuery.trim().toLowerCase();
    if (!q) return book.lessons;
    return book.lessons.filter((l) => l.title.toLowerCase().includes(q));
  }, [book.lessons, lessonQuery]);

  const publishedMeta = useMemo(
    () => cloudBooks.find((cb) => cb.id === book.id || cb.id === book.cloudBookId) || null,
    [cloudBooks, book.id, book.cloudBookId]
  );

  const handleSaveBookEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    onUpdateBook(book.id, {
      name: editName.trim(),
      level: editLevel,
      category: editCategory,
      description: editDesc.trim(),
      coverColor: editColor,
      coverImage: editCoverImage.trim() || undefined,
    });
    setEditOpen(false);
    onNotify('اطلاعات کتاب به‌روزرسانی شد.');
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowPublish) return;
    if (!userUid) {
      setPublishOpen(false);
      onRequireSignIn();
      return;
    }
    if (!isAdmin && !pubTermsAccepted) {
      onNotify('لطفاً ابتدا شرایط و ضوابط انتشار را مطالعه و تأیید کنید.');
      return;
    }
    setPublishing(true);
    try {
      await onPublishBook(book, {
        category: pubCategory,
        accessTier: pubTier,
        priceToman: pubTier === 'paid' ? Math.max(0, Number(pubPrice) || 0) : 0,
        isOfficial: isAdmin ? pubOfficial : false,
        termsAccepted: isAdmin ? true : pubTermsAccepted,
      });
      setPublishOpen(false);
      setPubTermsAccepted(false);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
        >
          <ArrowRight className="w-4 h-4" />
          بازگشت به کتابخانه
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {allowPublish && (
            <button
              type="button"
              onClick={() => {
                setPubCategory(book.category || 'کتاب درسی');
                setPubTier(book.accessTier || 'free');
                setPubPrice(book.priceToman || 0);
                setPubOfficial(Boolean(book.isOfficial));
                setPublishOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer whitespace-nowrap"
            >
              <UploadCloud className="w-4 h-4" />
              {publishedMeta ? 'مدیریت انتشار' : 'انتشار عمومی'}
            </button>
          )}
          {allowExport && (
            <button
              type="button"
              onClick={() => downloadBookJson(book)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              خروجی JSON
            </button>
          )}
          {allowEdit && (
            <button
              type="button"
              onClick={() => {
                setEditName(book.name);
                setEditLevel(book.level);
                setEditCategory(book.category || 'کتاب درسی');
                setEditDesc(book.description || '');
                setEditColor(book.coverColor || '#3b5bdb');
                setEditCoverImage(book.coverImage || '');
                setEditOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              ویرایش
            </button>
          )}
          {canDeleteBook && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              حذف
            </button>
          )}
        </div>
      </div>

      {/* Book Hero */}
      <section className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a]">
        <div
          className="h-2 w-full"
          style={{ backgroundColor: book.coverColor || '#3b5bdb' }}
        />
        <div className="p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-5 max-w-2xl min-w-0">
            <div
              className="w-20 h-28 sm:w-24 sm:h-32 rounded-xl overflow-hidden shrink-0 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center shadow-sm"
              style={{
                background: book.coverImage
                  ? undefined
                  : `linear-gradient(135deg, ${book.coverColor || '#3b5bdb'} 0%, #0f172a 100%)`,
              }}
            >
              {book.coverImage ? (
                <img
                  src={book.coverImage}
                  alt={book.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-mono-num text-[14px] font-bold text-white/95">
                  {book.level}
                </span>
              )}
            </div>
            <div className="space-y-2.5 min-w-0">
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>سطح {book.level}</span>
              <span aria-hidden="true">·</span>
              <span>{book.category || 'کتاب درسی'}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                {!allowExport && <Lock className="w-3 h-3" />}
                {getBookSourceLabel(book)}
              </span>
              {publishedMeta && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    منتشرشده در کتابخانه عمومی
                  </span>
                </>
              )}
            </p>
            <h1 className="font-de text-[26px] sm:text-[32px] font-extrabold text-slate-900 dark:text-white leading-tight">
              {book.name}
            </h1>
            <p className="text-[14.5px] leading-relaxed text-slate-600 dark:text-slate-300">
              {book.description || 'مجموعه درس‌ها، لغات، مثال‌ها، گرامر و تمرین‌های این کتاب.'}
            </p>
            {!allowExport && (
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400 pt-1">
                {DOWNLOADED_LOCK_NOTICE}
              </p>
            )}
            </div>
          </div>

          {/* Progress Summary */}
          <div className="w-full lg:w-64 shrink-0 space-y-2.5 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-r border-slate-200 dark:border-slate-800 lg:pr-6">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] text-slate-500 dark:text-slate-400">پیشرفت کتاب</span>
              <span className="font-mono-num text-[22px] font-extrabold text-slate-900 dark:text-white">
                {stats.pct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400"
                style={{ width: `${stats.pct}%` }}
              />
            </div>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums">
              {stats.mastered} از {stats.totalWords} لغت مسلط · {book.lessons.length} درس ·{' '}
              {stats.grammar} گرامر · {stats.verbs} فعل
            </p>
          </div>
        </div>
      </section>

      {/* Lessons List */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-[20px] font-bold text-slate-900 dark:text-white tabular-nums">
            درس‌های کتاب ({book.lessons.length})
          </h2>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lessonQuery}
                onChange={(e) => setLessonQuery(e.target.value)}
                placeholder="جستجوی درس..."
                className="w-full h-9.5 pr-9 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] text-[13px] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>

            {allowEdit && (
              <button
                type="button"
                onClick={() => setShowAddLesson((v) => !v)}
                className="inline-flex items-center gap-1.5 h-9.5 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                درس جدید
              </button>
            )}
          </div>
        </div>

        {showAddLesson && allowEdit && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newLessonTitle.trim()) return;
              onAddLesson(book.id, newLessonTitle.trim());
              setNewLessonTitle('');
              setShowAddLesson(false);
            }}
            className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a]"
          >
            <input
              type="text"
              autoFocus
              value={newLessonTitle}
              onChange={(e) => setNewLessonTitle(e.target.value)}
              placeholder="عنوان درس جدید (مثلاً Lektion 1 - Im Café)"
              className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0b1020] text-[13.5px] text-slate-900 dark:text-white focus:outline-none"
            />
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[13px] font-bold cursor-pointer"
            >
              افزودن
            </button>
            <button
              type="button"
              onClick={() => setShowAddLesson(false)}
              className="h-9 w-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        )}

        <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border-y border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#11172a] rounded-2xl overflow-hidden border">
          {filteredLessons.length === 0 ? (
            <p className="p-8 text-center text-[13.5px] text-slate-500 dark:text-slate-400">
              درسی پیدا نشد.
            </p>
          ) : (
            filteredLessons.map((lesson, idx) => {
              const wordCount = lesson.words?.length || 0;
              const masteredCount = (lesson.words || []).filter((w) => w.status === 'mastered').length;
              const studiedCount = (lesson.words || []).filter(
                (w) => w.status !== 'new' || (w.srs?.correctCount || 0) + (w.srs?.wrongCount || 0) > 0
              ).length;
              const studiedPct = wordCount ? Math.round((studiedCount / wordCount) * 100) : 0;
              const masteredPct = wordCount ? Math.round((masteredCount / wordCount) * 100) : 0;
              const inProgressPct = Math.max(0, studiedPct - masteredPct);
              const readingCount =
                (lesson.stories?.length || 0) +
                (lesson.dialogues?.length || 0) +
                (lesson.chats?.length || 0) +
                (lesson.letters?.length || 0);
              const grammarCount = lesson.grammar?.length || 0;
              const verbCount = lesson.verbs?.length || 0;
              const mediaCount =
                (lesson.videos?.length || 0) + (lesson.audioCollections?.length || 0);

              const metaParts = [
                `${wordCount} لغت`,
                readingCount > 0 ? `${readingCount} متن` : null,
                grammarCount > 0 ? `${grammarCount} گرامر` : null,
                verbCount > 0 ? `${verbCount} فعل` : null,
                mediaCount > 0 ? `${mediaCount} رسانه` : null,
              ].filter(Boolean) as string[];

              const isActive = activeLessonId === lesson.id;
              const isEditing = editingLessonId === lesson.id;

              const actionItems: Array<{
                route: ActiveRoute;
                label: string;
                icon: React.ComponentType<{ className?: string }>;
                primary?: boolean;
              }> = [
                { route: 'words', label: 'لغات', icon: Languages, primary: true },
                { route: 'flashcards', label: 'کارت', icon: Layers },
                { route: 'reading', label: 'متون', icon: BookOpen },
                { route: 'lesson-media', label: 'رسانه', icon: Film },
                { route: 'quiz', label: 'آزمون', icon: ClipboardCheck },
              ];

              return (
                <div
                  key={lesson.id}
                  className={`p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${
                    isActive ? 'bg-indigo-50/50 dark:bg-indigo-500/8' : ''
                  }`}
                >
                  {/* Lesson header + meta + progress */}
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex items-start gap-2.5 flex-1">
                        <span
                          className={`font-mono-num text-[11.5px] font-bold w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            isActive
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>

                        <div className="min-w-0 flex-1 space-y-1">
                          {isEditing ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (!editingLessonTitle.trim()) return;
                                onRenameLesson(book.id, lesson.id, editingLessonTitle.trim());
                                setEditingLessonId(null);
                              }}
                              className="flex items-center gap-1.5"
                            >
                              <input
                                type="text"
                                dir="auto"
                                autoFocus
                                value={editingLessonTitle}
                                onChange={(e) => setEditingLessonTitle(e.target.value)}
                                className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-indigo-400 bg-white dark:bg-[#0b1020] text-[13.5px] text-slate-900 dark:text-white"
                              />
                              <button
                                type="submit"
                                className="w-8 h-8 rounded-lg flex items-center justify-center bg-emerald-600 text-white shrink-0 cursor-pointer"
                                aria-label="ذخیره نام"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingLessonId(null)}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0 cursor-pointer"
                                aria-label="انصراف"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onEnterLesson(lesson.id, 'words')}
                              dir="auto"
                              className="block w-full text-right font-de text-[15px] sm:text-[15.5px] font-bold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 leading-snug cursor-pointer transition-colors"
                            >
                              {lesson.title}
                            </button>
                          )}

                          <p className="text-[11.5px] sm:text-[12px] text-slate-500 dark:text-slate-400 tabular-nums leading-relaxed">
                            {metaParts.join(' · ')}
                            {studiedCount > 0 && (
                              <>
                                {' · '}
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                  {masteredCount} مسلط
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      {allowEdit && !isEditing && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLessonId(lesson.id);
                              setEditingLessonTitle(lesson.title);
                            }}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                            aria-label="تغییر نام درس"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {book.lessons.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeleteLesson(book.id, lesson.id)}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              aria-label="حذف درس"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {wordCount > 0 && studiedCount > 0 && (
                      <div className="flex items-center gap-2 pr-9">
                        <div className="flex-1 h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex max-w-xs">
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
                        <span className="font-mono-num text-[10.5px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                          {studiedPct}%
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Symmetric quick study action bar (5 equal flush tiles on mobile, inline row on desktop) */}
                  <div className="grid grid-cols-5 sm:flex sm:items-center gap-1.5 w-full lg:w-auto shrink-0">
                    {actionItems.map(({ route, label, icon: Icon, primary }) => (
                      <button
                        key={route}
                        type="button"
                        onClick={() => onEnterLesson(lesson.id, route)}
                        className={`inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 sm:py-0 sm:h-9 px-1 sm:px-3 rounded-xl text-[11px] sm:text-[12px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          primary
                            ? 'bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white shadow-xs'
                            : 'border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 text-slate-700 dark:text-slate-200 hover:border-indigo-400/70 hover:text-indigo-600 dark:hover:text-indigo-300'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Reviews if linked to public catalog */}
      {publishedMeta && (
        <section className="pt-6 border-t border-slate-200 dark:border-slate-800">
          <BookReviewsSection
            bookId={publishedMeta.id}
            bookName={publishedMeta.name}
            userUid={userUid}
            userDisplayName={userDisplayName}
            isAdmin={isAdmin}
            onRequireSignIn={onRequireSignIn}
            onNotify={onNotify}
          />
        </section>
      )}

      {/* Edit Book Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
          onClick={() => setEditOpen(false)}
        >
          <form
            onSubmit={handleSaveBookEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
                ویرایش اطلاعات کتاب
              </h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="نام کتاب"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[14px] text-slate-900 dark:text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={editLevel}
                  onChange={(e) => setEditLevel(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[13.5px] text-slate-900 dark:text-white"
                >
                  {BOOK_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      سطح {l}
                    </option>
                  ))}
                </select>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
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
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                placeholder="توضیح کوتاه درباره کتاب..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[13.5px] text-slate-900 dark:text-white"
              />
              <CoverImagePicker
                value={editCoverImage}
                onChange={setEditCoverImage}
                fallbackColor={editColor}
                label="عکس روی جلد کتاب"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
                  رنگ پیش‌فرض جلد
                </span>
                <ColorSwatchPicker
                  value={editColor}
                  onChange={setEditColor}
                  colors={COVER_COLORS}
                  label="انتخاب رنگ جلد"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-4 py-2 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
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
        </div>
      )}

      {/* Publish Modal */}
      {publishOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
          onClick={() => setPublishOpen(false)}
        >
          <form
            onSubmit={handlePublishSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
                انتشار در کتابخانه عمومی
              </h3>
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <select
                value={pubCategory}
                onChange={(e) => setPubCategory(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[13.5px] text-slate-900 dark:text-white"
              >
                {BOOK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={pubTier}
                onChange={(e) => setPubTier(e.target.value as BookAccessTier)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[13.5px] text-slate-900 dark:text-white"
              >
                <option value="free">رایگان برای همه</option>
                <option value="paid">فروشی (درخواست خرید)</option>
                {isAdmin && <option value="subscription">ویژه اشتراک JD Deutsch</option>}
              </select>

              {pubTier === 'paid' && (
                <input
                  type="number"
                  min={0}
                  value={pubPrice}
                  onChange={(e) => setPubPrice(Number(e.target.value))}
                  placeholder="قیمت به تومان"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[14px] text-slate-900 dark:text-white"
                />
              )}

              {isAdmin && (
                <label className="flex items-center gap-2 text-[13.5px] text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pubOfficial}
                    onChange={(e) => setPubOfficial(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  نمایش به عنوان کتاب رسمی JD Deutsch
                </label>
              )}

              <PublishTermsSection
                isAdmin={isAdmin}
                isPaid={pubTier === 'paid'}
                priceToman={pubPrice}
                termsAccepted={pubTermsAccepted}
                onTermsAcceptedChange={setPubTermsAccepted}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="px-4 py-2 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={publishing || (!isAdmin && !pubTermsAccepted)}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
              >
                {publishing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isAdmin
                  ? publishedMeta
                    ? 'به‌روزرسانی انتشار'
                    : 'انتشار کتاب'
                  : 'ارسال برای بررسی مدیر'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete */}
      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
          onClick={() => setConfirmDeleteOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172a] p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
              حذف کتاب «{book.name}»؟
            </h3>
            <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              این کتاب از لیست کتاب‌های شما حذف می‌شود.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="px-4 py-2 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onDeleteBook(book.id);
                  onBack();
                }}
                className="px-4 py-2 rounded-xl text-[13px] font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
              >
                حذف کتاب
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
