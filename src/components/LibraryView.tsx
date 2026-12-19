import React, { useState } from 'react';
import {
  Library,
  BookOpen,
  Plus,
  Trash2,
  FileJson,
  ArrowLeft,
  Check,
  Languages,
  MessageSquare,
  GraduationCap,
  Sparkles,
  X,
} from 'lucide-react';
import type { BookData } from '../types';

interface LibraryViewProps {
  books: BookData[];
  activeBookId: string | null;
  activeLessonId: string | null;
  onSelectLesson: (bookId: string, lessonId: string) => void;
  onAddBook: (name: string, level: string, description: string) => void;
  onDeleteBook: (bookId: string) => void;
  onAddLesson: (bookId: string, title: string) => void;
  onDeleteLesson: (bookId: string, lessonId: string) => void;
  onOpenJsonStudio: () => void;
}

const BOOK_GRADIENTS = [
  'from-indigo-600 via-indigo-700 to-violet-800',
  'from-sky-600 via-blue-700 to-indigo-800',
  'from-emerald-600 via-teal-700 to-cyan-800',
  'from-rose-600 via-pink-700 to-purple-800',
];

export const LibraryView: React.FC<LibraryViewProps> = ({
  books,
  activeBookId,
  activeLessonId,
  onSelectLesson,
  onAddBook,
  onDeleteBook,
  onAddLesson,
  onDeleteLesson,
  onOpenJsonStudio,
}) => {
  const [showAddBook, setShowAddBook] = useState(false);
  const [bookName, setBookName] = useState('');
  const [bookLevel, setBookLevel] = useState('A1.2');
  const [bookDesc, setBookDesc] = useState('');

  const [addingLessonBookId, setAddingLessonBookId] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');

  const [confirmDeleteBookId, setConfirmDeleteBookId] = useState<string | null>(null);
  const [confirmDeleteLessonKey, setConfirmDeleteLessonKey] = useState<string | null>(null);

  const totalLessons = books.reduce((sum, b) => sum + b.lessons.length, 0);
  const totalWords = books.reduce(
    (sum, b) => sum + b.lessons.reduce((ls, l) => ls + (l.words?.length || 0), 0),
    0
  );

  const handleCreateBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookName.trim()) return;
    onAddBook(bookName.trim(), bookLevel.trim() || 'A1', bookDesc.trim());
    setBookName('');
    setBookDesc('');
    setShowAddBook(false);
  };

  const handleCreateLesson = (e: React.FormEvent, bookId: string) => {
    e.preventDefault();
    if (!lessonTitle.trim()) return;
    onAddLesson(bookId, lessonTitle.trim());
    setLessonTitle('');
    setAddingLessonBookId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[22px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Library className="w-6 h-6 text-indigo-500" />
            کتابخانه و درس‌ها
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
            {books.length} کتاب · {totalLessons} درس · {totalWords} واژه در مجموعه شما
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenJsonStudio}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer whitespace-nowrap"
          >
            <FileJson className="w-4 h-4 text-emerald-500" />
            ورود کتاب از JSON
          </button>
          <button
            type="button"
            onClick={() => setShowAddBook((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-950/30 cursor-pointer whitespace-nowrap"
          >
            {showAddBook ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showAddBook ? 'بستن فرم' : 'کتاب جدید'}
          </button>
        </div>
      </section>

      {/* Add New Book Form */}
      {showAddBook && (
        <form
          onSubmit={handleCreateBook}
          className="rounded-3xl border border-indigo-500/35 bg-white dark:bg-[#131a30] p-6 space-y-4"
        >
          <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
            ساخت کتاب جدید در کتابخانه
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={bookName}
              onChange={(e) => setBookName(e.target.value)}
              placeholder="نام کتاب (مثل Schritte Plus A2.1)"
              className="sm:col-span-2 px-3.5 py-2.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
              required
            />
            <select
              value={bookLevel}
              onChange={(e) => setBookLevel(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl text-[13.5px] font-de border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            >
              <option value="A1.1">A1.1</option>
              <option value="A1.2">A1.2</option>
              <option value="A2.1">A2.1</option>
              <option value="A2.2">A2.2</option>
              <option value="B1.1">B1.1</option>
              <option value="B1.2">B1.2</option>
              <option value="B2">B2</option>
              <option value="C1">C1</option>
            </select>
          </div>
          <input
            type="text"
            value={bookDesc}
            onChange={(e) => setBookDesc(e.target.value)}
            placeholder="توضیح کوتاه (اختیاری)"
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
              ایجاد کتاب
            </button>
          </div>
        </form>
      )}

      {/* Empty Library */}
      {books.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-12 text-center space-y-4">
          <BookOpen className="w-12 h-12 text-slate-400 mx-auto" />
          <p className="text-[16px] font-bold text-slate-900 dark:text-white">
            کتابخانه شما خالی است
          </p>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
            یک کتاب جدید بسازید یا از استودیوی JSON فایل کتاب را وارد کنید.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {books.map((book, bIdx) => {
            const isActiveBook = book.id === activeBookId;
            const bookWords = book.lessons.flatMap((l) => l.words || []);
            const mastered = bookWords.filter((w) => w.status === 'mastered').length;
            const pct = bookWords.length ? Math.round((mastered / bookWords.length) * 100) : 0;
            const readingTotal = book.lessons.reduce(
              (s, l) =>
                s +
                (l.stories?.length || 0) +
                (l.dialogues?.length || 0) +
                (l.chats?.length || 0) +
                (l.letters?.length || 0),
              0
            );
            const grammarTotal = book.lessons.reduce((s, l) => s + (l.grammar?.length || 0), 0);
            const verbsTotal = book.lessons.reduce((s, l) => s + (l.verbs?.length || 0), 0);
            const grad = BOOK_GRADIENTS[bIdx % BOOK_GRADIENTS.length];

            return (
              <section
                key={book.id}
                className={`rounded-3xl border overflow-hidden bg-white dark:bg-[#131a30] transition-colors ${
                  isActiveBook
                    ? 'border-indigo-500/45 shadow-lg shadow-indigo-950/15'
                    : 'border-slate-200 dark:border-slate-800/80'
                }`}
              >
                {/* Book Visual Banner */}
                <div className={`bg-gradient-to-l ${grad} text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-5`}>
                  <div className="flex items-start gap-4 min-w-0">
                    {book.coverImage ? (
                      <img
                        src={book.coverImage}
                        alt={book.name}
                        className="w-16 h-22 rounded-xl object-cover border border-white/25 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-18 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 flex flex-col items-center justify-center shrink-0">
                        <BookOpen className="w-6 h-6" />
                        <span className="font-de text-[11px] font-bold mt-1">{book.level}</span>
                      </div>
                    )}

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-de text-[22px] font-extrabold truncate">
                          {book.name}
                        </h2>
                        {isActiveBook && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-white">
                            کتاب فعال
                          </span>
                        )}
                      </div>
                      {book.description && (
                        <p className="text-[13px] text-white/85 max-w-2xl">
                          {book.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-4 text-[12px] text-white/85 pt-1 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Languages className="w-3.5 h-3.5" />
                          {bookWords.length} لغت
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" />
                          {readingTotal} متن و چت
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <GraduationCap className="w-3.5 h-3.5" />
                          {grammarTotal} گرامر
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" />
                          {verbsTotal} فعل
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Progress & Book Controls */}
                  <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end gap-3 shrink-0">
                    <div className="w-44 space-y-1">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="text-white/85">پیشرفت تسلط</span>
                        <span className="font-mono-num font-bold">{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-300 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAddingLessonBookId((id) => (id === book.id ? null : book.id));
                          setLessonTitle('');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12px] font-bold bg-white/18 hover:bg-white/28 border border-white/20 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        درس جدید
                      </button>

                      {books.length > 1 && (
                        confirmDeleteBookId === book.id ? (
                          <div className="flex items-center gap-1 bg-black/30 rounded-xl px-2 py-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteBook(book.id);
                                setConfirmDeleteBookId(null);
                              }}
                              className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-rose-500 text-white cursor-pointer"
                            >
                              حذف قطعی
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBookId(null)}
                              className="px-1.5 py-0.5 text-[11px] text-white/80 cursor-pointer"
                            >
                              لغو
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBookId(book.id)}
                            className="p-1.5 rounded-xl bg-white/12 hover:bg-rose-500/80 border border-white/15 cursor-pointer"
                            title="حذف کتاب"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>

                {/* Add Lesson Inline Form */}
                {addingLessonBookId === book.id && (
                  <form
                    onSubmit={(e) => handleCreateLesson(e, book.id)}
                    className="px-6 py-4 bg-slate-50 dark:bg-[#0d1224] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5"
                  >
                    <input
                      type="text"
                      value={lessonTitle}
                      onChange={(e) => setLessonTitle(e.target.value)}
                      placeholder="نام درس جدید (مثل Lektion 14)"
                      autoFocus
                      className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl text-[13px] font-de border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white"
                      required
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                    >
                      افزودن درس
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingLessonBookId(null)}
                      className="px-3 py-2 text-[12.5px] text-slate-500 cursor-pointer"
                    >
                      انصراف
                    </button>
                  </form>
                )}

                {/* Lessons Grid */}
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {book.lessons.map((l) => {
                    const isCurrent = isActiveBook && l.id === activeLessonId;
                    const lWords = l.words || [];
                    const lMastered = lWords.filter((w) => w.status === 'mastered').length;
                    const lPct = lWords.length ? Math.round((lMastered / lWords.length) * 100) : 0;
                    const lReading =
                      (l.stories?.length || 0) +
                      (l.dialogues?.length || 0) +
                      (l.chats?.length || 0) +
                      (l.letters?.length || 0);
                    const delKey = `${book.id}:${l.id}`;

                    return (
                      <div
                        key={l.id}
                        className={`card-lift rounded-2xl border p-4 flex flex-col justify-between gap-4 ${
                          isCurrent
                            ? 'border-indigo-500 bg-indigo-500/8 dark:bg-indigo-500/12 ring-1 ring-indigo-500/25'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1224]'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-de text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                              {l.title}
                            </h3>
                            {isCurrent && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-indigo-600 text-white shrink-0">
                                <Check className="w-3 h-3" />
                                فعال
                              </span>
                            )}
                          </div>
                          <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {lWords.length} لغت · {lReading} متن · {l.grammar?.length || 0} گرامر · {l.verbs?.length || 0} فعل
                          </p>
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

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
                          <button
                            type="button"
                            onClick={() => onSelectLesson(book.id, l.id)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12.5px] font-bold cursor-pointer ${
                              isCurrent
                                ? 'bg-indigo-600 text-white'
                                : 'bg-white dark:bg-[#131a30] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-indigo-400'
                            }`}
                          >
                            {isCurrent ? 'رفتن به درس' : 'باز کردن درس'}
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>

                          {book.lessons.length > 1 && (
                            confirmDeleteLessonKey === delKey ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteLesson(book.id, l.id);
                                    setConfirmDeleteLessonKey(null);
                                  }}
                                  className="px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-600 text-white cursor-pointer"
                                >
                                  حذف
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteLessonKey(null)}
                                  className="px-1.5 py-1 text-[11px] text-slate-500 cursor-pointer"
                                >
                                  لغو
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteLessonKey(delKey)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                                title="حذف درس"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
