'use client';

import React, { useState } from 'react';
import { X, BookOpen, Plus, Trash2, Check, FileJson } from 'lucide-react';
import type { BookData } from '../types';
import { CoverImagePicker } from './CoverImagePicker';

interface BookLibraryModalProps {
  open: boolean;
  books: BookData[];
  activeBookId: string | null;
  activeLessonId: string | null;
  onClose: () => void;
  onSelect: (bookId: string, lessonId: string) => void;
  onAddBook: (
    name: string,
    level: string,
    description: string,
    extra?: { coverImage?: string }
  ) => void;
  onDeleteBook: (bookId: string) => void;
  onAddLesson: (bookId: string, title: string) => void;
  onDeleteLesson: (bookId: string, lessonId: string) => void;
  onOpenJsonStudio: () => void;
}

export const BookLibraryModal: React.FC<BookLibraryModalProps> = ({
  open,
  books,
  activeBookId,
  activeLessonId,
  onClose,
  onSelect,
  onAddBook,
  onDeleteBook,
  onAddLesson,
  onDeleteLesson,
  onOpenJsonStudio,
}) => {
  const [newBookName, setNewBookName] = useState('');
  const [newBookLevel, setNewBookLevel] = useState('A1.2');
  const [newBookDesc, setNewBookDesc] = useState('');
  const [newBookCoverImage, setNewBookCoverImage] = useState('');
  const [showAddBook, setShowAddBook] = useState(false);

  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [lessonTargetBook, setLessonTargetBook] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  if (!open) return null;

  const handleCreateBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBookName.trim()) return;
    onAddBook(newBookName.trim(), newBookLevel.trim() || 'A1.2', newBookDesc.trim(), {
      coverImage: newBookCoverImage.trim() || undefined,
    });
    setNewBookName('');
    setNewBookDesc('');
    setNewBookCoverImage('');
    setShowAddBook(false);
  };

  const handleCreateLesson = (e: React.FormEvent, bookId: string) => {
    e.preventDefault();
    if (!newLessonTitle.trim()) return;
    onAddLesson(bookId, newLessonTitle.trim());
    setNewLessonTitle('');
    setLessonTargetBook(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="کتابخانه و درس‌ها"
    >
      <div
        className="w-full max-w-2xl max-h-[86dvh] rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-[#232C3F]">
          <div>
            <h2 className="text-[16px] font-bold text-slate-900 dark:text-slate-100">
              کتابخانه و مدیریت درس‌ها
            </h2>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {books.length} کتاب فعال · انتخاب یا افزودن درس جدید
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {books.map((book) => {
            const totalWords = book.lessons.reduce((acc, l) => acc + (l.words?.length || 0), 0);
            const isActiveBook = book.id === activeBookId;
            return (
              <div
                key={book.id}
                className={`rounded-xl border p-4 space-y-3 ${
                  isActiveBook
                    ? 'border-[#2B4C7E]/50 dark:border-[#6BA3FF]/50 bg-[#F7F8FA] dark:bg-[#0B0F17]'
                    : 'border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#2B4C7E] dark:text-[#6BA3FF] shrink-0" />
                      <h3 className="font-de text-[15.5px] font-bold text-slate-900 dark:text-slate-100 truncate">
                        {book.name}
                      </h3>
                    </div>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      سطح {book.level} · {book.lessons.length} درس · {totalWords} لغت
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setLessonTargetBook(lessonTargetBook === book.id ? null : book.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[12px] font-medium border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      درس جدید
                    </button>
                    {books.length > 1 && (
                      confirmDelete === `book:${book.id}` ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteBook(book.id);
                            setConfirmDelete(null);
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-[12px] font-semibold bg-rose-600 text-white hover:bg-rose-700 whitespace-nowrap"
                        >
                          تأیید حذف
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(`book:${book.id}`)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          title="حذف کتاب"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )
                    )}
                  </div>
                </div>

                {lessonTargetBook === book.id && (
                  <form
                    onSubmit={(e) => handleCreateLesson(e, book.id)}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={newLessonTitle}
                      onChange={(e) => setNewLessonTitle(e.target.value)}
                      placeholder="نام درس جدید (مثلاً Lektion 14)"
                      className="flex-1 px-3 py-2 rounded-lg text-[13px] border border-slate-300 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2B4C7E]/30"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-lg text-[13px] font-medium bg-[#2B4C7E] text-white hover:bg-[#1e3a63] dark:bg-[#6BA3FF] dark:text-slate-950 whitespace-nowrap"
                    >
                      افزودن
                    </button>
                  </form>
                )}

                <div className="divide-y divide-slate-200/70 dark:divide-[#232C3F]/80 rounded-lg border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] overflow-hidden">
                  {book.lessons.map((lesson) => {
                    const active = isActiveBook && lesson.id === activeLessonId;
                    const readingCount =
                      (lesson.stories?.length || 0) +
                      (lesson.dialogues?.length || 0) +
                      (lesson.chats?.length || 0) +
                      (lesson.letters?.length || 0);
                    return (
                      <div
                        key={lesson.id}
                        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors ${
                          active ? 'bg-[#2B4C7E]/[0.07] dark:bg-[#6BA3FF]/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelect(book.id, lesson.id);
                            onClose();
                          }}
                          className="flex-1 min-w-0 text-right flex items-center gap-2.5"
                        >
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                              active
                                ? 'bg-[#2B4C7E] text-white dark:bg-[#6BA3FF] dark:text-slate-950'
                                : 'border border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {active && <Check className="w-3 h-3" />}
                          </span>
                          <div className="min-w-0">
                            <p className="font-de text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {lesson.title}
                            </p>
                            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {lesson.words?.length || 0} لغت · {readingCount} متن · {lesson.grammar?.length || 0} گرامر · {lesson.verbs?.length || 0} فعل
                            </p>
                          </div>
                        </button>

                        {book.lessons.length > 1 && (
                          confirmDelete === `lesson:${lesson.id}` ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteLesson(book.id, lesson.id);
                                setConfirmDelete(null);
                              }}
                              className="px-2 py-1 rounded text-[11px] font-semibold bg-rose-600 text-white whitespace-nowrap"
                            >
                              حذف؟
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(`lesson:${lesson.id}`)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                              title="حذف درس"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {showAddBook ? (
            <form
              onSubmit={handleCreateBook}
              className="rounded-xl border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] p-4 space-y-3"
            >
              <h4 className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100">
                ساخت کتاب جدید
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={newBookName}
                  onChange={(e) => setNewBookName(e.target.value)}
                  placeholder="نام کتاب (مثلاً Netzwerk B1)"
                  className="sm:col-span-2 px-3 py-2 rounded-lg text-[13px] border border-slate-300 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-slate-900 dark:text-slate-100"
                  required
                />
                <input
                  type="text"
                  value={newBookLevel}
                  onChange={(e) => setNewBookLevel(e.target.value)}
                  placeholder="سطح (A2.1)"
                  className="px-3 py-2 rounded-lg text-[13px] border border-slate-300 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-slate-900 dark:text-slate-100"
                />
              </div>
              <input
                type="text"
                value={newBookDesc}
                onChange={(e) => setNewBookDesc(e.target.value)}
                placeholder="توضیح کوتاه (اختیاری)"
                className="w-full px-3 py-2 rounded-lg text-[13px] border border-slate-300 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-slate-900 dark:text-slate-100"
              />
              <CoverImagePicker
                value={newBookCoverImage}
                onChange={setNewBookCoverImage}
                label="عکس روی جلد کتاب (اختیاری)"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddBook(false)}
                  className="px-3 py-1.5 rounded-lg text-[13px] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg text-[13px] font-medium bg-[#2B4C7E] text-white hover:bg-[#1e3a63] dark:bg-[#6BA3FF] dark:text-slate-950"
                >
                  ایجاد کتاب
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddBook(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-medium border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Plus className="w-4 h-4" />
                ساخت کتاب خالی جدید
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenJsonStudio();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-medium bg-[#2B4C7E] text-white hover:bg-[#1e3a63] dark:bg-[#6BA3FF] dark:text-slate-950"
              >
                <FileJson className="w-4 h-4" />
                ورود از فایل JSON
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
