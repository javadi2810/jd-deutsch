'use client';

import React, { useMemo, useRef, useState } from 'react';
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
  Upload,
  Search,
  Plus,
  Copy,
  ArrowLeftRight,
  CheckSquare,
  Square,
  ArrowUpDown,
} from 'lucide-react';
import type {
  BookData,
  CustomFolder,
  FolderScopeSection,
  LessonData,
  SavedBookmarkItem,
  SentenceObj,
  WordItem,
} from '../types';
import { formatPluralDisplay, speakGerman } from '../lib/audio';
import { DeleteFolderModal } from './DeleteFolderModal';
import { ColorSwatchPicker } from './ColorSwatchPicker';

interface SavedFoldersViewProps {
  book?: BookData | null;
  lesson: LessonData | null;
  folders: CustomFolder[];
  onCreateFolder: (
    name: string,
    color: string,
    scope?: { section?: FolderScopeSection; bookId?: string; lessonId?: string }
  ) => string;
  onUpdateFolder?: (folderId: string, name: string, color: string) => void;
  onDeleteFolder: (folderId: string, deleteWordsToo?: boolean) => void;
  onDuplicateFolder?: (folderId: string) => string | undefined;
  onImportFolder?: (folder: { name: string; color?: string; items: SavedBookmarkItem[] }) => string | undefined;
  onRemoveItem: (folderId: string, key: string) => void;
  onRemoveItemsBulk?: (folderId: string, keys: string[]) => void;
  onMoveItems?: (sourceFolderId: string, targetFolderId: string, keys: string[], copyOnly?: boolean) => void;
  onAddItemsToFolder?: (folderId: string, items: Array<Omit<SavedBookmarkItem, 'key'>>) => void;
  onPracticeFolder: (folderId: string) => void;
  onInspectWord: (word: WordItem, lesson: LessonData) => void;
  onAnalyze: (sentence: SentenceObj, sourceLabel?: string) => void;
}

const FOLDER_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#0ea5e9', '#a855f7'];

function getRealArticle(art?: string | null): 'der' | 'die' | 'das' | null {
  const clean = (art || '').trim().toLowerCase();
  return clean === 'der' || clean === 'die' || clean === 'das' ? clean : null;
}

function displayWithRealArt(de: string, art?: string | null): string {
  const real = getRealArticle(art);
  return real ? `${real} ${de}` : de;
}

type SortMode = 'default' | 'de-asc' | 'fa-asc' | 'type';
type TypeFilter = 'all' | 'der' | 'die' | 'das' | 'sentence';

export const SavedFoldersView: React.FC<SavedFoldersViewProps> = ({
  book,
  lesson,
  folders,
  onCreateFolder,
  onUpdateFolder,
  onDeleteFolder,
  onDuplicateFolder,
  onImportFolder,
  onRemoveItem,
  onRemoveItemsBulk,
  onMoveItems,
  onAddItemsToFolder,
  onPracticeFolder,
  onInspectWord,
  onAnalyze,
}) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState(FOLDER_COLORS[0]);
  const [activeFolderId, setActiveFolderId] = useState<string>(folders[0]?.id || 'marked');
  const [sectionTab, setSectionTab] = useState<'saved' | 'words' | 'flashcards' | 'reading' | 'dictionary' | 'all'>('saved');
  const [folderQuery, setFolderQuery] = useState('');
  const [editingFolder, setEditingFolder] = useState(false);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(FOLDER_COLORS[0]);
  const [favScope, setFavScope] = useState<'lesson' | 'book'>('book');
  const [favFilter, setFavFilter] = useState<'all' | 'heart' | 'star' | 'fire'>('all');
  const [itemSearch, setItemSearch] = useState('');
  const [itemTypeFilter, setItemTypeFilter] = useState<TypeFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [bulkTargetFolderId, setBulkTargetFolderId] = useState<string>('');
  const [folderToDelete, setFolderToDelete] = useState<CustomFolder | null>(null);
  const [showLessonPicker, setShowLessonPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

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
  const otherFolders = useMemo(
    () => folders.filter((f) => f.id !== activeFolderId),
    [folders, activeFolderId]
  );
  const videos = Array.isArray(lesson?.videos) ? lesson.videos : [];
  const audioCols = Array.isArray(lesson?.audioCollections) ? lesson.audioCollections : [];

  const sectionScopedFolders = useMemo(() => {
    if (sectionTab === 'all') return folders;
    return folders.filter((f) => {
      if (sectionTab === 'saved') {
        return !f.section || f.section === 'saved';
      }
      return f.section === sectionTab;
    });
  }, [folders, sectionTab]);

  const filteredFolders = useMemo(() => {
    const q = folderQuery.trim().toLowerCase();
    if (!q) return sectionScopedFolders;
    return sectionScopedFolders.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.items.some((it) => it.de.toLowerCase().includes(q) || it.fa.toLowerCase().includes(q))
    );
  }, [sectionScopedFolders, folderQuery]);

  const folderStats = useMemo(() => {
    if (!activeFolder) return { words: 0, sentences: 0, der: 0, die: 0, das: 0 };
    let words = 0;
    let sentences = 0;
    let der = 0;
    let die = 0;
    let das = 0;
    for (const it of activeFolder.items) {
      if (it.type === 'word') words += 1;
      else sentences += 1;
      const art = getRealArticle(it.art);
      if (art === 'der') der += 1;
      else if (art === 'die') die += 1;
      else if (art === 'das') das += 1;
    }
    return { words, sentences, der, die, das };
  }, [activeFolder]);

  const filteredFolderItems = useMemo(() => {
    if (!activeFolder) return [];
    const q = itemSearch.trim().toLowerCase();
    const list = activeFolder.items.filter((it) => {
      if (itemTypeFilter === 'sentence' && it.type === 'word') return false;
      if (itemTypeFilter === 'der' && getRealArticle(it.art) !== 'der') return false;
      if (itemTypeFilter === 'die' && getRealArticle(it.art) !== 'die') return false;
      if (itemTypeFilter === 'das' && getRealArticle(it.art) !== 'das') return false;
      if (!q) return true;
      return (
        it.de.toLowerCase().includes(q) ||
        it.fa.toLowerCase().includes(q) ||
        (it.lessonTitle || '').toLowerCase().includes(q)
      );
    });
    if (sortMode === 'de-asc') return [...list].sort((a, b) => a.de.localeCompare(b.de, 'de'));
    if (sortMode === 'fa-asc') return [...list].sort((a, b) => a.fa.localeCompare(b.fa, 'fa'));
    if (sortMode === 'type') return [...list].sort((a, b) => a.type.localeCompare(b.type));
    return list;
  }, [activeFolder, itemSearch, itemTypeFilter, sortMode]);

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
      .slice(0, 80);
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

  const handleImportFile = (file: File | null) => {
    if (!file || !onImportFolder) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as Partial<CustomFolder> | SavedBookmarkItem[];
        if (Array.isArray(parsed)) {
          const id = onImportFolder({
            name: file.name.replace(/\.json$/i, '') || 'پوشه واردشده',
            color: FOLDER_COLORS[0],
            items: parsed.filter((x) => x && typeof x.de === 'string'),
          });
          if (id) setActiveFolderId(id);
        } else if (parsed && Array.isArray(parsed.items)) {
          const id = onImportFolder({
            name: parsed.name || file.name.replace(/\.json$/i, '') || 'پوشه واردشده',
            color: parsed.color || FOLDER_COLORS[0],
            items: parsed.items.filter((x) => x && typeof x.de === 'string'),
          });
          if (id) setActiveFolderId(id);
        } else {
          setImportError('ساختار فایل JSON نامعتبر است.');
        }
      } catch {
        setImportError('خطا در خواندن فایل JSON.');
      }
    };
    reader.readAsText(file);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const newId = onCreateFolder(trimmed, color, {
      section: sectionTab === 'all' ? 'saved' : sectionTab,
      bookId: sectionTab === 'words' ? book?.id : undefined,
      lessonId: sectionTab === 'words' ? lesson?.id : undefined,
    });
    setName('');
    setActiveFolderId(newId);
    setEditingFolder(false);
    setSelectedKeys([]);
  };

  const switchFolder = (id: string) => {
    setActiveFolderId(id);
    setEditingFolder(false);
    setShowLessonPicker(false);
    setSelectedKeys([]);
    setItemSearch('');
    setItemTypeFilter('all');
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

  const toggleSelectKey = (key: string) => {
    setSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const allVisibleSelected =
    filteredFolderItems.length > 0 && filteredFolderItems.every((it) => selectedKeys.includes(it.key));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedKeys([]);
    } else {
      setSelectedKeys(filteredFolderItems.map((it) => it.key));
    }
  };

  const resolvedBulkTarget = bulkTargetFolderId || otherFolders[0]?.id || '';

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header & Create Folder Bar */}
      <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-[20px] sm:text-[22px] font-extrabold text-slate-900 dark:text-slate-100">
              مدیریت حرفه‌ای پوشه‌ها و دسته‌بندی‌ها
            </h1>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {folders.length} پوشه · {folders.reduce((s, f) => s + f.items.length, 0)} مورد ذخیره‌شده · {markedWords.length} لغت نشان‌دار
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onImportFolder && (
              <>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    handleImportFile(e.target.files?.[0] || null);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  ورود پوشه
                </button>
              </>
            )}
            <form onSubmit={handleCreate} className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="نام پوشه جدید (مثل لغات سفر)..."
                className="w-full sm:flex-1 min-w-0 h-9 px-3.5 rounded-xl text-[13px] border border-slate-200 dark:border-[#232C3F] bg-[#F7F8FA] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/35"
              />
              <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
                <ColorSwatchPicker
                  value={color}
                  onChange={setColor}
                  colors={FOLDER_COLORS}
                  label="رنگ پوشه"
                />
                <button
                  type="submit"
                  disabled={!name.trim()}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
                >
                  <FolderPlus className="w-4 h-4" />
                  ایجاد
                </button>
              </div>
            </form>
          </div>
        </div>
        {importError && (
          <p className="text-[12.5px] font-semibold text-rose-500">{importError}</p>
        )}
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Sidebar: Folder Tree & Search */}
        <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] overflow-hidden">
          {/* Section Scope Tabs */}
          <div className="p-2.5 border-b border-slate-100 dark:border-[#232C3F]/80 flex flex-wrap gap-1">
            {(
              [
                { id: 'saved', label: 'ذخیره‌شده' },
                { id: 'words', label: 'لغات' },
                { id: 'flashcards', label: 'فلش‌کارت' },
                { id: 'reading', label: 'متون' },
                { id: 'dictionary', label: 'دیکشنری' },
                { id: 'all', label: 'همه' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSectionTab(t.id);
                  setSelectedKeys([]);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  sectionTab === t.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-[#0B0F17] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {sectionScopedFolders.length >= 2 && (
            <div className="p-3 border-b border-slate-100 dark:border-[#232C3F]/80">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={folderQuery}
                  onChange={(e) => setFolderQuery(e.target.value)}
                  placeholder="جست‌وجو در پوشه‌های این بخش..."
                  className="w-full pr-8 pl-3 py-1.5 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          <div className="divide-y divide-slate-100 dark:divide-[#232C3F]/70 max-h-[600px] overflow-y-auto">
            <button
              type="button"
              onClick={() => switchFolder('marked')}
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

            {filteredFolders.length === 0 ? (
              <p className="px-4 py-6 text-[13px] text-slate-500 text-center">
                {folders.length === 0
                  ? 'هنوز پوشه‌ای نساخته‌اید. از بالا اولین پوشه را ایجاد کنید.'
                  : 'پوشه‌ای با این جست‌وجو پیدا نشد.'}
              </p>
            ) : (
              filteredFolders.map((f) => {
                const isSelected = activeFolderId === f.id;
                const wCount = f.items.filter((x) => x.type === 'word').length;
                const sCount = f.items.length - wCount;
                return (
                  <div
                    key={f.id}
                    className={`flex items-center justify-between gap-2 px-4 py-3 transition-colors ${
                      isSelected
                        ? 'bg-indigo-500/10 dark:bg-indigo-500/15'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => switchFolder(f.id)}
                      className="flex-1 min-w-0 text-right flex items-center gap-2.5 cursor-pointer"
                    >
                      <Folder className="w-4 h-4 shrink-0" style={{ color: f.color }} />
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {f.name}
                        </p>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {wCount} لغت{sCount > 0 ? ` · ${sCount} جمله` : ''}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-mono-num text-[12px] font-bold text-slate-500 ml-1">
                        {f.items.length}
                      </span>
                      {onDuplicateFolder && (
                        <button
                          type="button"
                          onClick={() => {
                            const newId = onDuplicateFolder(f.id);
                            if (newId) switchFolder(newId);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-500 hover:bg-indigo-500/10 cursor-pointer"
                          title="کپی پوشه"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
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
                );
              })
            )}
          </div>
        </aside>

        {/* Right Detail Panel */}
        <section className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-4 sm:p-5 space-y-4">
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
                          {displayWithRealArt(w.de, w.art)}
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
                          onClick={() => speakGerman(displayWithRealArt(w.de, w.art), w.audioUrl)}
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
              {/* Active Folder Header / Inline Rename */}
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
                    className="flex-1 min-w-[160px] h-9 px-3 rounded-lg text-[13.5px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white"
                  />
                  <ColorSwatchPicker
                    value={editColor}
                    onChange={setEditColor}
                    colors={FOLDER_COLORS}
                    label="انتخاب رنگ پوشه"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 h-9 px-3 rounded-lg text-[12.5px] font-bold bg-indigo-600 text-white cursor-pointer shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    ذخیره
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingFolder(false)}
                    className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <div className="space-y-3 pb-3 border-b border-slate-100 dark:border-[#232C3F]/80">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${activeFolder.color}20`, color: activeFolder.color }}
                      >
                        <Folder className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h2 className="text-[17px] font-extrabold text-slate-900 dark:text-slate-100 truncate">
                            {activeFolder.name}
                          </h2>
                          {onUpdateFolder && (
                            <button
                              type="button"
                              onClick={() => startEditFolder(activeFolder)}
                              className="p-1 rounded-lg text-slate-400 hover:text-indigo-500 hover:bg-indigo-500/10 cursor-pointer"
                              title="ویرایش نام و رنگ پوشه"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-[11.5px] text-slate-500 tabular-nums">
                          {folderStats.words} لغت · {folderStats.sentences} جمله
                          {folderStats.der + folderStats.die + folderStats.das > 0
                            ? ` · der:${folderStats.der} / die:${folderStats.die} / das:${folderStats.das}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {lesson && onAddItemsToFolder && (
                        <button
                          type="button"
                          onClick={() => setShowLessonPicker((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          افزودن از درس
                        </button>
                      )}
                      {activeFolder.items.length > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => onPracticeFolder(activeFolder.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                          >
                            <Layers className="w-3.5 h-3.5" />
                            فلش‌کارت
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              exportJson(activeFolder, `jd-folder-${activeFolder.name.replace(/\s+/g, '-')}.json`)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[12px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                            title="خروجی JSON پوشه"
                          >
                            <Download className="w-3.5 h-3.5" />
                            خروجی
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setFolderToDelete(activeFolder)}
                        className="p-1.5 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        title="حذف پوشه"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Quick Lesson Picker */}
              {showLessonPicker && lesson && book && onAddItemsToFolder && (
                <div className="rounded-2xl border border-indigo-500/25 bg-slate-50 dark:bg-[#0d1224] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100">
                      افزودن از درس «{lesson.title}» ({lessonWordCandidates.length} لغت جدید)
                    </p>
                    <div className="flex items-center gap-2">
                      {lessonWordCandidates.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onAddItemsToFolder(
                              activeFolder.id,
                              lessonWordCandidates.map((w) => ({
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
                              }))
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11.5px] font-bold cursor-pointer"
                        >
                          افزودن همه ({lessonWordCandidates.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowLessonPicker(false)}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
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
                              {displayWithRealArt(w.de, w.art)}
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

              {/* Search, Filter & Sort Toolbar */}
              {activeFolder.items.length > 0 && (
                <div className="space-y-2.5">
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
                    <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] px-2 h-8.5">
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                      <select
                        value={sortMode}
                        onChange={(e) => setSortMode(e.target.value as SortMode)}
                        className="bg-transparent text-[12px] font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                      >
                        <option value="default">ترتیب پیش‌فرض</option>
                        <option value="de-asc">الفبای آلمانی</option>
                        <option value="fa-asc">الفبای فارسی</option>
                        <option value="type">نوع مورد</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex flex-wrap rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] p-0.5 text-[11.5px]">
                      {([
                        { id: 'all', label: 'همه' },
                        { id: 'der', label: 'der' },
                        { id: 'die', label: 'die' },
                        { id: 'das', label: 'das' },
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

                    <button
                      type="button"
                      onClick={toggleSelectAllVisible}
                      className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-500 cursor-pointer"
                    >
                      {allVisibleSelected ? (
                        <CheckSquare className="w-4 h-4 text-indigo-500" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                      {allVisibleSelected ? 'لغو انتخاب همه' : 'انتخاب همه'}
                    </button>
                  </div>

                  {/* Bulk Action Bar */}
                  {selectedKeys.length > 0 && (
                    <div className="rounded-xl border border-indigo-500/35 bg-indigo-500/8 p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[12.5px] font-extrabold text-indigo-700 dark:text-indigo-200">
                        {selectedKeys.length} مورد انتخاب شده
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {otherFolders.length > 0 && onMoveItems && (
                          <>
                            <select
                              value={resolvedBulkTarget}
                              onChange={(e) => setBulkTargetFolderId(e.target.value)}
                              className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1224] text-[12px]"
                            >
                              {otherFolders.map((of) => (
                                <option key={of.id} value={of.id}>
                                  {of.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                onMoveItems(activeFolder.id, resolvedBulkTarget, selectedKeys, false);
                                setSelectedKeys([]);
                              }}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-indigo-600 text-white text-[12px] font-bold cursor-pointer"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                              انتقال
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onMoveItems(activeFolder.id, resolvedBulkTarget, selectedKeys, true);
                                setSelectedKeys([]);
                              }}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-indigo-500/40 text-indigo-700 dark:text-indigo-200 text-[12px] font-bold cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              کپی
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (onRemoveItemsBulk) onRemoveItemsBulk(activeFolder.id, selectedKeys);
                            else selectedKeys.forEach((k) => onRemoveItem(activeFolder.id, k));
                            setSelectedKeys([]);
                          }}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-rose-600 text-white text-[12px] font-bold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          حذف انتخاب‌شده‌ها
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Items List */}
              {filteredFolderItems.length === 0 ? (
                <p className="text-[13.5px] text-slate-500 dark:text-slate-400 py-8 text-center">
                  {activeFolder.items.length === 0
                    ? 'این پوشه خالی است. از بخش لغات درس یا دکمه «افزودن از درس» موارد دلخواهتان را قرار دهید.'
                    : 'موردی با این فیلتر یافت نشد.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#232C3F]/70">
                  {filteredFolderItems.map((it) => {
                    const pluralText = formatPluralDisplay(it.plural);
                    const checked = selectedKeys.includes(it.key);
                    const shownDe = displayWithRealArt(it.de, it.art);
                    return (
                      <div
                        key={it.key}
                        className={`py-3 flex items-start justify-between gap-2.5 rounded-xl px-1.5 transition-colors ${
                          checked ? 'bg-indigo-500/8' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleSelectKey(it.key)}
                          className="mt-1 shrink-0 text-slate-400 hover:text-indigo-500 cursor-pointer"
                          aria-label="انتخاب مورد"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-indigo-600" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap justify-end" dir="ltr">
                            <p className="font-de text-[15px] font-semibold text-slate-900 dark:text-slate-50 text-right">
                              {shownDe}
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
                            onClick={() => speakGerman(shownDe)}
                            className="p-1.5 text-slate-500 hover:text-indigo-500 cursor-pointer"
                            title="شنیدن"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                          {otherFolders.length > 0 && onMoveItems && (
                            <button
                              type="button"
                              onClick={() =>
                                onMoveItems(activeFolder.id, resolvedBulkTarget, [it.key], false)
                              }
                              className="p-1.5 text-slate-400 hover:text-indigo-500 cursor-pointer"
                              title={`انتقال سریع به «${otherFolders.find((o) => o.id === resolvedBulkTarget)?.name || 'پوشه دیگر'}»`}
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                            </button>
                          )}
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
          if (activeFolderId === folderId) switchFolder('marked');
          setFolderToDelete(null);
        }}
      />
    </div>
  );
};
