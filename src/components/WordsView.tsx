'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Volume2,
  Heart,
  Star,
  Flame,
  Plus,
  X,
  SearchCheck,
  Bookmark,
  LayoutGrid,
  List,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Square,
  ChevronDown,
  ChevronUp,
  Shuffle,
  Headphones,
  Folder,
  FolderPlus,
  CheckSquare,
  Square as SquareOutline,
  Sparkles,
  Loader2,
  Send,
  CheckCircle2,
} from 'lucide-react';
import type {
  BookData,
  CustomFolder,
  FolderScopeSection,
  LessonData,
  SavedBookmarkItem,
  SentenceObj,
  UserSettings,
  WordItem,
} from '../types';
import {
  articleSoftBgClass,
  formatPluralDisplay,
  getWordExamples,
  isNounArticle,
  speakGerman,
  speakGermanAsync,
  speakPersianAsync,
  stopSpeaking,
  waitMs,
} from '../lib/audio';
import { hasRichAnalysis } from '../lib/analyzer';

import { ColorSwatchPicker } from './ColorSwatchPicker';

interface WordsViewProps {
  book: BookData | null;
  lesson: LessonData | null;
  folders?: CustomFolder[];
  settings?: UserSettings;
  onInspectWord: (word: WordItem, lesson: LessonData) => void;
  onToggleMark: (wordId: string, lessonId: string, mark: 'heart' | 'star' | 'fire') => void;
  onAddWord: (word: Omit<WordItem, 'id' | 'srs' | 'status'>, targetFolderId?: string) => void;
  onBookmark: (item: Omit<SavedBookmarkItem, 'key'>) => void;
  onAddItemsToFolder?: (folderId: string, items: Array<Omit<SavedBookmarkItem, 'key'>>) => void;
  onCreateFolder?: (
    name: string,
    color: string,
    scope?: { section?: FolderScopeSection; bookId?: string; lessonId?: string }
  ) => string;
  onAnalyze: (sentence: SentenceObj, sourceLabel?: string) => void;
  onOpenCompleteLesson?: () => void;
}

const FOLDER_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#0ea5e9', '#a855f7'];

type AutoPlayMode = 'word' | 'word-first-ex' | 'word-all-ex' | 'word-fa';

const STATUS_LABEL: Record<string, string> = {
  new: 'جدید',
  learning: 'یادگیری',
  bad: 'تکرار',
  medium: 'متوسط',
  good: 'خوب',
  mastered: 'مسلط',
};

function artTopBorder(art?: string): string {
  const a = String(art || '').trim().toLowerCase();
  if (a === 'der') return 'border-t-sky-500';
  if (a === 'die') return 'border-t-rose-500';
  if (a === 'das') return 'border-t-emerald-500';
  return 'border-t-indigo-400';
}

export const WordsView: React.FC<WordsViewProps> = ({
  book,
  lesson,
  folders = [],
  settings,
  onInspectWord,
  onToggleMark,
  onAddWord,
  onBookmark,
  onAddItemsToFolder,
  onCreateFolder,
  onAnalyze,
  onOpenCompleteLesson,
}) => {
  const showPlural = settings?.showPlural ?? true;
  const showIpa = settings?.showIpa ?? true;
  const showTransDefault = settings?.showTranslationByDefault ?? true;

  const [query, setQuery] = useState('');
  const [artFilter, setArtFilter] = useState<'all' | 'der' | 'die' | 'das' | 'none'>('all');
  const [stateFilter, setStateFilter] = useState<'all' | 'due' | 'mastered' | 'marked'>('all');
  const [catFilter, setCatFilter] = useState('all');
  const [folderFilter, setFolderFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [showAdd, setShowAdd] = useState(false);
  const [expandedWordIds, setExpandedWordIds] = useState<Record<string, boolean>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [showAllExDefault, setShowAllExDefault] = useState(false);

  // Bulk select mode for organizing words into personal folders
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [bulkFolderId, setBulkFolderId] = useState<string>('');
  const [bulkNewFolderName, setBulkNewFolderName] = useState('');

  // Dedicated Create Folder + Easy Word Picker Modal
  const [showCreateFolderModal, setShowCreateFolderModal] = useState(false);
  const [modalFolderName, setModalFolderName] = useState('');
  const [modalFolderColor, setModalFolderColor] = useState(FOLDER_COLORS[0]);
  const [modalSearch, setModalSearch] = useState('');
  const [modalArtFilter, setModalArtFilter] = useState<'all' | 'der' | 'die' | 'das'>('all');
  const [modalSelectedIds, setModalSelectedIds] = useState<Record<string, boolean>>({});

  // Add word form
  const [newArt, setNewArt] = useState('der');
  const [newDe, setNewDe] = useState('');
  const [newPlural, setNewPlural] = useState('');
  const [newFa, setNewFa] = useState('');
  const [newCat, setNewCat] = useState('');
  const [newEx, setNewEx] = useState('');
  const [newExMean, setNewExMean] = useState('');
  const [newTargetFolderId, setNewTargetFolderId] = useState('');
  // AI Word Auto-Fill + Conversational Edit state
  const [aiDraft, setAiDraft] = useState<Partial<WordItem> | null>(null);
  const [aiWordBusy, setAiWordBusy] = useState(false);
  const [aiWordError, setAiWordError] = useState<string | null>(null);
  const [aiWordSource, setAiWordSource] = useState<'dictionary' | 'ai' | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<
    Array<{
      wordKey: string;
      de: string;
      art: string;
      plural: string;
      fa: string;
      difficulty: string;
      usageCount: number;
      draft: Partial<WordItem>;
    }>
  >([]);
  const [aiEditMsg, setAiEditMsg] = useState('');

  // Sequential Auto-Play Queue State
  const [playerOpen, setPlayerOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playIdx, setPlayIdx] = useState(0);
  const [playMode, setPlayMode] = useState<AutoPlayMode>(
    settings?.readPersianInAutoPlay ? 'word-fa' : 'word-first-ex'
  );
  const [playRate, setPlayRate] = useState(settings?.speechRate ?? 0.9);
  const [playRepeat, setPlayRepeat] = useState<1 | 2>(settings?.defaultRepeat ?? 1);
  const [playDelay, setPlayDelay] = useState(settings?.defaultDelayMs ?? 1200);
  const [playShuffle, setPlayShuffle] = useState(false);
  const [activeSubLine, setActiveSubLine] = useState<string>('');
  const playRunIdRef = useRef(0);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (!settings) return;
    setPlayRate(settings.speechRate);
    setPlayRepeat(settings.defaultRepeat);
    setPlayDelay(settings.defaultDelayMs);
  }, [settings?.speechRate, settings?.defaultRepeat, settings?.defaultDelayMs]);

  const words = lesson?.words || [];

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const w of words) {
      if (w.category) set.add(w.category);
    }
    return Array.from(set);
  }, [words]);

  // Only folders scoped to Words section of this book/lesson (plus legacy untagged folders matching this lesson)
  const scopedFolders = useMemo(() => {
    return folders.filter((f) => {
      if (f.section) {
        if (f.section !== 'words') return false;
        if (f.bookId && book?.id && f.bookId !== book.id) return false;
        if (f.lessonId && lesson?.id && f.lessonId !== lesson.id) return false;
        return true;
      }
      // Legacy folder with no section tag: show only if empty or contains words from this lesson
      if (f.items.length === 0) return true;
      return f.items.some(
        (it) =>
          it.type === 'word' &&
          (!lesson?.id || !it.lessonId || it.lessonId === lesson.id) &&
          (!book?.id || !it.bookId || it.bookId === book.id)
      );
    });
  }, [folders, book?.id, lesson?.id]);

  useEffect(() => {
    if (!scopedFolders.some((f) => f.id === bulkFolderId)) {
      setBulkFolderId(scopedFolders[0]?.id || '');
    }
    if (folderFilter !== 'all' && folderFilter !== 'unassigned' && !scopedFolders.some((f) => f.id === folderFilter)) {
      setFolderFilter('all');
    }
  }, [scopedFolders, bulkFolderId, folderFilter]);

  const wordFoldersMap = useMemo(() => {
    const map = new Map<string, CustomFolder[]>();
    for (const f of scopedFolders) {
      for (const it of f.items) {
        if (it.type === 'word' && it.refId) {
          const arr = map.get(it.refId) || [];
          arr.push(f);
          map.set(it.refId, arr);
        }
      }
    }
    return map;
  }, [scopedFolders]);

  const modalCandidates = useMemo(() => {
    const q = modalSearch.trim().toLowerCase();
    return words.filter((w) => {
      if (modalArtFilter !== 'all' && (w.art || '').toLowerCase() !== modalArtFilter) return false;
      if (!q) return true;
      return (
        w.de.toLowerCase().includes(q) ||
        w.fa.toLowerCase().includes(q) ||
        (w.plural || '').toLowerCase().includes(q) ||
        (w.category || '').toLowerCase().includes(q) ||
        (w.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [words, modalSearch, modalArtFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    return words.filter((w) => {
      if (artFilter === 'none' && w.art && w.art !== '–') return false;
      if (artFilter !== 'all' && artFilter !== 'none' && w.art?.toLowerCase() !== artFilter) return false;
      if (catFilter !== 'all' && w.category !== catFilter) return false;
      if (folderFilter === 'unassigned' && (wordFoldersMap.get(w.id)?.length || 0) > 0) return false;
      if (folderFilter !== 'all' && folderFilter !== 'unassigned') {
        const memberFolders = wordFoldersMap.get(w.id) || [];
        if (!memberFolders.some((f) => f.id === folderFilter)) return false;
      }
      if (stateFilter === 'due' && w.srs?.nextReview && w.srs.nextReview > now) return false;
      if (stateFilter === 'mastered' && w.status !== 'mastered') return false;
      if (stateFilter === 'marked' && !w.heart && !w.star && !w.fire) return false;
      if (!q) return true;
      return (
        w.de.toLowerCase().includes(q) ||
        w.fa.toLowerCase().includes(q) ||
        (w.plural || '').toLowerCase().includes(q) ||
        (w.ex || '').toLowerCase().includes(q) ||
        (w.extraExamples || []).some((e) => e.de?.toLowerCase().includes(q) || e.fa?.toLowerCase().includes(q)) ||
        (w.contextExamples || []).some((e) => e.de?.toLowerCase().includes(q) || e.fa?.toLowerCase().includes(q)) ||
        (w.category || '').toLowerCase().includes(q) ||
        (w.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [words, query, artFilter, stateFilter, catFilter, folderFilter, wordFoldersMap]);

  const playOrderRef = useRef<WordItem[]>([]);
  useEffect(() => {
    if (!playShuffle) {
      playOrderRef.current = filtered;
    } else {
      const copy = [...filtered];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      playOrderRef.current = copy;
    }
  }, [filtered, playShuffle]);

  const stopQueue = (closeBar = false) => {
    playRunIdRef.current += 1;
    setIsPlaying(false);
    setActiveSubLine('');
    stopSpeaking();
    if (closeBar) setPlayerOpen(false);
  };

  useEffect(() => {
    return () => {
      playRunIdRef.current += 1;
      stopSpeaking();
    };
  }, []);

  const currentPlayingWord = playerOpen ? playOrderRef.current[playIdx] || null : null;

  // Auto-scroll active speaking card into view
  useEffect(() => {
    if (!currentPlayingWord) return;
    const el = cardRefs.current[currentPlayingWord.id];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [currentPlayingWord?.id]);

  // Run sequential auto-play loop
  useEffect(() => {
    if (!isPlaying || !playerOpen) return;
    const queue = playOrderRef.current;
    if (!queue.length) {
      setIsPlaying(false);
      return;
    }

    const myRun = ++playRunIdRef.current;

    const run = async () => {
      for (let i = playIdx; i < queue.length; i++) {
        if (playRunIdRef.current !== myRun) return;
        setPlayIdx(i);
        const w = queue[i];
        const fullDe = w.speak || (w.art && w.art !== '–' ? `${w.art} ${w.de}` : w.de);
        const examples = getWordExamples(w);

        for (let rep = 0; rep < playRepeat; rep++) {
          if (playRunIdRef.current !== myRun) return;
          setActiveSubLine(fullDe);
          await speakGermanAsync(fullDe, w.audioUrl, playRate);
          if (playRunIdRef.current !== myRun) return;

          if (playMode === 'word-fa' && w.fa) {
            await waitMs(350);
            if (playRunIdRef.current !== myRun) return;
            setActiveSubLine(w.fa);
            await speakPersianAsync(w.fa, 1.0);
          } else if (playMode === 'word-first-ex' && examples.length > 0) {
            await waitMs(450);
            if (playRunIdRef.current !== myRun) return;
            setActiveSubLine(examples[0].sentence.de);
            await speakGermanAsync(examples[0].sentence.de, examples[0].sentence.audio, playRate);
          } else if (playMode === 'word-all-ex' && examples.length > 0) {
            for (const ex of examples) {
              await waitMs(450);
              if (playRunIdRef.current !== myRun) return;
              setActiveSubLine(ex.sentence.de);
              await speakGermanAsync(ex.sentence.de, ex.sentence.audio, playRate);
            }
          }

          if (rep + 1 < playRepeat) {
            await waitMs(450);
          }
        }

        if (i + 1 < queue.length) {
          await waitMs(playDelay);
        }
      }

      if (playRunIdRef.current === myRun) {
        setIsPlaying(false);
        setActiveSubLine('');
      }
    };

    void run();

    return () => {
      if (playRunIdRef.current === myRun) {
        playRunIdRef.current += 1;
        stopSpeaking();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, playerOpen, playMode, playRate, playRepeat, playDelay, playShuffle]);

  const startPlayFromWord = (wordId?: string) => {
    const queue = filtered;
    if (!queue.length) return;
    playOrderRef.current = playShuffle ? [...playOrderRef.current] : queue;
    const foundIdx = wordId
      ? playOrderRef.current.findIndex((x) => x.id === wordId)
      : 0;
    const startIdx = foundIdx >= 0 ? foundIdx : 0;
    playRunIdRef.current += 1;
    stopSpeaking();
    setPlayIdx(startIdx);
    setPlayerOpen(true);
    setIsPlaying(false);
    // Queue start on next tick so effect cleanly picks up startIdx
    setTimeout(() => setIsPlaying(true), 20);
  };

  const jumpPlayBy = (delta: number) => {
    const queue = playOrderRef.current;
    if (!queue.length) return;
    const next = (playIdx + delta + queue.length) % queue.length;
    playRunIdRef.current += 1;
    stopSpeaking();
    setPlayIdx(next);
    if (isPlaying) {
      setIsPlaying(false);
      setTimeout(() => setIsPlaying(true), 20);
    }
  };

  const playSingleWordExamples = async (w: WordItem) => {
    stopQueue(false);
    const exList = getWordExamples(w);
    const myRun = ++playRunIdRef.current;
    const fullDe = w.speak || (w.art && w.art !== '–' ? `${w.art} ${w.de}` : w.de);
    await speakGermanAsync(fullDe, w.audioUrl, playRate);
    for (const ex of exList) {
      await waitMs(400);
      if (playRunIdRef.current !== myRun) return;
      await speakGermanAsync(ex.sentence.de, ex.sentence.audio, playRate);
    }
  };

  const applyDraftToFields = (d: Partial<WordItem>) => {
    if (d.art) setNewArt(String(d.art));
    if (d.de) setNewDe(String(d.de));
    if (d.plural) setNewPlural(String(d.plural));
    if (d.fa) setNewFa(String(d.fa));
    if (d.category) setNewCat(String(d.category));
    if (d.ex) setNewEx(String(d.ex));
    if (d.exMean) setNewExMean(String(d.exMean));
  };

  const runAiWordFill = async (editInstruction?: string, forceGenerate = false) => {
    const targetWord =
      newDe.trim() || newFa.trim() || String(aiDraft?.de || aiDraft?.fa || '').trim();
    if (!targetWord) {
      setAiWordError('یک لغت آلمانی یا فارسی (مثل Bahnhof یا ایستگاه قطار) بنویس.');
      return;
    }
    setAiWordBusy(true);
    setAiWordError(null);
    if (forceGenerate) setAiSuggestions([]);
    try {
      const res = await fetch('/api/ai-word-fill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: targetWord,
          germanWord: newDe.trim() || undefined,
          persianWord: newFa.trim() || undefined,
          forceGenerate,
          level: book?.level || 'A1.2',
          lessonTitle: lesson?.title || 'Lektion 1',
          lessonGrammar: (lesson?.grammar || []).map((g) => ({ id: g.id, title: g.title })),
          exampleCount: settings?.aiExampleCount || 2,
          aiStyle: settings?.aiStyle || 'beginner',
          existingDraft: editInstruction && aiDraft ? aiDraft : undefined,
          editInstruction: editInstruction?.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        draft?: Partial<WordItem>;
        suggestions?: Array<{
          wordKey: string;
          de: string;
          art: string;
          plural: string;
          fa: string;
          difficulty: string;
          usageCount: number;
          draft: Partial<WordItem>;
        }>;
        source?: 'dictionary' | 'ai';
        error?: string;
      } | null;

      if (!res.ok) {
        throw new Error(data?.error || 'تولید خودکار اطلاعات لغت انجام نشد.');
      }

      if (Array.isArray(data?.suggestions) && data!.suggestions.length > 0) {
        setAiSuggestions(data!.suggestions);
        setAiWordSource('dictionary');
        return;
      }

      if (!data?.draft) {
        throw new Error(data?.error || 'پاسخ معتبری از سرویس دریافت نشد.');
      }

      setAiSuggestions([]);
      setAiDraft(data.draft);
      setAiWordSource(data.source === 'dictionary' ? 'dictionary' : 'ai');
      applyDraftToFields(data.draft);
      if (editInstruction) setAiEditMsg('');
    } catch (err) {
      setAiWordError(err instanceof Error ? err.message : 'خطا در ارتباط با هوش مصنوعی.');
    } finally {
      setAiWordBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDe.trim() || !newFa.trim()) return;
    const baseDraft = aiDraft || {};
    onAddWord(
      {
        ...baseDraft,
        art: newArt || baseDraft.art || '–',
        de: newDe.trim(),
        plural: newPlural.trim() || baseDraft.plural || '–',
        fa: newFa.trim(),
        category: newCat.trim() || baseDraft.category || undefined,
        ex: newEx.trim() || baseDraft.ex || undefined,
        exMean: newExMean.trim() || baseDraft.exMean || undefined,
      },
      newTargetFolderId || undefined
    );
    setNewDe('');
    setNewPlural('');
    setNewFa('');
    setNewCat('');
    setNewEx('');
    setNewExMean('');
    setNewTargetFolderId('');
    setAiDraft(null);
    setAiWordSource(null);
    setAiEditMsg('');
    setAiWordError(null);
    setShowAdd(false);
  };

  const selectedWords = filtered.filter((w) => selectedIds[w.id]);

  const toBookmarkItems = (list: WordItem[]): Array<Omit<SavedBookmarkItem, 'key'>> =>
    list.map((w) => ({
      type: 'word' as const,
      refId: w.id,
      bookId: book?.id || '',
      lessonId: lesson?.id || '',
      lessonTitle: lesson?.title || '',
      source: 'لغت',
      de: w.de,
      fa: w.fa,
      art: w.art,
      plural: w.plural,
      ex: w.ex,
      exMean: w.exMean,
    }));

  const handleBulkAssign = () => {
    if (!onAddItemsToFolder || selectedWords.length === 0) return;
    let targetId = bulkFolderId;
    if (bulkNewFolderName.trim() && onCreateFolder) {
      targetId = onCreateFolder(bulkNewFolderName.trim(), '#6366f1', {
        section: 'words',
        bookId: book?.id,
        lessonId: lesson?.id,
      });
      setBulkNewFolderName('');
      setBulkFolderId(targetId);
    }
    if (!targetId) return;
    onAddItemsToFolder(targetId, toBookmarkItems(selectedWords));
    setSelectedIds({});
    setBulkMode(false);
  };

  const handleModalCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = modalFolderName.trim();
    if (!trimmed || !onCreateFolder) return;
    const newId = onCreateFolder(trimmed, modalFolderColor, {
      section: 'words',
      bookId: book?.id,
      lessonId: lesson?.id,
    });
    const picked = words.filter((w) => modalSelectedIds[w.id]);
    if (picked.length > 0 && onAddItemsToFolder) {
      onAddItemsToFolder(newId, toBookmarkItems(picked));
    }
    setModalFolderName('');
    setModalSearch('');
    setModalArtFilter('all');
    setModalSelectedIds({});
    setShowCreateFolderModal(false);
  };

  if (!lesson) return null;

  return (
    <div className={`space-y-3 sm:space-y-5 ${playerOpen ? 'pb-28' : ''}`}>
      {/* Header & Organized Toolbar (100% features preserved) */}
      <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-3.5 sm:p-5 space-y-3">
        {/* Row 1: Title + View Toggle + Primary Action */}
        <div className="flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[19px] sm:text-[21px] font-extrabold text-slate-900 dark:text-white leading-tight">
              لغات درس
            </h1>
            <p className="text-[12px] sm:text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate sm:whitespace-normal">
              {filtered.length} از {words.length} واژه · تلفظ خودکار آلمانی (TTS) فعال
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* View toggle */}
            <div className="inline-flex h-10 items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0d1224] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`h-8.5 w-8.5 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-indigo-500/25 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
                title="نمای کارتی"
                aria-label="نمای کارتی"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`h-8.5 w-8.5 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-indigo-500/25 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
                title="نمای جدولی"
                aria-label="نمای جدولی"
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 sm:px-4 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              {showAdd ? <X className="w-4 h-4 shrink-0" /> : <Plus className="w-4 h-4 shrink-0" />}
              <span>{showAdd ? 'بستن' : 'لغت جدید'}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Balanced Action Tools Grid (Playback · Examples · Folders · AI) */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          {/* Sequential Play Button */}
          <button
            type="button"
            onClick={() => {
              if (isPlaying) {
                stopQueue(false);
              } else if (playerOpen) {
                setIsPlaying(true);
              } else {
                startPlayFromWord();
              }
            }}
            className={`inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-[12.5px] font-semibold border transition-colors whitespace-nowrap cursor-pointer min-w-0 ${
              isPlaying
                ? 'border-emerald-600 bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/18'
            }`}
          >
            {isPlaying ? <Pause className="w-4 h-4 shrink-0" /> : <Headphones className="w-4 h-4 shrink-0" />}
            <span className="truncate">{isPlaying ? 'توقف پخش' : 'پخش پشت‌سرهم'}</span>
          </button>

          {/* Show all examples toggle */}
          <button
            type="button"
            onClick={() => setShowAllExDefault((v) => !v)}
            className={`inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-[12.5px] font-semibold border transition-colors whitespace-nowrap cursor-pointer min-w-0 ${
              showAllExDefault
                ? 'border-indigo-500/50 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <span className="truncate">{showAllExDefault ? 'مثال‌ها: همه باز' : 'نمایش همه مثال‌ها'}</span>
          </button>

          {onCreateFolder && onAddItemsToFolder && (
            <button
              type="button"
              onClick={() => {
                setModalFolderName('');
                setModalSearch('');
                setModalArtFilter('all');
                setModalSelectedIds({});
                setShowCreateFolderModal(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap cursor-pointer min-w-0"
            >
              <FolderPlus className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="truncate">ساخت پوشه لغات</span>
            </button>
          )}

          {onAddItemsToFolder && (
            <button
              type="button"
              onClick={() => {
                setBulkMode((v) => !v);
                setSelectedIds({});
              }}
              className={`inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-[12.5px] font-semibold border transition-colors whitespace-nowrap cursor-pointer min-w-0 ${
                bulkMode
                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <Folder className="w-4 h-4 text-indigo-500 dark:text-indigo-400 shrink-0" />
              <span className="truncate">{bulkMode ? 'خروج از گروهی' : 'پوشه‌بندی گروهی'}</span>
            </button>
          )}

          {onOpenCompleteLesson && (
            <button
              type="button"
              onClick={onOpenCompleteLesson}
              className={`inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl text-[12.5px] font-semibold border border-violet-500/35 bg-violet-500/10 hover:bg-violet-500/18 text-violet-700 dark:text-violet-300 transition-colors whitespace-nowrap cursor-pointer min-w-0 sm:mr-auto ${
                Boolean(onCreateFolder && onAddItemsToFolder) ? 'col-span-2 sm:col-span-1' : ''
              }`}
              title="ساخت داستان، مکالمه، چت، نامه، تمرین و آزمون مطابق قالب JSON درس 13/2"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">ساخت و تکمیل کتاب / درس</span>
            </button>
          )}
        </div>

        {/* Add form with AI Auto-Fill + Preview + Conversational Edit */}
        {showAdd && (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-3 sm:p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-800/70">
              <p className="text-[12.5px] font-bold text-slate-700 dark:text-slate-200">
                لغت را به آلمانی یا فارسی بنویس — اول دیکشنری مشترک بررسی و پیشنهاد داده می‌شود:
              </p>
              <button
                type="button"
                disabled={aiWordBusy || (!newDe.trim() && !newFa.trim())}
                onClick={() => void runAiWordFill(undefined, false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-bold bg-gradient-to-l from-violet-600 to-indigo-600 text-white hover:opacity-95 disabled:opacity-45 cursor-pointer"
              >
                {aiWordBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {aiWordBusy ? 'در حال جستجو...' : 'بررسی و پر کردن با هوش مصنوعی'}
              </button>
            </div>

            {aiSuggestions.length > 0 && (
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/6 dark:bg-indigo-500/10 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[12.5px] font-bold text-indigo-800 dark:text-indigo-200">
                    این لغت‌ها قبلاً در دیکشنری کامل شده‌اند (بدون مصرف توکن):
                  </p>
                  <button
                    type="button"
                    disabled={aiWordBusy}
                    onClick={() => void runAiWordFill(undefined, true)}
                    className="inline-flex items-center gap-1 text-[11.5px] font-bold text-violet-700 dark:text-violet-300 hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    تولید جدید با هوش مصنوعی
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {aiSuggestions.map((s) => (
                    <div
                      key={s.wordKey}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p dir="ltr" className="font-de text-[13.5px] font-bold text-slate-900 dark:text-white text-right truncate">
                          {s.art && s.art !== '–' ? `${s.art} ${s.de}` : s.de}
                        </p>
                        <p className="text-[12px] text-slate-600 dark:text-slate-300 truncate">
                          {s.fa}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAiDraft(s.draft);
                          setAiWordSource('dictionary');
                          applyDraftToFields(s.draft);
                          setAiSuggestions([]);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        انتخاب
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {aiWordError && (
              <p className="text-[12px] text-rose-600 dark:text-rose-400 bg-rose-500/10 rounded-xl px-3 py-2">
                {aiWordError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <select
                value={newArt}
                onChange={(e) => setNewArt(e.target.value)}
                className="px-3 py-2.5 rounded-xl text-[13px] font-de border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-slate-100"
              >
                <option value="der">der</option>
                <option value="die">die</option>
                <option value="das">das</option>
                <option value="verb">verb</option>
                <option value="adj">adj</option>
                <option value="adv">adv</option>
                <option value="prep">prep</option>
                <option value="conj">conj</option>
                <option value="pron">pron</option>
                <option value="expr">expr</option>
                <option value="–">بدون آرتیکل</option>
              </select>
              <input
                type="text"
                dir="ltr"
                value={newDe}
                onChange={(e) => setNewDe(e.target.value)}
                placeholder="لغت آلمانی (مثل Bahnhof یا abbiegen)"
                className="sm:col-span-2 px-3 py-2.5 rounded-xl text-[13px] font-de border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-slate-100"
                required
              />
              <input
                type="text"
                dir="ltr"
                value={newPlural}
                onChange={(e) => setNewPlural(e.target.value)}
                placeholder="جمع (اختیاری)"
                className="px-3 py-2.5 rounded-xl text-[13px] font-de border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={newFa}
                onChange={(e) => setNewFa(e.target.value)}
                placeholder="معنی فارسی"
                className="sm:col-span-2 px-3 py-2.5 rounded-xl text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-slate-100"
                required
              />
              <input
                type="text"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                placeholder="دسته‌بندی (اختیاری)"
                className="px-3 py-2.5 rounded-xl text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                dir="ltr"
                value={newEx}
                onChange={(e) => setNewEx(e.target.value)}
                placeholder="جمله مثال آلمانی (اختیاری)"
                className="px-3 py-2.5 rounded-xl text-[13px] font-de border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                value={newExMean}
                onChange={(e) => setNewExMean(e.target.value)}
                placeholder="ترجمه فارسی مثال (اختیاری)"
                className="px-3 py-2.5 rounded-xl text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-slate-100"
              />
            </div>

            {/* AI Rich JSON Preview + Conversational Edit Loop */}
            {aiDraft && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/6 dark:bg-emerald-500/10 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-[12.5px] font-extrabold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    {aiWordSource === 'dictionary'
                      ? 'بازیابی آنی از دیکشنری مشترک (بدون مصرف توکن هوش مصنوعی)'
                      : 'پیش‌نمایش کامل تولیدشده با هوش مصنوعی (در دیکشنری مشترک ذخیره شد)'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAiDraft(null);
                      setAiWordSource(null);
                    }}
                    className="text-[11px] text-slate-500 hover:text-rose-500 cursor-pointer"
                  >
                    حذف پیش‌نویس
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px] text-slate-700 dark:text-slate-200">
                  {aiDraft.ipa && (
                    <div className="rounded-lg bg-white/80 dark:bg-[#131a30] px-2.5 py-1.5">
                      <b>تلفظ IPA:</b> <span dir="ltr" className="font-mono-num">{aiDraft.ipa}</span>
                    </div>
                  )}
                  {aiDraft.difficulty && (
                    <div className="rounded-lg bg-white/80 dark:bg-[#131a30] px-2.5 py-1.5">
                      <b>سطح:</b> {aiDraft.difficulty}
                    </div>
                  )}
                  {aiDraft.note && (
                    <div className="sm:col-span-2 rounded-lg bg-white/80 dark:bg-[#131a30] px-2.5 py-1.5">
                      <b>نکته کاربردی:</b> {aiDraft.note}
                    </div>
                  )}
                  {Array.isArray(aiDraft.contextExamples) && aiDraft.contextExamples.length > 0 && (
                    <div className="sm:col-span-2 rounded-lg bg-white/80 dark:bg-[#131a30] px-2.5 py-1.5 space-y-1">
                      <b>مثال‌های کاربردی ({aiDraft.contextExamples.length}):</b>
                      {aiDraft.contextExamples.map((cx, idx) => (
                        <p key={idx} className="text-[11.5px]">
                          <span dir="ltr" className="font-de font-semibold">{cx.de}</span> — {cx.fa}
                        </p>
                      ))}
                    </div>
                  )}
                  {Array.isArray(aiDraft.extraExamples) && aiDraft.extraExamples.length > 0 && (
                    <div className="sm:col-span-2 rounded-lg bg-white/80 dark:bg-[#131a30] px-2.5 py-1.5 space-y-1">
                      <b>مثال‌های بیشتر ({aiDraft.extraExamples.length}):</b>
                      {aiDraft.extraExamples.map((cx, idx) => (
                        <p key={idx} className="text-[11.5px]">
                          <span dir="ltr" className="font-de font-semibold">{cx.de}</span> — {cx.fa}
                        </p>
                      ))}
                    </div>
                  )}
                  {Array.isArray(aiDraft.commonMistakes) && aiDraft.commonMistakes.length > 0 && (
                    <div className="sm:col-span-2 rounded-lg bg-amber-500/10 px-2.5 py-1.5 space-y-0.5 text-amber-800 dark:text-amber-200">
                      <b>اشتباهات رایج:</b>
                      {aiDraft.commonMistakes.map((cm, idx) => (
                        <p key={idx} className="text-[11.5px]">{cm}</p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Ask AI to refine/edit */}
                <div className="flex flex-col sm:flex-row gap-2 pt-1.5 border-t border-emerald-500/20">
                  <input
                    type="text"
                    value={aiEditMsg}
                    onChange={(e) => setAiEditMsg(e.target.value)}
                    placeholder="اگر راضی نیستی بنویس چی رو عوض کنه (مثلاً: مثالش رو ساده‌تر کن / معنی روزمره‌تر بنویس)..."
                    className="flex-1 px-3 py-2 rounded-xl text-[12px] border border-emerald-500/30 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={aiWordBusy || !aiEditMsg.trim()}
                    onClick={() => void runAiWordFill(aiEditMsg)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-45 cursor-pointer shrink-0"
                  >
                    {aiWordBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    ویرایش با AI
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              {scopedFolders.length > 0 ? (
                <select
                  value={newTargetFolderId}
                  onChange={(e) => setNewTargetFolderId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-[12.5px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-800 dark:text-slate-200"
                >
                  <option value="">بدون قرار دادن در پوشه این درس</option>
                  {scopedFolders.map((f) => (
                    <option key={f.id} value={f.id}>
                      ذخیره در پوشه: {f.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-3 py-1.5 rounded-xl text-[13px] text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl text-[13px] font-bold bg-indigo-600 text-white hover:bg-indigo-500 cursor-pointer"
                >
                  {aiDraft ? 'تأیید و ذخیره کامل لغت' : 'ذخیره لغت'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Bulk Assign Toolbar */}
        {bulkMode && onAddItemsToFolder && (
          <div className="rounded-2xl border border-indigo-500/35 bg-indigo-500/8 dark:bg-indigo-500/12 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  if (selectedWords.length === filtered.length) {
                    setSelectedIds({});
                  } else {
                    const next: Record<string, boolean> = {};
                    for (const w of filtered) next[w.id] = true;
                    setSelectedIds(next);
                  }
                }}
                className="text-[12.5px] font-bold text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer"
              >
                {selectedWords.length === filtered.length && filtered.length > 0
                  ? 'لغو انتخاب همه'
                  : `انتخاب همه (${filtered.length})`}
              </button>
              <span className="text-[12.5px] text-slate-700 dark:text-slate-200 tabular-nums">
                {selectedWords.length} لغت انتخاب شده
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {scopedFolders.length > 0 && (
                <select
                  value={bulkFolderId}
                  onChange={(e) => setBulkFolderId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-[12.5px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-800 dark:text-slate-100"
                >
                  {scopedFolders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              )}
              {onCreateFolder && (
                <input
                  type="text"
                  value={bulkNewFolderName}
                  onChange={(e) => setBulkNewFolderName(e.target.value)}
                  placeholder="یا نام پوشه جدید..."
                  className="px-3 py-1.5 rounded-xl text-[12.5px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white"
                />
              )}
              <button
                type="button"
                disabled={selectedWords.length === 0 || (!bulkFolderId && !bulkNewFolderName.trim())}
                onClick={handleBulkAssign}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-45 cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                قرار دادن در پوشه
              </button>
            </div>
          </div>
        )}

        {/* Row 3: Search & Flush Symmetrical Filters */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
          <div className="flex flex-col lg:flex-row gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجو در لغت آلمانی، معنی فارسی، همه مثال‌ها یا تگ..."
                className="w-full h-10 pr-10 pl-3 rounded-xl text-[13px] border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/35"
              />
            </div>

            <div className="grid grid-cols-5 sm:inline-flex h-10 items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-0.5 shrink-0">
              {(
                [
                  { id: 'all', label: 'همه' },
                  { id: 'der', label: 'der' },
                  { id: 'die', label: 'die' },
                  { id: 'das', label: 'das' },
                  { id: 'none', label: 'سایر' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setArtFilter(tab.id)}
                  className={`h-8.5 px-2 sm:px-3.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center ${
                    tab.id === 'der' || tab.id === 'die' || tab.id === 'das' ? 'font-de' : ''
                  } ${
                    artFilter === tab.id
                      ? 'bg-white dark:bg-indigo-500/25 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value as typeof stateFilter)}
              className={`h-10 px-3 rounded-xl text-[12.5px] font-medium border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200 w-full sm:w-auto sm:min-w-[155px] cursor-pointer ${
                categories.length === 0 && scopedFolders.length === 0 ? 'col-span-2 sm:col-span-1' : ''
              }`}
              aria-label="فیلتر وضعیت"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="due">آماده مرور SRS</option>
              <option value="mastered">مسلط‌شده</option>
              <option value="marked">نشان‌دارها</option>
            </select>

            {categories.length > 0 && (
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="h-10 px-3 rounded-xl text-[12.5px] font-medium border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200 w-full sm:w-auto sm:min-w-[155px] sm:max-w-[200px] cursor-pointer"
                aria-label="فیلتر دسته‌بندی"
              >
                <option value="all">همه دسته‌ها</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}

            {scopedFolders.length > 0 && (
              <select
                value={folderFilter}
                onChange={(e) => setFolderFilter(e.target.value)}
                className={`h-10 px-3 rounded-xl text-[12.5px] font-medium border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200 w-full sm:w-auto sm:min-w-[175px] sm:max-w-[220px] cursor-pointer ${
                  categories.length > 0 ? 'col-span-2 sm:col-span-1' : ''
                }`}
                aria-label="فیلتر پوشه"
              >
                <option value="all">همه پوشه‌های این درس</option>
                <option value="unassigned">بدون پوشه</option>
                {scopedFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    📁 {f.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Create Folder + Easy Multi-Select & Search Modal */}
      {showCreateFolderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4">
          <form
            onSubmit={handleModalCreateFolder}
            className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] shadow-2xl overflow-hidden"
          >
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[16.5px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <FolderPlus className="w-5 h-5 text-emerald-500" />
                  ساخت پوشه جدید در لغات «{lesson.title}»
                </h2>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  این پوشه فقط در بخش لغات همین درس نمایش داده می‌شود.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateFolderModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                <input
                  type="text"
                  required
                  autoFocus
                  value={modalFolderName}
                  onChange={(e) => setModalFolderName(e.target.value)}
                  placeholder="نام پوشه (مثلاً: افعال مهم یا لغات آدرس‌دهی)..."
                  className="w-full sm:flex-1 min-w-0 h-10 px-3.5 rounded-xl text-[13.5px] border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
                />
                <ColorSwatchPicker
                  value={modalFolderColor}
                  onChange={setModalFolderColor}
                  colors={FOLDER_COLORS}
                  label="رنگ پوشه"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-0 basis-48">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={modalSearch}
                    onChange={(e) => setModalSearch(e.target.value)}
                    placeholder="جست‌وجوی سریع لغت آلمانی، فارسی یا تگ..."
                    className="w-full h-9 pr-9 pl-3 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                  />
                </div>
                <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] p-0.5 text-[12px]">
                  {(['all', 'der', 'die', 'das'] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setModalArtFilter(a)}
                      className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                        modalArtFilter === a ? 'bg-indigo-600 text-white' : 'text-slate-500'
                      }`}
                    >
                      {a === 'all' ? 'همه' : a}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-[12.5px] px-1">
                <button
                  type="button"
                  onClick={() => {
                    const allChecked =
                      modalCandidates.length > 0 && modalCandidates.every((w) => modalSelectedIds[w.id]);
                    if (allChecked) {
                      const next = { ...modalSelectedIds };
                      modalCandidates.forEach((w) => delete next[w.id]);
                      setModalSelectedIds(next);
                    } else {
                      const next = { ...modalSelectedIds };
                      modalCandidates.forEach((w) => {
                        next[w.id] = true;
                      });
                      setModalSelectedIds(next);
                    }
                  }}
                  className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {modalCandidates.length > 0 && modalCandidates.every((w) => modalSelectedIds[w.id])
                    ? 'لغو انتخاب نمایش‌داده‌شده‌ها'
                    : `انتخاب همه (${modalCandidates.length})`}
                </button>
                <span className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                  {Object.values(modalSelectedIds).filter(Boolean).length} لغت انتخاب شده
                </span>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 max-h-72 overflow-y-auto">
                {modalCandidates.length === 0 ? (
                  <p className="py-8 text-center text-[13px] text-slate-500">
                    لغتی با این جست‌وجو پیدا نشد.
                  </p>
                ) : (
                  modalCandidates.map((w) => {
                    const checked = Boolean(modalSelectedIds[w.id]);
                    const realArt = isNounArticle(w.art) ? `${w.art} ` : '';
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() =>
                          setModalSelectedIds((prev) => ({ ...prev, [w.id]: !prev[w.id] }))
                        }
                        className={`w-full px-3.5 py-2.5 flex items-center gap-3 text-right transition-colors cursor-pointer ${
                          checked
                            ? 'bg-emerald-500/10'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
                        ) : (
                          <SquareOutline className="w-4.5 h-4.5 text-slate-400 shrink-0" />
                        )}
                        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                          <span className="text-[13px] text-slate-700 dark:text-slate-200 truncate">
                            {w.fa}
                          </span>
                          <span
                            dir="ltr"
                            className="font-de text-[13.5px] font-bold text-slate-900 dark:text-white shrink-0"
                          >
                            {realArt}
                            {w.de}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/70 dark:bg-[#0d1224]">
              <button
                type="button"
                onClick={() => setShowCreateFolderModal(false)}
                className="px-4 py-2 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={!modalFolderName.trim()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-[13px] font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" />
                ساخت پوشه
                {Object.values(modalSelectedIds).filter(Boolean).length > 0
                  ? ` (${Object.values(modalSelectedIds).filter(Boolean).length} لغت)`
                  : ''}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Empty */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-12 text-center text-[14px] text-slate-500 dark:text-slate-400">
          لغتی با این فیلتر پیدا نشد.
        </div>
      ) : viewMode === 'grid' ? (
        /* Visual Card Grid Showing ALL Examples */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((w) => {
            const fullDe = w.art && w.art !== '–' ? `${w.art} ${w.de}` : w.de;
            const box = w.srs?.box || 1;
            const examples = getWordExamples(w);
            const isExpanded = showAllExDefault || Boolean(expandedWordIds[w.id]);
            const visibleExamples = isExpanded ? examples : examples.slice(0, 2);
            const isCurrentSpeaking = currentPlayingWord?.id === w.id;
            const assignedFolders = wordFoldersMap.get(w.id) || [];
            const isSelected = Boolean(selectedIds[w.id]);

            return (
              <div
                key={w.id}
                ref={(el) => {
                  cardRefs.current[w.id] = el;
                }}
                onClick={() => {
                  if (bulkMode) {
                    setSelectedIds((prev) => ({ ...prev, [w.id]: !prev[w.id] }));
                  } else {
                    onInspectWord(w, lesson);
                  }
                }}
                className={`card-lift rounded-2xl border border-t-[3px] ${artTopBorder(w.art)} bg-white dark:bg-[#131a30] p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-indigo-500 ring-2 ring-indigo-500/35'
                    : isCurrentSpeaking
                      ? 'border-emerald-500 ring-2 ring-emerald-500/35 shadow-lg shadow-emerald-950/25'
                      : 'border-slate-200 dark:border-slate-800/85 hover:border-indigo-400/45 dark:hover:border-indigo-400/40'
                }`}
              >
                <div className="space-y-3">
                  {/* Top row: article + audio controls */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1.5" dir="ltr">
                      <div className="flex items-center gap-2 flex-wrap">
                        {bulkMode && (
                          <span className="text-indigo-600 dark:text-indigo-400 shrink-0">
                            {isSelected ? (
                              <CheckSquare className="w-4.5 h-4.5" />
                            ) : (
                              <SquareOutline className="w-4.5 h-4.5" />
                            )}
                          </span>
                        )}
                        {w.art && w.art !== '–' && (
                          <span className={`font-de text-[12px] font-bold px-2 py-0.5 rounded-md ${articleSoftBgClass(w.art)}`}>
                            {w.art}
                          </span>
                        )}
                        <h3 className="font-de text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight break-words">
                          {w.de}
                        </h3>
                      </div>

                      {assignedFolders.length > 0 && (
                        <div className="flex items-center gap-1 flex-wrap" dir="rtl">
                          {assignedFolders.slice(0, 3).map((af) => (
                            <span
                              key={af.id}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                            >
                              <Folder className="w-2.5 h-2.5 shrink-0" style={{ color: af.color }} />
                              {af.name}
                            </span>
                          ))}
                        </div>
                      )}

                      {showPlural && (() => {
                        const pluralText = formatPluralDisplay(w.plural);
                        if (pluralText) {
                          return (
                            <div className="flex items-center gap-1.5 flex-wrap" dir="rtl">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[12px] font-semibold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                                <span className="text-[11px] opacity-80">جمع:</span>
                                <span dir="ltr" className="font-de font-bold">{pluralText}</span>
                              </span>
                            </div>
                          );
                        }
                        if (isNounArticle(w.art)) {
                          return (
                            <div dir="rtl">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800/70">
                                بدون جمع ثبت‌شده
                              </span>
                            </div>
                          );
                        }
                        return null;
                      })()}

                      {((showIpa && w.ipa) || w.category) && (
                        <p className="text-[12px] text-slate-500 dark:text-slate-400">
                          {[
                            showIpa && w.ipa ? `/${w.ipa.replace(/^\/|\/$/g, '')}/` : null,
                            w.category || null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => startPlayFromWord(w.id)}
                        className="w-8.5 h-8.5 rounded-xl flex items-center justify-center bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500 hover:text-white transition-colors cursor-pointer"
                        title="شروع پخش پشت‌سرهم از این لغت"
                        aria-label={`شروع پخش از ${w.de}`}
                      >
                        <Play className="w-3.5 h-3.5" fill="currentColor" />
                      </button>
                      <button
                        type="button"
                        onClick={() => speakGerman(w.speak || fullDe, w.audioUrl, playRate)}
                        className="w-8.5 h-8.5 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-slate-800/80 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white transition-colors cursor-pointer"
                        title="تلفظ لغت"
                        aria-label={`تلفظ ${w.de}`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Persian Meaning */}
                  {showTransDefault || revealedIds[w.id] ? (
                    <p className="text-[17px] font-bold text-slate-800 dark:text-slate-100">
                      {w.fa}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRevealedIds((p) => ({ ...p, [w.id]: true }));
                      }}
                      className="text-right text-[13px] font-semibold px-3 py-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-indigo-400 hover:text-indigo-500 cursor-pointer"
                    >
                      نمایش معنی فارسی
                    </button>
                  )}

                  {/* ALL Examples List directly on the card */}
                  {examples.length > 0 && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11.5px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold tabular-nums">
                          مثال‌ها ({examples.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => void playSingleWordExamples(w)}
                          className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          پخش همه مثال‌ها
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {visibleExamples.map(({ sentence, label }) => {
                          const hasRich = hasRichAnalysis(sentence);
                          return (
                            <div
                              key={sentence.id}
                              className="rounded-xl bg-slate-50 dark:bg-[#0d1224] border border-slate-200/70 dark:border-slate-800/80 p-2.5 space-y-1"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p
                                  dir="ltr"
                                  className="font-de text-[13px] text-slate-800 dark:text-slate-100 text-left leading-relaxed flex-1"
                                >
                                  {sentence.de}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => speakGerman(sentence.de, sentence.audio, playRate)}
                                  className="w-6.5 h-6.5 rounded-lg flex items-center justify-center text-slate-500 hover:text-indigo-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                                  title="شنیدن این مثال"
                                >
                                  <Volume2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              {sentence.fa && (
                                <p className="text-[12px] text-slate-500 dark:text-slate-400 leading-relaxed">
                                  {sentence.fa}
                                </p>
                              )}
                              <div className="flex items-center justify-between pt-0.5 text-[11px]">
                                <span className="text-slate-400 dark:text-slate-500">{label}</span>
                                <button
                                  type="button"
                                  onClick={() => onAnalyze(sentence, `${w.de} · ${label}`)}
                                  className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                >
                                  <SearchCheck className="w-3 h-3" />
                                  {hasRich ? 'تحلیل کامل' : 'تحلیل'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {!showAllExDefault && examples.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedWordIds((prev) => ({
                              ...prev,
                              [w.id]: !prev[w.id],
                            }))
                          }
                          className="w-full py-1.5 rounded-lg text-[12px] font-semibold text-indigo-600 dark:text-indigo-300 bg-indigo-500/8 hover:bg-indigo-500/15 flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        >
                          {expandedWordIds[w.id] ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              بستن مثال‌های اضافه
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              نمایش {examples.length - 2} مثال دیگر
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer: SRS Dots + Mark Actions */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1" title={`جعبه ${box} از 5`}>
                      {[1, 2, 3, 4, 5].map((dot) => (
                        <span
                          key={dot}
                          className={`w-1.5 h-1.5 rounded-full ${
                            dot <= box
                              ? box >= 4
                                ? 'bg-emerald-500'
                                : 'bg-indigo-500'
                              : 'bg-slate-200 dark:bg-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {STATUS_LABEL[w.status] || w.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onToggleMark(w.id, lesson.id, 'heart')}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                        w.heart ? 'text-rose-500 bg-rose-500/10' : 'text-slate-400 hover:text-rose-500'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5" fill={w.heart ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleMark(w.id, lesson.id, 'star')}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                        w.star ? 'text-amber-400 bg-amber-500/10' : 'text-slate-400 hover:text-amber-400'
                      }`}
                    >
                      <Star className="w-3.5 h-3.5" fill={w.star ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleMark(w.id, lesson.id, 'fire')}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                        w.fire ? 'text-orange-500 bg-orange-500/10' : 'text-slate-400 hover:text-orange-500'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" fill={w.fire ? 'currentColor' : 'none'} />
                    </button>
                    {book && (
                      <button
                        type="button"
                        onClick={() =>
                          onBookmark({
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
                          })
                        }
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-indigo-500 cursor-pointer"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">لغت آلمانی</th>
                  {showPlural && <th className="py-3 px-4 hidden sm:table-cell">حالت جمع</th>}
                  <th className="py-3 px-4">معنی فارسی</th>
                  <th className="py-3 px-4 hidden md:table-cell">مثال‌ها</th>
                  <th className="py-3 px-4 hidden sm:table-cell">وضعیت</th>
                  <th className="py-3 px-4 text-left">ابزار</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filtered.map((w) => {
                  const fullDe = w.art && w.art !== '–' ? `${w.art} ${w.de}` : w.de;
                  const pluralText = formatPluralDisplay(w.plural);
                  const examples = getWordExamples(w);
                  const isCurrentSpeaking = currentPlayingWord?.id === w.id;
                  return (
                    <tr
                      key={w.id}
                      ref={(el) => {
                        cardRefs.current[w.id] = el;
                      }}
                      onClick={() => onInspectWord(w, lesson)}
                      className={`cursor-pointer transition-colors ${
                        isCurrentSpeaking
                          ? 'bg-emerald-500/12'
                          : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-2 flex-wrap" dir="ltr">
                          {w.art && w.art !== '–' && (
                            <span className={`font-de text-[12px] font-bold px-1.5 py-0.5 rounded ${articleSoftBgClass(w.art)}`}>
                              {w.art}
                            </span>
                          )}
                          <span className="font-de text-[15px] font-semibold text-slate-900 dark:text-white">
                            {w.de}
                          </span>
                        </div>
                        {showPlural && pluralText && (
                          <span className="sm:hidden inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/12 text-amber-700 dark:text-amber-300">
                            جمع: <span dir="ltr" className="font-de">{pluralText}</span>
                          </span>
                        )}
                      </td>
                      {showPlural && (
                        <td className="py-3.5 px-4 align-top hidden sm:table-cell">
                          {pluralText ? (
                            <span dir="ltr" className="inline-flex font-de text-[13px] font-semibold px-2 py-0.5 rounded-lg bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                              {pluralText}
                            </span>
                          ) : isNounArticle(w.art) ? (
                            <span className="text-[11.5px] text-slate-400">بدون جمع</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      )}
                      <td className="py-3.5 px-4 align-top text-[14px] font-medium text-slate-800 dark:text-slate-100">
                        {showTransDefault || revealedIds[w.id] ? (
                          w.fa
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRevealedIds((p) => ({ ...p, [w.id]: true }));
                            }}
                            className="text-[12px] text-indigo-500 hover:underline cursor-pointer"
                          >
                            نمایش
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top hidden md:table-cell max-w-xs">
                        <p dir="ltr" className="font-de text-[13px] text-slate-600 dark:text-slate-300 text-left line-clamp-1">
                          {examples[0]?.sentence.de || '—'}
                        </p>
                        {examples.length > 1 && (
                          <p className="text-[11px] text-indigo-500 mt-0.5 tabular-nums">
                            +{examples.length - 1} مثال دیگر
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top hidden sm:table-cell text-[12.5px] text-slate-500 dark:text-slate-400">
                        {STATUS_LABEL[w.status] || w.status} · {w.srs?.box || 1}/5
                      </td>
                      <td className="py-3.5 px-4 align-top" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => startPlayFromWord(w.id)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-emerald-500 hover:bg-emerald-500/10"
                            title="پخش پشت‌سرهم از اینجا"
                          >
                            <Play className="w-3.5 h-3.5" fill="currentColor" />
                          </button>
                          <button
                            type="button"
                            onClick={() => speakGerman(w.speak || fullDe, w.audioUrl, playRate)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-indigo-500"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleMark(w.id, lesson.id, 'heart')}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                              w.heart ? 'text-rose-500' : 'text-slate-400'
                            }`}
                          >
                            <Heart className="w-3.5 h-3.5" fill={w.heart ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Docked Sequential Auto-Play Audio Bar */}
      {playerOpen && (
        <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-4 inset-x-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[min(calc(100vw-2rem),1212px)] z-40 rounded-2xl border border-emerald-500/35 bg-white/95 dark:bg-[#10172d]/95 backdrop-blur-lg shadow-2xl shadow-slate-950/40 p-3.5 sm:px-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Currently speaking info */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => jumpPlayBy(-1)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="لغت قبلی"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isPlaying) {
                      stopQueue(false);
                    } else {
                      setIsPlaying(true);
                    }
                  }}
                  className="w-10 h-10 rounded-xl flex items-center justify-center bg-emerald-600 hover:bg-emerald-500 text-white shadow-md cursor-pointer"
                  aria-label={isPlaying ? 'توقف موقت' : 'پخش'}
                >
                  {isPlaying ? <Pause className="w-4.5 h-4.5" /> : <Play className="w-4.5 h-4.5" fill="currentColor" />}
                </button>
                <button
                  type="button"
                  onClick={() => jumpPlayBy(1)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="لغت بعدی"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-de text-[14.5px] font-bold text-slate-900 dark:text-white truncate">
                    {currentPlayingWord
                      ? currentPlayingWord.art && currentPlayingWord.art !== '–'
                        ? `${currentPlayingWord.art} ${currentPlayingWord.de}`
                        : currentPlayingWord.de
                      : 'آماده پخش'}
                  </span>
                  <span className="font-mono-num text-[11.5px] text-emerald-600 dark:text-emerald-400 shrink-0">
                    {playOrderRef.current.length ? `${playIdx + 1}/${playOrderRef.current.length}` : '0/0'}
                  </span>
                </div>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 truncate">
                  {activeSubLine || currentPlayingWord?.fa || 'پخش خودکار لغات فیلترشده'}
                </p>
              </div>
            </div>

            {/* Playback controls */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                value={playMode}
                onChange={(e) => setPlayMode(e.target.value as AutoPlayMode)}
                className="px-2.5 py-1.5 rounded-lg text-[12px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
              >
                <option value="word">فقط لغت</option>
                <option value="word-first-ex">لغت + مثال اول</option>
                <option value="word-all-ex">لغت + همه مثال‌ها</option>
                <option value="word-fa">لغت + معنی فارسی</option>
              </select>

              <select
                value={playRate}
                onChange={(e) => setPlayRate(Number(e.target.value))}
                className="px-2 py-1.5 rounded-lg text-[12px] font-mono-num border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
              >
                <option value={0.65}>0.65×</option>
                <option value={0.8}>0.8×</option>
                <option value={0.9}>0.9×</option>
                <option value={1}>1×</option>
                <option value={1.15}>1.15×</option>
              </select>

              <button
                type="button"
                onClick={() => setPlayRepeat((r) => (r === 1 ? 2 : 1))}
                className={`px-2 py-1.5 rounded-lg text-[12px] font-mono-num font-bold border cursor-pointer ${
                  playRepeat === 2
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
                title="تعداد تکرار هر لغت"
              >
                {playRepeat}×
              </button>

              <select
                value={playDelay}
                onChange={(e) => setPlayDelay(Number(e.target.value))}
                className="px-2 py-1.5 rounded-lg text-[12px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
                title="مکث بین لغات"
              >
                <option value={700}>مکث 0.7ث</option>
                <option value={1200}>مکث 1.2ث</option>
                <option value={2200}>مکث 2.2ث</option>
              </select>

              <button
                type="button"
                onClick={() => setPlayShuffle((s) => !s)}
                className={`w-8 h-8 rounded-lg flex items-center justify-center border cursor-pointer ${
                  playShuffle
                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
                title="پخش تصادفی"
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => stopQueue(true)}
                className="w-8 h-8 rounded-lg flex items-center justify-center border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500 hover:text-white cursor-pointer"
                title="بستن پخش‌کننده"
                aria-label="بستن پخش‌کننده"
              >
                <Square className="w-3.5 h-3.5" fill="currentColor" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
