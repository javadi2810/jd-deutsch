'use client';

import React, { useMemo, useState } from 'react';
import {
  FolderPlus,
  Folder,
  Trash2,
  Heart,
  Star,
  Flame,
  Volume2,
  Layers,
  Video,
  Headphones,
  ExternalLink,
  Pencil,
  Check,
  X,
  Download,
  Search,
  Plus,
} from 'lucide-react';
import type {
  BookData,
  CustomFolder,
  LessonData,
  SavedBookmarkItem,
  SentenceObj,
  WordItem,
} from '../types';
import { formatPluralDisplay, speakGerman } from '../lib/audio';
import { DeleteFolderModal } from './DeleteFolderModal';

interface SavedFoldersViewProps {
  book?: BookData | null;
  lesson: LessonData | null;
  folders: CustomFolder[];
  onCreateFolder: (name: string, color: string) => string;
  onUpdateFolder?: (folderId: string, name: string, color: string) => void;
  onDeleteFolder: (folderId: string, deleteWordsToo?: boolean) => void;
  onRemoveItem: (folderId: string, key: string) => void;
  onAddItemsToFolder?: (folderId: string, items: Array<Omit<SavedBookmarkItem, 'key'>>) => void;
  onPracticeFolder: (folderId: string) => void;
  onInspectWord: (word: WordItem, lesson: LessonData) => void;
  onAnalyze: (sentence: SentenceObj, sourceLabel?: string) => void;
}

const FOLDER_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#0ea5e9', '#a855f7'];

export const SavedFoldersView: React.FC<SavedFoldersViewProps> = ({
  book,
  lesson,
  folders,
  onCreateFolder,
  onUpdateFolder,
  onDeleteFolder,
  onRemoveItem,
  onAddItemsToFolder,
  onPracticeFolder,
  onInspectWord,
  onAnalyze,
}) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState(FOLDER_COLORS[0]);
  const [activeFolderId, setActiveFolderId] = useState<string>(folders[0]?.id || 'marked');
  const [editingFolder, setEditingFolder] = useState(false);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(FOLDER_COLORS[0]);
  const [favScope, setFavScope] = useState<'lesson' | 'book'>('book');
  const [favFilter, setFavFilter] = useState<'all' | 'heart' | 'star' | 'fire'>('all');
  const [itemSearch, setItemSearch] = useState('');
  const [itemTypeFilter, setItemTypeFilter] = useState<'all' | 'word' | 'sentence'>('all');
  const [folderToDelete, setFolderToDelete] = useState<CustomFolder | null>(null);
  const [showLessonPicker, setShowLessonPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');

  const markedEntries = useMemo(() => {
    const source =
      favScope === 'book' && book
        ? book.lessons.flatMap((l) => (l.words || []).map((w) => ({ word: w, lesson: l })))
        : lesson
          ? (lesson.words || []).map((w) => ({ word: w, lesson }))
          : [];
    return source.filter(({ word: w }) => {
      if (favFilter === 'heart') return Boolean(w.heart);
      if (favFilter === 'star') return Boolean(w.star);
      if (favFilter === 'fire') return Boolean(w.fire);
      return Boolean(w.heart || w.star || w.fire);
    });
  }, [favScope, favFilter, book, lesson]);

  const markedWords = markedEntries.map((x) => x.word);
  const activeFolder = folders.find((f) => f.id === activeFolderId) || null;
  const videos = Array.isArray(lesson?.videos) ? lesson.videos : [];
  const audioCols = Array.isArray(lesson?.audioCollections) ? lesson.audioCollections : [];

  const filteredFolderItems = useMemo(() => {
    if (!activeFolder) return [];
    const q = itemSearch.trim().toLowerCase();
    return activeFolder.items.filter((it) => {
      if (itemTypeFilter === 'word' && it.type !== 'word') return false;
      if (itemTypeFilter === 'sentence' && it.type === 'word') return false;
      if (!q) return true;
      return (
        it.de.toLowerCase().includes(q) ||
        it.fa.toLowerCase().includes(q) ||
        (it.lessonTitle || '').toLowerCase().includes(q)
      );
    });
  }, [activeFolder, itemSearch, itemTypeFilter]);

  const lessonWordCandidates = useMemo(() => {
    if (!lesson || !activeFolder) return [];
    const existingKeys = new Set(activeFolder.items.map((x) => x.key));
    const q = pickerSearch.trim().toLowerCase();
    return (lesson.words || [])
      .filter((w) => !existingKeys.has(`word:${w.id}`))
      .filter((w) => {
        if (!q) return true;
        return w.de.toLowerCase().includes(q) || w.fa.toLowerCase().includes(q);
      })
      .slice(0, 60);
  }, [lesson, activeFolder, pickerSearch]);

  const exportJson = (data: unknown, filename: string) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const newId = onCreateFolder(trimmed, color);
    setName('');
    setActiveFolderId(newId);
    setEditingFolder(false);
  };

  const startEditFolder = (f: CustomFolder) => {
    setEditName(f.name);
    setEditColor(f.color);
    setEditingFolder(true);
  };

  const submitEditFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFolder || !editName.trim() || !onUpdateFolder) return;
    onUpdateFolder(activeFolder.id, editName.trim(), editColor);
    setEditingFolder(false);
  };

  return (
    <div className="space-y-3.5 sm:space-y-6">
      <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-3.5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-[20px] font-extrabold text-slate-900 dark:text-slate-100">
            پوشه‌های شخصی و دسته‌بندی لغات
          </h1>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {folders.length} پوشه · {folders.reduce((s, f) => s + f.items.length, 0)} مورد ذخیره‌شده · {markedWords.length} لغت نشان‌دار
          </p>
        </div>

        <form onSubmit={handleCreate} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="نام پوشه جدید (مثل لغات سفر)..."
            className="px-3.5 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/35"
          />
          <div className="flex items-center gap-1">
            {FOLDER_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                  color === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: c }}
                aria-label="رنگ پوشه"
              />
            ))}
          </div>
          <button
            type="submit"
            disabled={!name.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white whitespace-nowrap cursor-pointer disabled:opacity-45"
          >
            <FolderPlus className="w-4 h-4" />
            ایجاد پوشه
          </button>
        </form>
      </div>

      {/* Folders + Items */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] overflow-hidden divide-y divide-slate-100 dark:divide-[#232C3F]/70">
          <button
            type="button"
            onClick={() => {
              setActiveFolderId('marked');
              setEditingFolder(false);
              setShowLessonPicker(false);
            }}
            className={`w-full px-4 py-3.5 text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
              activeFolderId === 'marked'
                ? 'bg-indigo-500/10 dark:bg-indigo-500/15'
                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <span className="flex items-center gap-2.5 text-[14px] font-semibold text-slate-900 dark:text-slate-100">
              <Heart className="w-4 h-4 text-rose-500" />
              نشان‌دارها ({favScope === 'book' ? 'کل کتاب' : 'درس فعلی'})
            </span>
            <span className="font-mono-num text-[12px] text-slate-500">{markedWords.length}</span>
          </button>

          {folders.length === 0 ? (
            <p className="px-4 py-6 text-[13px] text-slate-500 text-center">
              هنوز پوشه‌ای نساخته‌اید. از فرم بالا اولین پوشه شخصی خود را بسازید.
            </p>
          ) : (
            folders.map((f) => (
              <div
                key={f.id}
                className={`flex items-center justify-between gap-2 px-4 py-3.5 transition-colors ${
                  activeFolderId === f.id
                    ? 'bg-indigo-500/10 dark:bg-indigo-500/15'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveFolderId(f.id);
                    setEditingFolder(false);
                    setShowLessonPicker(false);
                  }}
                  className="flex-1 min-w-0 text-right flex items-center gap-2.5 cursor-pointer"
                >
                  <Folder className="w-4 h-4 shrink-0" style={{ color: f.color }} />
                  <span className="text-[14px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {f.name}
                  </span>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-num text-[12px] text-slate-500">{f.items.length}</span>
                  <button
                    type="button"
                    onClick={() => setFolderToDelete(f)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                    title="حذف پوشه"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </aside>

        <section className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-3.5 sm:p-5 space-y-3 sm:space-y-4">
          {activeFolderId === 'marked' || !activeFolder ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[16px] font-bold text-slate-900 dark:text-slate-100">
                  علاقه‌مندی‌ها ({markedWords.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] p-0.5 text-[12px]">
                    <button
                      type="button"
                      onClick={() => setFavScope('lesson')}
                      className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                        favScope === 'lesson' ? 'bg-indigo-600 text-white' : 'text-slate-500'
                      }`}
                    >
                      درس فعلی
                    </button>
                    <button
                      type="button"
                      onClick={() => setFavScope('book')}
                      className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                        favScope === 'book' ? 'bg-indigo-600 text-white' : 'text-slate-500'
                      }`}
                    >
                      کل کتاب
                    </button>
                  </div>
                  <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] p-0.5 text-[12px]">
                    {([
                      { id: 'all', label: 'همه' },
                      { id: 'heart', label: '❤️' },
                      { id: 'star', label: '⭐' },
                      { id: 'fire', label: '🔥' },
                    ] as const).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setFavFilter(p.id)}
                        className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                          favFilter === p.id ? 'bg-white dark:bg-indigo-500/25 shadow-xs' : 'text-slate-500'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  {markedWords.length > 0 && (
                    <button
                      type="button"
                      onClick={() => exportJson(markedWords, `jd-favorites-${favFilter}.json`)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[12px] font-semibold cursor-pointer"
                      title="خروجی JSON"
                    >
                      <Download className="w-3.5 h-3.5" />
                      خروجی
                    </button>
                  )}
                </div>
              </div>
              {markedEntries.length === 0 ? (
                <p className="text-[13.5px] text-slate-500 dark:text-slate-400 py-8 text-center">
                  هنوز لغتی با این فیلتر نشان‌دار نشده است.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#232C3F]/70">
                  {markedEntries.map(({ word: w, lesson: wl }) => (
                    <div key={`${wl.id}-${w.id}`} className="py-3 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onInspectWord(w, wl)}
                        className="text-right min-w-0 flex-1 cursor-pointer"
                      >
                        <p
                          dir="ltr"
                          className="font-de text-[15px] font-bold text-slate-900 dark:text-slate-50 text-right"
                        >
                          {w.art && w.art !== '–' ? `${w.art} ${w.de}` : w.de}
                        </p>
                        <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5">
                          {w.fa} · <span className="text-[11px] text-slate-400">{wl.title}</span>
                        </p>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {w.heart && <Heart className="w-3.5 h-3.5 text-rose-500" fill="currentColor" />}
                        {w.star && <Star className="w-3.5 h-3.5 text-amber-500" fill="currentColor" />}
                        {w.fire && <Flame className="w-3.5 h-3.5 text-orange-500" fill="currentColor" />}
                        <button
                          type="button"
                          onClick={() =>
                            speakGerman(w.art && w.art !== '–' ? `${w.art} ${w.de}` : w.de, w.audioUrl)
                          }
                          className="p-1.5 text-slate-500 hover:text-indigo-500 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              {editingFolder ? (
                <form
                  onSubmit={submitEditFolder}
                  className="rounded-xl border border-indigo-500/30 bg-slate-50 dark:bg-[#0d1224] p-3.5 flex flex-wrap items-center gap-2.5"
                >
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="نام جدید پوشه..."
                    autoFocus
                    className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg text-[13.5px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white"
                  />
                  <div className="flex items-center gap-1">
                    {FOLDER_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setEditColor(c)}
                        className={`w-5.5 h-5.5 rounded-full border-2 cursor-pointer ${
                          editColor === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label="انتخاب رنگ"
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[12.5px] font-bold bg-indigo-600 text-white cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    ذخیره
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingFolder(false)}
                    className="p-1.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                    aria-label="انصراف"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Folder className="w-5 h-5 shrink-0" style={{ color: activeFolder.color }} />
                    <h2 className="text-[17px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {activeFolder.name}
                    </h2>
                    <span className="font-mono-num text-[12px] text-slate-400">
                      ({activeFolder.items.length})
                    </span>
                    {onUpdateFolder && (
                      <button
                        type="button"
                        onClick={() => startEditFolder(activeFolder)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-500 hover:bg-indigo-500/10 cursor-pointer"
                        title="ویرایش نام و رنگ پوشه"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {lesson && onAddItemsToFolder && (
                      <button
                        type="button"
                        onClick={() => setShowLessonPicker((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        افزودن از لغات درس
                      </button>
                    )}
                    {activeFolder.items.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onPracticeFolder(activeFolder.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        تمرین در فلش‌کارت
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setFolderToDelete(activeFolder)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      حذف پوشه
                    </button>
                  </div>
                </div>
              )}

              {/* Quick Picker to add words from current lesson */}
              {showLessonPicker && lesson && book && onAddItemsToFolder && (
                <div className="rounded-2xl border border-indigo-500/25 bg-slate-50 dark:bg-[#0d1224] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100">
                      انتخاب لغات از درس «{lesson.title}»
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowLessonPicker(false)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder="جستجوی لغت برای افزودن..."
                      className="w-full pr-9 pl-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white"
                    />
                  </div>
                  {lessonWordCandidates.length === 0 ? (
                    <p className="text-[12.5px] text-slate-500 text-center py-3">
                      همه لغات این درس در این پوشه قرار دارند یا نتیجه‌ای پیدا نشد.
                    </p>
                  ) : (
                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-800">
                      {lessonWordCandidates.map((w) => (
                        <div key={w.id} className="py-2 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p dir="ltr" className="font-de text-[13.5px] font-bold text-slate-900 dark:text-white text-right truncate">
                              {w.art && w.art !== '–' ? `${w.art} ${w.de}` : w.de}
                            </p>
                            <p className="text-[12px] text-slate-500 truncate">{w.fa}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onAddItemsToFolder(activeFolder.id, [
                                {
                                  type: 'word',
                                  refId: w.id,
                                  bookId: book.id,
                                  lessonId: lesson.id,
                                  lessonTitle: lesson.title,
                                  source: 'لغت',
                                  de: w.de,
                                  fa: w.fa,
                                  art: w.art,
                                  plural: w.plural,
                                  ex: w.ex,
                                  exMean: w.exMean,
                                },
                              ])
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-bold bg-indigo-600 text-white hover:bg-indigo-500 cursor-pointer shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                            افزودن
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Search & Type Filter inside folder */}
              {activeFolder.items.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={itemSearch}
                      onChange={(e) => setItemSearch(e.target.value)}
                      placeholder="جستجو در محتوای پوشه..."
                      className="w-full pr-9 pl-3 py-1.5 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] p-0.5 text-[12px]">
                    {([
                      { id: 'all', label: 'همه' },
                      { id: 'word', label: 'لغات' },
                      { id: 'sentence', label: 'جملات' },
                    ] as const).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setItemTypeFilter(t.id)}
                        className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                          itemTypeFilter === t.id ? 'bg-indigo-600 text-white' : 'text-slate-500'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {filteredFolderItems.length === 0 ? (
                <p className="text-[13.5px] text-slate-500 dark:text-slate-400 py-8 text-center">
                  {activeFolder.items.length === 0
                    ? 'این پوشه خالی است. از بخش لغات درس یا دکمه «افزودن از لغات درس» موارد دلخواهتان را قرار دهید.'
                    : 'موردی با این فیلتر یافت نشد.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#232C3F]/70">
                  {filteredFolderItems.map((it) => {
                    const pluralText = formatPluralDisplay(it.plural);
                    return (
                      <div key={it.key} className="py-3 flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap justify-end" dir="ltr">
                            <p className="font-de text-[15px] font-semibold text-slate-900 dark:text-slate-50 text-right">
                              {it.art && it.art !== '–' ? `${it.art} ${it.de}` : it.de}
                            </p>
                            {pluralText && (
                              <span
                                dir="rtl"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/12 text-amber-700 dark:text-amber-300"
                              >
                                جمع: <span dir="ltr" className="font-de">{pluralText}</span>
                              </span>
                            )}
                          </div>
                          <p className="text-[13.5px] text-slate-600 dark:text-slate-300">{it.fa}</p>
                          <p className="text-[11px] text-slate-400">
                            {[it.lessonTitle, it.source].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => speakGerman(it.de)}
                            className="p-1.5 text-slate-500 hover:text-indigo-500 cursor-pointer"
                            title="شنیدن"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                          {it.type !== 'word' && (
                            <button
                              type="button"
                              onClick={() =>
                                onAnalyze({ id: it.key, de: it.de, fa: it.fa }, it.source)
                              }
                              className="text-[11.5px] font-semibold text-indigo-600 dark:text-indigo-400 px-2 cursor-pointer"
                            >
                              تحلیل
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveItem(activeFolder.id, it.key)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="خروج از پوشه (لغت اصلی حفظ می‌شود)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Media Hub from JSON */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-3.5 sm:p-5 space-y-3 sm:space-y-4">
        <div>
          <h2 className="text-[16px] font-bold text-slate-900 dark:text-slate-100">
            مرکز رسانه درس (ویدیو و فایل صوتی)
          </h2>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {videos.length} مجموعه ویدیو · {audioCols.length} مجموعه صوتی
          </p>
        </div>

        {videos.length === 0 && audioCols.length === 0 ? (
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400 py-4">
            در فایل JSON این درس ویدیو یا فایل صوتی مجزا تعریف نشده است. اگر در نسخه‌های بعدی JSON اضافه کنید به‌صورت خودکار اینجا نمایش داده می‌شوند.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {videos.map((v) => (
              <div
                key={v.id}
                className="rounded-xl border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] p-4 space-y-2"
              >
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-[13px] font-semibold">
                  <Video className="w-4 h-4" />
                  <span>{v.title}</span>
                </div>
                {v.description && (
                  <p className="text-[12.5px] text-slate-600 dark:text-slate-300">{v.description}</p>
                )}
                {v.url && (
                  <a
                    href={v.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    باز کردن ویدیو
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
            {audioCols.map((ac) => (
              <div
                key={ac.id}
                className="rounded-xl border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] p-4 space-y-2"
              >
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-[13px] font-semibold">
                  <Headphones className="w-4 h-4" />
                  <span>{ac.title}</span>
                </div>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {ac.episodes?.length || 0} قسمت صوتی
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <DeleteFolderModal
        folder={folderToDelete}
        onCancel={() => setFolderToDelete(null)}
        onConfirm={(folderId, deleteWordsToo) => {
          onDeleteFolder(folderId, deleteWordsToo);
          if (activeFolderId === folderId) setActiveFolderId('marked');
          setFolderToDelete(null);
        }}
      />
    </div>
  );
};
