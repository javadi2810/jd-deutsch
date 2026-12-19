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
} from 'lucide-react';
import type {
  BookData,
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

interface WordsViewProps {
  book: BookData | null;
  lesson: LessonData | null;
  settings?: UserSettings;
  onInspectWord: (word: WordItem, lesson: LessonData) => void;
  onToggleMark: (wordId: string, lessonId: string, mark: 'heart' | 'star' | 'fire') => void;
  onAddWord: (word: Omit<WordItem, 'id' | 'srs' | 'status'>) => void;
  onBookmark: (item: Omit<SavedBookmarkItem, 'key'>) => void;
  onAnalyze: (sentence: SentenceObj, sourceLabel?: string) => void;
}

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
  settings,
  onInspectWord,
  onToggleMark,
  onAddWord,
  onBookmark,
  onAnalyze,
}) => {
  const showPlural = settings?.showPlural ?? true;
  const showIpa = settings?.showIpa ?? true;
  const showTransDefault = settings?.showTranslationByDefault ?? true;

  const [query, setQuery] = useState('');
  const [artFilter, setArtFilter] = useState<'all' | 'der' | 'die' | 'das' | 'none'>('all');
  const [stateFilter, setStateFilter] = useState<'all' | 'due' | 'mastered' | 'marked'>('all');
  const [catFilter, setCatFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [showAdd, setShowAdd] = useState(false);
  const [expandedWordIds, setExpandedWordIds] = useState<Record<string, boolean>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [showAllExDefault, setShowAllExDefault] = useState(false);

  // Add word form
  const [newArt, setNewArt] = useState('der');
  const [newDe, setNewDe] = useState('');
  const [newPlural, setNewPlural] = useState('');
  const [newFa, setNewFa] = useState('');
  const [newCat, setNewCat] = useState('');
  const [newEx, setNewEx] = useState('');
  const [newExMean, setNewExMean] = useState('');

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    return words.filter((w) => {
      if (artFilter === 'none' && w.art && w.art !== '–') return false;
      if (artFilter !== 'all' && artFilter !== 'none' && w.art?.toLowerCase() !== artFilter) return false;
      if (catFilter !== 'all' && w.category !== catFilter) return false;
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
  }, [words, query, artFilter, stateFilter, catFilter]);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDe.trim() || !newFa.trim()) return;
    onAddWord({
      art: newArt || '–',
      de: newDe.trim(),
      plural: newPlural.trim() || '–',
      fa: newFa.trim(),
      category: newCat.trim() || undefined,
      ex: newEx.trim() || undefined,
      exMean: newExMean.trim() || undefined,
    });
    setNewDe('');
    setNewPlural('');
    setNewFa('');
    setNewCat('');
    setNewEx('');
    setNewExMean('');
    setShowAdd(false);
  };

  if (!lesson) return null;

  return (
    <div className={`space-y-5 ${playerOpen ? 'pb-28' : ''}`}>
      {/* Header & Filter Bar */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-extrabold text-slate-900 dark:text-white">
              لغات درس
            </h1>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {filtered.length} از {words.length} واژه · تلفظ خودکار آلمانی (TTS) فعال برای تمام لغات و مثال‌ها
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-bold transition-all whitespace-nowrap cursor-pointer ${
                isPlaying
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950/30'
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
              }`}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Headphones className="w-4 h-4" />}
              {isPlaying ? 'توقف پخش' : 'پخش پشت‌سرهم لغات'}
            </button>

            {/* Show all examples toggle */}
            <button
              type="button"
              onClick={() => setShowAllExDefault((v) => !v)}
              className={`px-3 py-2 rounded-xl text-[12.5px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                showAllExDefault
                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-300'
              }`}
            >
              {showAllExDefault ? 'مثال‌ها: همه باز' : 'نمایش همه مثال‌ها'}
            </button>

            {/* View toggle */}
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0d1224] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 shadow-xs'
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
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 shadow-xs'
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              {showAdd ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {showAdd ? 'بستن' : 'لغت جدید'}
            </button>
          </div>
        </div>

        {/* Add form */}
        {showAdd && (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <select
                value={newArt}
                onChange={(e) => setNewArt(e.target.value)}
                className="px-3 py-2.5 rounded-xl text-[13px] font-de border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-slate-100"
              >
                <option value="der">der</option>
                <option value="die">die</option>
                <option value="das">das</option>
                <option value="–">بدون آرتیکل</option>
              </select>
              <input
                type="text"
                dir="ltr"
                value={newDe}
                onChange={(e) => setNewDe(e.target.value)}
                placeholder="لغت آلمانی (مثل Bahnhof)"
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
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-3 py-1.5 rounded-xl text-[13px] text-slate-600 dark:text-slate-300"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl text-[13px] font-bold bg-indigo-600 text-white hover:bg-indigo-500"
              >
                ذخیره لغت
              </button>
            </div>
          </form>
        )}

        {/* Search & Filters */}
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در لغت آلمانی، معنی فارسی، همه مثال‌ها یا تگ..."
              className="w-full pr-10 pl-3 py-2.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/35"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-0.5">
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
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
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

            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value as typeof stateFilter)}
              className="px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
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
                className="px-3 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200 max-w-[180px]"
              >
                <option value="all">همه دسته‌ها</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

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

            return (
              <div
                key={w.id}
                ref={(el) => {
                  cardRefs.current[w.id] = el;
                }}
                onClick={() => onInspectWord(w, lesson)}
                className={`card-lift rounded-2xl border border-t-[3px] ${artTopBorder(w.art)} bg-white dark:bg-[#131a30] p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all ${
                  isCurrentSpeaking
                    ? 'border-emerald-500 ring-2 ring-emerald-500/35 shadow-lg shadow-emerald-950/25'
                    : 'border-slate-200 dark:border-slate-800/85 hover:border-indigo-400/45 dark:hover:border-indigo-400/40'
                }`}
              >
                <div className="space-y-3">
                  {/* Top row: article + audio controls */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1.5" dir="ltr">
                      <div className="flex items-center gap-2 flex-wrap">
                        {w.art && w.art !== '–' && (
                          <span className={`font-de text-[12px] font-bold px-2 py-0.5 rounded-md ${articleSoftBgClass(w.art)}`}>
                            {w.art}
                          </span>
                        )}
                        <h3 className="font-de text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight break-words">
                          {w.de}
                        </h3>
                      </div>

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
        <div className="fixed bottom-16 lg:bottom-4 inset-x-3 lg:right-[17rem] lg:left-5 z-40 rounded-2xl border border-emerald-500/35 bg-white/95 dark:bg-[#10172d]/95 backdrop-blur-lg shadow-2xl shadow-slate-950/40 p-3.5 sm:px-5">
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
