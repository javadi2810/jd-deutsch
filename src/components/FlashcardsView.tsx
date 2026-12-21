'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  SearchCheck,
  CheckCircle2,
  Layers,
  Folder,
  FolderPlus,
  Heart,
  Star,
  Flame,
  Shuffle,
  Play,
  Pause,
  Bookmark,
  BookOpen,
  Keyboard,
  SlidersHorizontal,
  ArrowRight,
  Check,
  AlertCircle,
} from 'lucide-react';
import { ColorSwatchPicker } from './ColorSwatchPicker';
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
  formatPluralDisplay,
  getWordExamples,
  isNounArticle,
  speakGerman,
  speakGermanAsync,
  stopSpeaking,
  waitMs,
} from '../lib/audio';

interface FlashcardsViewProps {
  book: BookData | null;
  lesson: LessonData | null;
  folders: CustomFolder[];
  settings?: UserSettings;
  initialMode?: string;
  onRateWord: (wordId: string, lessonId: string, rating: 'bad' | 'medium' | 'good') => void;
  onAnalyze: (sentence: SentenceObj, sourceLabel?: string) => void;
  onCreateFolder: (
    name: string,
    color: string,
    scope?: { section?: FolderScopeSection; bookId?: string; lessonId?: string }
  ) => void;
  onBookmark: (item: Omit<SavedBookmarkItem, 'key'>) => void;
  onToggleMark: (wordId: string, lessonId: string, mark: 'heart' | 'star' | 'fire') => void;
}

type StudyMode = 'srs' | 'free' | 'type';
type Direction = 'de-fa' | 'fa-de' | 'mixed';

interface DeckOption {
  id: string;
  label: string;
  sub: string;
  count: number;
  group: 'smart' | 'mark' | 'article' | 'box' | 'folder';
  color?: string;
}

const FOLDER_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#0ea5e9'];

function frontArtGlow(art?: string): string {
  const a = String(art || '').trim().toLowerCase();
  if (a === 'der') return 'from-[#17284a] via-[#1c2f5c] to-[#1a2248] border-sky-400/35';
  if (a === 'die') return 'from-[#3a1a32] via-[#341c44] to-[#1e1d46] border-rose-400/35';
  if (a === 'das') return 'from-[#103034] via-[#142e42] to-[#1a2346] border-emerald-400/35';
  return 'from-[#1b2247] via-[#24235a] to-[#192042] border-indigo-400/35';
}

function artBadgeDark(art?: string): string {
  const a = String(art || '').trim().toLowerCase();
  if (a === 'der') return 'bg-sky-400/20 text-sky-200 border border-sky-300/30';
  if (a === 'die') return 'bg-rose-400/20 text-rose-200 border border-rose-300/30';
  if (a === 'das') return 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/30';
  return 'bg-indigo-400/20 text-indigo-200 border border-indigo-300/30';
}

function resolveDeckWords(
  deckId: string,
  book: BookData | null,
  lesson: LessonData | null,
  folders: CustomFolder[]
): Array<WordItem & { _lessonId: string }> {
  const lessonWords = (lesson?.words || []).map((w) => ({
    ...w,
    _lessonId: lesson?.id || '',
  }));
  const bookWords = (book?.lessons || []).flatMap((l) =>
    (l.words || []).map((w) => ({ ...w, _lessonId: l.id }))
  );
  const now = Date.now();

  if (deckId === 'due') return lessonWords.filter((w) => !w.srs?.nextReview || w.srs.nextReview <= now);
  if (deckId === 'all') return lessonWords;
  if (deckId === 'book-all') return bookWords;
  if (deckId === 'book-due') return bookWords.filter((w) => !w.srs?.nextReview || w.srs.nextReview <= now);
  if (deckId === 'unmastered') return lessonWords.filter((w) => w.status !== 'mastered');
  if (deckId === 'marked') return lessonWords.filter((w) => w.heart || w.star || w.fire);
  if (deckId === 'heart') return bookWords.filter((w) => w.heart);
  if (deckId === 'star') return bookWords.filter((w) => w.star);
  if (deckId === 'fire') return bookWords.filter((w) => w.fire);
  if (deckId === 'art-der') return lessonWords.filter((w) => w.art?.toLowerCase() === 'der');
  if (deckId === 'art-die') return lessonWords.filter((w) => w.art?.toLowerCase() === 'die');
  if (deckId === 'art-das') return lessonWords.filter((w) => w.art?.toLowerCase() === 'das');
  if (deckId.startsWith('box-')) {
    const b = Number(deckId.slice(4));
    return lessonWords.filter((w) => (w.srs?.box || 1) === b);
  }
  if (deckId.startsWith('folder:')) {
    const fid = deckId.slice(7);
    const folder = folders.find((f) => f.id === fid);
    if (!folder) return [];
    return folder.items.map((it) => {
      const hit = bookWords.find(
        (w) => w.id === it.refId || w.de.toLowerCase() === it.de.toLowerCase()
      );
      if (hit) return hit;
      return {
        id: it.key,
        _lessonId: it.lessonId || lesson?.id || '',
        de: it.de,
        art: it.art || '–',
        plural: it.plural || '–',
        fa: it.fa,
        ex: it.ex,
        exMean: it.exMean,
        status: 'new',
        srs: { box: 1, nextReview: now, correctCount: 0, wrongCount: 0, streak: 0 },
      };
    });
  }
  return lessonWords;
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  book,
  lesson,
  folders,
  settings,
  initialMode,
  onRateWord,
  onAnalyze,
  onCreateFolder,
  onBookmark,
  onToggleMark,
}) => {
  const showPlural = settings?.showPlural ?? true;
  const showIpa = settings?.showIpa ?? true;

  // Show visual Hub so users can see ALL folders and pick ANY study mode
  const [selectedDeckIds, setSelectedDeckIds] = useState<string[]>(() => {
    if (initialMode && initialMode.startsWith('folder:')) return [initialMode];
    if (initialMode === 'all' || initialMode === 'marked' || initialMode === 'unmastered' || initialMode === 'due') {
      return [initialMode];
    }
    return ['due'];
  });
  const [multiMode, setMultiMode] = useState(false);
  const [showHub, setShowHub] = useState(() => !initialMode?.startsWith('folder:'));

  const [studyMode, setStudyMode] = useState<StudyMode>('srs');
  const [direction, setDirection] = useState<Direction>(settings?.defaultCardDirection ?? 'de-fa');
  const [shuffle, setShuffle] = useState(false);
  const [autoRead, setAutoRead] = useState(settings?.autoPlayFlashcard ?? true);
  const [autoPlay, setAutoPlay] = useState(false);
  const [rate, setRate] = useState(settings?.speechRate ?? 0.9);
  const [flipped, setFlipped] = useState(false);
  const [index, setIndex] = useState(0);
  const [reviewedInSession, setReviewedInSession] = useState(0);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [typeResult, setTypeResult] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [showHint, setShowHint] = useState(false);

  // Create folder inline
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);

  const autoPlayRunRef = useRef(0);

  useEffect(() => {
    if (initialMode?.startsWith('folder:')) {
      setSelectedDeckIds([initialMode]);
      setShowHub(false);
    } else if (initialMode === 'due' || initialMode === 'all' || initialMode === 'marked' || initialMode === 'unmastered') {
      setSelectedDeckIds([initialMode]);
    }
  }, [initialMode]);

  const deckOptions = useMemo<DeckOption[]>(() => {
    const lessonWords = lesson?.words || [];
    const bookWords = (book?.lessons || []).flatMap((l) => l.words || []);
    const now = Date.now();
    const list: DeckOption[] = [
      {
        id: 'due',
        label: 'آماده مرور SRS',
        sub: 'درس فعلی',
        count: lessonWords.filter((w) => !w.srs?.nextReview || w.srs.nextReview <= now).length,
        group: 'smart',
      },
      {
        id: 'all',
        label: 'همه لغات درس',
        sub: lesson?.title || 'درس فعلی',
        count: lessonWords.length,
        group: 'smart',
      },
      {
        id: 'book-due',
        label: 'SRS کل کتاب',
        sub: 'همه درس‌ها',
        count: bookWords.filter((w) => !w.srs?.nextReview || w.srs.nextReview <= now).length,
        group: 'smart',
      },
      {
        id: 'book-all',
        label: 'همه لغات کل کتاب',
        sub: book?.name || 'کتاب',
        count: bookWords.length,
        group: 'smart',
      },
      {
        id: 'unmastered',
        label: 'تسلط‌نیافته‌ها',
        sub: 'نیاز به تمرین',
        count: lessonWords.filter((w) => w.status !== 'mastered').length,
        group: 'smart',
      },
      {
        id: 'heart',
        label: 'قلبدارها',
        sub: 'کل کتاب',
        count: bookWords.filter((w) => w.heart).length,
        group: 'mark',
        color: '#f43f5e',
      },
      {
        id: 'star',
        label: 'ستاره‌دارها',
        sub: 'کل کتاب',
        count: bookWords.filter((w) => w.star).length,
        group: 'mark',
        color: '#f59e0b',
      },
      {
        id: 'fire',
        label: 'آتش‌دارها (سخت)',
        sub: 'کل کتاب',
        count: bookWords.filter((w) => w.fire).length,
        group: 'mark',
        color: '#f97316',
      },
      {
        id: 'art-der',
        label: 'فقط der',
        sub: 'مذکر',
        count: lessonWords.filter((w) => w.art?.toLowerCase() === 'der').length,
        group: 'article',
        color: '#0ea5e9',
      },
      {
        id: 'art-die',
        label: 'فقط die',
        sub: 'مونث',
        count: lessonWords.filter((w) => w.art?.toLowerCase() === 'die').length,
        group: 'article',
        color: '#f43f5e',
      },
      {
        id: 'art-das',
        label: 'فقط das',
        sub: 'خنثی',
        count: lessonWords.filter((w) => w.art?.toLowerCase() === 'das').length,
        group: 'article',
        color: '#10b981',
      },
      ...[1, 2, 3, 4, 5].map((b) => ({
        id: `box-${b}`,
        label: `جعبه ${b}`,
        sub: b >= 4 ? 'رو به تسلط' : 'در حال مرور',
        count: lessonWords.filter((w) => (w.srs?.box || 1) === b).length,
        group: 'box' as const,
      })),
      ...folders
        .filter((f) => !f.section || f.section === 'flashcards')
        .map((f) => ({
          id: `folder:${f.id}`,
          label: f.name,
          sub: 'پوشه شخصی',
          count: f.items.length,
          group: 'folder' as const,
          color: f.color,
        })),
    ];
    return list;
  }, [book, lesson, folders]);

  const deck = useMemo(() => {
    const map = new Map<string, WordItem & { _lessonId: string }>();
    for (const did of selectedDeckIds) {
      for (const w of resolveDeckWords(did, book, lesson, folders)) {
        const key = `${w._lessonId}:${w.id}`;
        if (!map.has(key)) map.set(key, w);
      }
    }
    const list = Array.from(map.values());
    if (shuffle) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    return list;
  }, [selectedDeckIds, book, lesson, folders, shuffle]);

  const current = deck[index] || deck[0] || null;
  const currentDirection: 'de-fa' | 'fa-de' = useMemo(() => {
    if (direction !== 'mixed') return direction;
    return index % 2 === 0 ? 'de-fa' : 'fa-de';
  }, [direction, index]);

  useEffect(() => {
    setIndex(0);
    setFlipped(false);
    setTypedAnswer('');
    setTypeResult('idle');
    setShowHint(false);
    setAutoPlay(false);
  }, [selectedDeckIds.join(','), shuffle, lesson?.id]);

  // Auto-read German word when card changes (if enabled and not in hands-free loop)
  useEffect(() => {
    if (showHub || !autoRead || autoPlay || !current || flipped) return;
    if (currentDirection === 'de-fa') {
      const full = isNounArticle(current.art) ? `${current.art} ${current.de}` : current.de;
      speakGerman(current.speak || full, current.audioUrl, rate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, showHub, autoRead, autoPlay, currentDirection, flipped]);

  // Hands-free Auto-Play Deck Loop
  useEffect(() => {
    if (!autoPlay || showHub || !deck.length) return;
    const myRun = ++autoPlayRunRef.current;

    const loop = async () => {
      for (let i = index; i < deck.length; i++) {
        if (autoPlayRunRef.current !== myRun) return;
        setIndex(i);
        setFlipped(false);
        const card = deck[i];
        const fullDe = card.speak || (isNounArticle(card.art) ? `${card.art} ${card.de}` : card.de);
        await speakGermanAsync(fullDe, card.audioUrl, rate);
        await waitMs(1200);
        if (autoPlayRunRef.current !== myRun) return;
        setFlipped(true);
        const exList = getWordExamples(card);
        if (exList.length > 0) {
          await waitMs(600);
          if (autoPlayRunRef.current !== myRun) return;
          await speakGermanAsync(exList[0].sentence.de, exList[0].sentence.audio, rate);
        }
        await waitMs(1600);
      }
      if (autoPlayRunRef.current === myRun) {
        setAutoPlay(false);
      }
    };

    void loop();
    return () => {
      autoPlayRunRef.current += 1;
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, showHub]);

  const stopAutoPlay = () => {
    autoPlayRunRef.current += 1;
    setAutoPlay(false);
    stopSpeaking();
  };

  const handleToggleDeck = (id: string) => {
    if (!multiMode) {
      setSelectedDeckIds([id]);
      setShowHub(false);
      return;
    }
    setSelectedDeckIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id]
    );
  };

  const handleRate = (rating: 'bad' | 'medium' | 'good') => {
    if (!current) return;
    if (current._lessonId) {
      onRateWord(current.id, current._lessonId, rating);
    }
    setReviewedInSession((c) => c + 1);
    setFlipped(false);
    setTypedAnswer('');
    setTypeResult('idle');
    setShowHint(false);
    if (deck.length > 1) {
      setIndex((i) => (i + 1) % deck.length);
    }
  };

  const checkTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current || !typedAnswer.trim()) return;
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
    const ans = norm(typedAnswer);
    const targetBare = norm(current.de);
    const targetFull = isNounArticle(current.art) ? norm(`${current.art} ${current.de}`) : targetBare;
    if (ans === targetBare || ans === targetFull) {
      setTypeResult('correct');
      const full = isNounArticle(current.art) ? `${current.art} ${current.de}` : current.de;
      speakGerman(current.speak || full, current.audioUrl, rate);
    } else {
      setTypeResult('wrong');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        showHub ||
        studyMode === 'type' ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (!current) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === '1' && flipped && studyMode === 'srs') {
        handleRate('bad');
      } else if (e.key === '2' && flipped && studyMode === 'srs') {
        handleRate('medium');
      } else if (e.key === '3' && flipped && studyMode === 'srs') {
        handleRate('good');
      } else if (e.key === 'ArrowLeft') {
        setFlipped(false);
        setIndex((i) => (i + 1) % deck.length);
      } else if (e.key === 'ArrowRight') {
        setFlipped(false);
        setIndex((i) => (i - 1 + deck.length) % deck.length);
      } else if (e.key.toLowerCase() === 's') {
        const full = isNounArticle(current.art) ? `${current.art} ${current.de}` : current.de;
        speakGerman(current.speak || full, current.audioUrl, rate);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    onCreateFolder(newFolderName.trim(), newFolderColor, {
      section: 'flashcards',
      bookId: book?.id,
      lessonId: lesson?.id,
    });
    setNewFolderName('');
  };

  if (!lesson) return null;

  // === FULL VISUAL DECK & FOLDER HUB ===
  if (showHub) {
    const folderDecks = deckOptions.filter((d) => d.group === 'folder');
    const smartDecks = deckOptions.filter((d) => d.group === 'smart');
    const markDecks = deckOptions.filter((d) => d.group === 'mark');
    const artDecks = deckOptions.filter((d) => d.group === 'article');
    const boxDecks = deckOptions.filter((d) => d.group === 'box');

    const activeLabelSummary = selectedDeckIds
      .map((id) => deckOptions.find((d) => d.id === id)?.label || id)
      .join(' + ');

    return (
      <div className="space-y-6">
        {/* Hub Top Bar */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-extrabold text-slate-900 dark:text-white">
              مرور فلش‌کارت و همه پوشه‌ها
            </h1>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
              هر پوشه یا دسته را برای مرور انتخاب کنید — یا با «انتخاب ترکیبی» چند پوشه را همزمان مرور کنید.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMultiMode((m) => !m)}
              className={`px-3.5 py-2.5 rounded-xl text-[13px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                multiMode
                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-300'
              }`}
            >
              {multiMode ? '✓ انتخاب ترکیبی فعال' : 'انتخاب ترکیبی چند پوشه'}
            </button>

            <button
              type="button"
              disabled={deck.length === 0}
              onClick={() => setShowHub(false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-950/30 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4" fill="currentColor" />
              شروع مرور ({deck.length} کارت)
            </button>
          </div>
        </div>

        {/* Review Mode & Options Bar */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-3.5 sm:p-4 flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-0.5 max-w-full overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'srs', label: 'SRS هوشمند' },
                { id: 'free', label: 'مرور آزاد' },
                { id: 'type', label: 'املا و تایپ' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setStudyMode(m.id)}
                className={`px-3 py-1.5 rounded-lg text-[12.5px] font-semibold cursor-pointer ${
                  studyMode === m.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <select
            value={direction}
            onChange={(e) => setDirection(e.target.value as Direction)}
            className="px-3 py-2 rounded-xl text-[12.5px] font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
          >
            <option value="de-fa">آلمانی ← فارسی</option>
            <option value="fa-de">فارسی ← آلمانی</option>
            <option value="mixed">تصادفی (دوطرفه)</option>
          </select>

          <button
            type="button"
            onClick={() => setShuffle((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-semibold border cursor-pointer ${
              shuffle
                ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
            درهم‌ریختگی
          </button>

          <button
            type="button"
            onClick={() => setAutoRead((a) => !a)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-semibold border cursor-pointer ${
              autoRead
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            {autoRead ? 'تلفظ خودکار روشن' : 'تلفظ خودکار خاموش'}
          </button>

          {multiMode && (
            <p className="text-[12px] text-indigo-600 dark:text-indigo-300 font-semibold mr-auto">
              انتخاب‌شده: {activeLabelSummary}
            </p>
          )}
        </div>

        {/* ALL Custom Folders Section */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[16.5px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Folder className="w-4.5 h-4.5 text-indigo-500" />
              همه پوشه‌های شخصی شما ({folderDecks.length})
            </h2>

            <form onSubmit={handleCreateFolderSubmit} className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto sm:min-w-[290px]">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="نام پوشه جدید..."
                className="w-full sm:flex-1 min-w-0 h-9 sm:h-8 px-3 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/35"
              />
              <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
                <ColorSwatchPicker
                  value={newFolderColor}
                  onChange={setNewFolderColor}
                  colors={FOLDER_COLORS}
                  size="sm"
                  label="رنگ پوشه"
                />
                <button
                  type="submit"
                  disabled={!newFolderName.trim()}
                  className="inline-flex items-center gap-1 h-9 sm:h-8 px-3 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  ساخت
                </button>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {folderDecks.map((d) => {
              const selected = selectedDeckIds.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleToggleDeck(d.id)}
                  className={`card-lift rounded-2xl border p-4 text-right flex flex-col justify-between gap-3 cursor-pointer ${
                    selected
                      ? 'border-indigo-500 bg-indigo-500/12 ring-2 ring-indigo-500/25'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] hover:border-indigo-400/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Folder className="w-6 h-6" style={{ color: d.color || '#6366f1' }} />
                    <span className="font-mono-num text-[20px] font-extrabold text-slate-900 dark:text-white">
                      {d.count}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[14.5px] font-bold text-slate-900 dark:text-white truncate">
                      {d.label}
                    </p>
                    {selected && <Check className="w-4 h-4 text-indigo-500 shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Smart Decks */}
        <section className="space-y-3">
          <h2 className="text-[16px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-4.5 h-4.5 text-emerald-500" />
            دسته‌های هوشمند (درس و کل کتاب)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {smartDecks.map((d) => {
              const selected = selectedDeckIds.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleToggleDeck(d.id)}
                  className={`card-lift rounded-2xl border p-4 text-right flex flex-col justify-between gap-2 cursor-pointer ${
                    selected
                      ? 'border-indigo-500 bg-indigo-500/12 ring-2 ring-indigo-500/25'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] hover:border-indigo-400/50'
                  }`}
                >
                  <p className="font-mono-num text-[22px] font-extrabold text-slate-900 dark:text-white">
                    {d.count}
                  </p>
                  <div>
                    <p className="text-[14px] font-bold text-slate-900 dark:text-white">{d.label}</p>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {d.sub}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Marks + Articles + Leitner Boxes */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-slate-900 dark:text-white">نشان‌دارهای کل کتاب</h3>
            <div className="space-y-2">
              {markDecks.map((d) => {
                const selected = selectedDeckIds.includes(d.id);
                const Icon = d.id === 'heart' ? Heart : d.id === 'star' ? Star : Flame;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleToggleDeck(d.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border cursor-pointer ${
                      selected
                        ? 'border-indigo-500 bg-indigo-500/12'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-[13.5px] font-semibold text-slate-800 dark:text-slate-100">
                      <Icon className="w-4 h-4" style={{ color: d.color }} fill="currentColor" />
                      {d.label}
                    </span>
                    <span className="font-mono-num text-[13px] font-bold text-slate-600 dark:text-slate-300">
                      {d.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-slate-900 dark:text-white">بر اساس آرتیکل</h3>
            <div className="space-y-2">
              {artDecks.map((d) => {
                const selected = selectedDeckIds.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleToggleDeck(d.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border cursor-pointer ${
                      selected
                        ? 'border-indigo-500 bg-indigo-500/12'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <span className="font-de text-[14px] font-bold" style={{ color: d.color }}>
                      {d.label} <span className="font-sans text-[12px] font-normal text-slate-500">· {d.sub}</span>
                    </span>
                    <span className="font-mono-num text-[13px] font-bold text-slate-600 dark:text-slate-300">
                      {d.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-slate-900 dark:text-white">جعبه‌های لایتنر (SRS)</h3>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {boxDecks.map((d) => {
                const selected = selectedDeckIds.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleToggleDeck(d.id)}
                    className={`rounded-xl border py-3 px-1 text-center cursor-pointer ${
                      selected
                        ? 'border-indigo-500 bg-indigo-500/15'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <p className="font-mono-num text-[17px] font-extrabold text-slate-900 dark:text-white">
                      {d.count}
                    </p>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {d.label}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // === ACTIVE STUDY SESSION ===
  const progressPct = deck.length ? Math.round(((index + 1) / deck.length) * 100) : 0;
  const box = current?.srs?.box || 1;
  const allExamples = current ? getWordExamples(current) : [];
  const activeDeckTitle =
    selectedDeckIds.length === 1
      ? deckOptions.find((d) => d.id === selectedDeckIds[0])?.label ||
        (selectedDeckIds[0].startsWith('folder:')
          ? folders.find((f) => f.id === selectedDeckIds[0].slice(7))?.name || 'پوشه'
          : 'دسته')
      : `${selectedDeckIds.length} دسته ترکیبی`;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Compact Session Bar */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                stopAutoPlay();
                setShowHub(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200 hover:border-indigo-400 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              همه پوشه‌ها
            </button>
            <span className="text-[13px] font-bold text-slate-900 dark:text-white truncate max-w-[160px] sm:max-w-[240px]">
              {activeDeckTitle}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => (autoPlay ? stopAutoPlay() : setAutoPlay(true))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-bold border cursor-pointer ${
                autoPlay
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
              }`}
              title="پخش خودکار دست‌آزاد کارت‌ها"
            >
              {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" fill="currentColor" />}
              {autoPlay ? 'توقف' : 'پخش پشت‌سرهم'}
            </button>

            <button
              type="button"
              onClick={() => setStudyMode((m) => (m === 'srs' ? 'free' : m === 'free' ? 'type' : 'srs'))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[12px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {studyMode === 'type' ? <Keyboard className="w-3.5 h-3.5" /> : <SlidersHorizontal className="w-3.5 h-3.5" />}
              {studyMode === 'srs' ? 'SRS' : studyMode === 'free' ? 'آزاد' : 'املا'}
            </button>

            <select
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              className="px-2 py-1.5 rounded-xl text-[11.5px] font-mono-num border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
            >
              <option value={0.7}>0.7×</option>
              <option value={0.85}>0.85×</option>
              <option value={0.9}>0.9×</option>
              <option value={1}>1×</option>
            </select>

            <span className="font-mono-num text-[12px] font-bold text-slate-600 dark:text-slate-300 px-1.5">
              {deck.length ? `${Math.min(index + 1, deck.length)}/${deck.length}` : '0/0'}
            </span>
          </div>
        </div>

        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-l from-indigo-500 to-emerald-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Empty Deck */}
      {!current ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-12 text-center space-y-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
          <h2 className="text-[20px] font-bold text-slate-900 dark:text-white">
            لغتی در این دسته باقی نمانده است
          </h2>
          <button
            type="button"
            onClick={() => setShowHub(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13.5px] font-bold bg-indigo-600 text-white hover:bg-indigo-500 cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            انتخاب پوشه یا دسته دیگر
          </button>
        </div>
      ) : studyMode === 'type' ? (
        /* === TYPING & SPELLING MODE === */
        <div className="rounded-[28px] border border-indigo-400/35 bg-gradient-to-br from-[#1b2247] via-[#1c254e] to-[#141a35] text-white p-7 sm:p-10 space-y-6 shadow-2xl">
          <div className="flex items-center justify-between text-[12px] text-indigo-200">
            <span>حالت املا و تایپ آلمانی</span>
            <button
              type="button"
              onClick={() => {
                const full = isNounArticle(current.art) ? `${current.art} ${current.de}` : current.de;
                speakGerman(current.speak || full, current.audioUrl, rate);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              شنیدن تلفظ
            </button>
          </div>

          <div className="text-center space-y-2 py-2">
            <p className="text-[30px] sm:text-[36px] font-extrabold">{current.fa}</p>
            {showHint && (
              <p dir="ltr" className="font-mono-num text-[14px] text-amber-300">
                راهنما: {isNounArticle(current.art) ? `${current.art} ` : ''}
                {current.de.slice(0, 2)}{'_'.repeat(Math.max(1, current.de.length - 2))}
              </p>
            )}
          </div>

          <form onSubmit={checkTyped} className="space-y-3">
            <input
              type="text"
              dir="ltr"
              value={typedAnswer}
              onChange={(e) => {
                setTypedAnswer(e.target.value);
                setTypeResult('idle');
              }}
              placeholder="لغت آلمانی را تایپ کنید..."
              autoFocus
              className="w-full px-4 py-3.5 rounded-2xl text-[18px] font-de text-center bg-black/30 border border-white/20 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl text-[14px] font-bold bg-indigo-500 hover:bg-indigo-400 text-white cursor-pointer"
              >
                بررسی پاسخ
              </button>
              <button
                type="button"
                onClick={() => setShowHint(true)}
                className="px-4 py-2.5 rounded-xl text-[13px] font-semibold bg-white/10 hover:bg-white/20 text-indigo-100 cursor-pointer"
              >
                راهنما
              </button>
              <button
                type="button"
                onClick={() => {
                  setTypedAnswer('');
                  setTypeResult('idle');
                  setShowHint(false);
                  setIndex((i) => (i + 1) % deck.length);
                }}
                className="px-4 py-2.5 rounded-xl text-[13px] font-semibold bg-white/10 hover:bg-white/20 text-indigo-100 cursor-pointer"
              >
                کارت بعدی
              </button>
            </div>
          </form>

          {typeResult !== 'idle' && (
            <div
              className={`rounded-2xl p-4 flex items-center justify-between gap-3 border ${
                typeResult === 'correct'
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-100'
                  : 'bg-rose-500/20 border-rose-400/40 text-rose-100'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {typeResult === 'correct' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-300 shrink-0" />
                )}
                <p className="text-[14px] font-semibold">
                  {typeResult === 'correct'
                    ? 'آفرین! دقیقاً درست نوشتید.'
                    : `پاسخ درست: ${isNounArticle(current.art) ? `${current.art} ` : ''}${current.de}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTypedAnswer('');
                  setTypeResult('idle');
                  setShowHint(false);
                  setIndex((i) => (i + 1) % deck.length);
                }}
                className="px-3.5 py-1.5 rounded-xl text-[12.5px] font-bold bg-white/20 hover:bg-white/30 cursor-pointer shrink-0"
              >
                بعدی
              </button>
            </div>
          )}
        </div>
      ) : (
        /* === 3D FLIP CARD (SRS / FREE MODE) === */
        <>
          <div className="fc-perspective">
            <div
              onClick={() => setFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setFlipped((f) => !f);
              }}
              className={`fc-inner relative w-full min-h-[410px] sm:min-h-[450px] cursor-pointer ${
                flipped ? 'is-flipped' : ''
              }`}
            >
              {/* FRONT */}
              <div
                className={`fc-face absolute inset-0 rounded-[28px] border bg-gradient-to-br ${frontArtGlow(current.art)} text-white p-7 sm:p-10 flex flex-col items-center justify-between text-center shadow-2xl shadow-slate-950/35`}
              >
                <div className="w-full flex items-center justify-between text-[12px] text-slate-300">
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((dot) => (
                      <span
                        key={dot}
                        className={`w-2 h-2 rounded-full ${
                          dot <= box ? 'bg-emerald-400' : 'bg-white/20'
                        }`}
                      />
                    ))}
                    <span className="font-mono-num mr-1">جعبه {box}/5</span>
                  </div>

                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    {current._lessonId && (
                      <>
                        <button
                          type="button"
                          onClick={() => onToggleMark(current.id, current._lessonId, 'heart')}
                          className={`p-1.5 rounded-lg cursor-pointer ${current.heart ? 'text-rose-400' : 'text-white/40 hover:text-rose-300'}`}
                        >
                          <Heart className="w-4 h-4" fill={current.heart ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleMark(current.id, current._lessonId, 'star')}
                          className={`p-1.5 rounded-lg cursor-pointer ${current.star ? 'text-amber-300' : 'text-white/40 hover:text-amber-300'}`}
                        >
                          <Star className="w-4 h-4" fill={current.star ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleMark(current.id, current._lessonId, 'fire')}
                          className={`p-1.5 rounded-lg cursor-pointer ${current.fire ? 'text-orange-400' : 'text-white/40 hover:text-orange-300'}`}
                        >
                          <Flame className="w-4 h-4" fill={current.fire ? 'currentColor' : 'none'} />
                        </button>
                      </>
                    )}
                    {book && (
                      <button
                        type="button"
                        onClick={() =>
                          onBookmark({
                            type: 'word',
                            refId: current.id,
                            bookId: book.id,
                            lessonId: current._lessonId || lesson.id,
                            lessonTitle: lesson.title,
                            source: 'فلش‌کارت',
                            de: current.de,
                            fa: current.fa,
                            art: current.art,
                            plural: current.plural,
                            ex: current.ex,
                            exMean: current.exMean,
                          })
                        }
                        className="p-1.5 rounded-lg text-white/50 hover:text-white cursor-pointer"
                        title="ذخیره در پوشه"
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-4 my-auto py-4">
                  {currentDirection === 'de-fa' ? (
                    <>
                      <div className="flex items-center justify-center gap-3 flex-wrap" dir="ltr">
                        {isNounArticle(current.art) && (
                          <span className={`font-de text-[19px] font-bold px-3 py-1 rounded-xl ${artBadgeDark(current.art)}`}>
                            {current.art}
                          </span>
                        )}
                        <p className="font-de text-[36px] sm:text-[46px] font-extrabold text-white tracking-tight leading-tight">
                          {current.de}
                        </p>
                      </div>
                      {showPlural && (() => {
                        const pluralText = formatPluralDisplay(current.plural);
                        if (pluralText) {
                          return (
                            <div className="flex justify-center">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[14px] font-semibold bg-amber-400/20 text-amber-100 border border-amber-300/35">
                                <span className="text-[12px] opacity-80">جمع:</span>
                                <span dir="ltr" className="font-de font-bold">{pluralText}</span>
                              </span>
                            </div>
                          );
                        }
                        if (isNounArticle(current.art)) {
                          return (
                            <p className="text-[12px] text-indigo-200/60">
                              بدون جمع ثبت‌شده
                            </p>
                          );
                        }
                        return null;
                      })()}
                      {showIpa && current.ipa && (
                        <p dir="ltr" className="font-mono-num text-[13.5px] text-indigo-200/70">
                          /{current.ipa.replace(/^\/|\/$/g, '')}/
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-[32px] sm:text-[40px] font-extrabold text-white leading-snug">
                      {current.fa}
                    </p>
                  )}
                </div>

                <div className="w-full flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const full = isNounArticle(current.art) ? `${current.art} ${current.de}` : current.de;
                      speakGerman(current.speak || full, current.audioUrl, rate);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-semibold bg-white/12 hover:bg-white/22 border border-white/15 text-white transition-colors cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    تلفظ (S)
                  </button>
                  <span className="text-[12px] text-indigo-200/80">
                    {allExamples.length > 0 ? `${allExamples.length} مثال در پشت کارت · ` : ''}کلیک یا Space
                  </span>
                </div>
              </div>

              {/* BACK — Shows ALL Examples with Audio & Full Analysis */}
              <div className="fc-face fc-face-back absolute inset-0 rounded-[28px] border border-emerald-400/35 bg-gradient-to-br from-[#064e3b] via-[#065f46] to-[#0a3f38] text-white p-6 sm:p-8 flex flex-col justify-between shadow-2xl shadow-emerald-950/35">
                <div className="flex items-center justify-between text-[12.5px] text-emerald-100/85 shrink-0">
                  <span className="font-de font-bold text-white">
                    {isNounArticle(current.art) ? `${current.art} ${current.de}` : current.de}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFlipped(false);
                    }}
                    className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    برگشت
                  </button>
                </div>

                <div className="text-center space-y-2 my-3 shrink-0">
                  <p className="text-[28px] sm:text-[32px] font-extrabold text-white">
                    {current.fa}
                  </p>
                  {showPlural && (() => {
                    const pluralText = formatPluralDisplay(current.plural);
                    if (!pluralText) return null;
                    return (
                      <div className="flex justify-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[13px] font-semibold bg-amber-400/20 text-amber-100 border border-amber-300/35">
                          <span className="text-[11.5px] opacity-85">جمع:</span>
                          <span dir="ltr" className="font-de font-bold">{pluralText}</span>
                        </span>
                      </div>
                    );
                  })()}
                  {current.note && (
                    <p className="text-[12.5px] text-emerald-100/85 max-w-lg mx-auto">
                      {current.note}
                    </p>
                  )}
                </div>

                {/* Scrollable ALL examples list */}
                {allExamples.length > 0 ? (
                  <div
                    className="flex-1 min-h-0 overflow-y-auto space-y-2 pl-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {allExamples.map(({ sentence, label }) => (
                      <div
                        key={sentence.id}
                        className="rounded-xl bg-black/25 backdrop-blur-sm border border-white/15 p-3 space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p dir="ltr" className="font-de text-[14px] font-semibold text-white text-left leading-relaxed flex-1">
                            {sentence.de}
                          </p>
                          <button
                            type="button"
                            onClick={() => speakGerman(sentence.de, sentence.audio, rate)}
                            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0 cursor-pointer"
                            title="پخش صوتی"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {sentence.fa && (
                          <p className="text-[12.5px] text-emerald-100/90 leading-relaxed">
                            {sentence.fa}
                          </p>
                        )}
                        <div className="flex items-center justify-between text-[11px] pt-0.5">
                          <span className="text-emerald-200/70">{label}</span>
                          <button
                            type="button"
                            onClick={() => onAnalyze(sentence, `${current.de} · ${label}`)}
                            className="inline-flex items-center gap-1 font-bold text-amber-300 hover:underline cursor-pointer"
                          >
                            <SearchCheck className="w-3 h-3" />
                            تحلیل جمله
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div />
                )}
              </div>
            </div>
          </div>

          {/* Action Row */}
          {flipped && studyMode === 'srs' ? (
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => handleRate('bad')}
                className="card-lift rounded-2xl border border-rose-500/35 bg-rose-500/12 hover:bg-rose-500/22 py-3 px-2 sm:py-3.5 sm:px-3 text-center cursor-pointer"
              >
                <p className="text-[13.5px] sm:text-[15px] font-extrabold text-rose-600 dark:text-rose-300">بلد نبودم</p>
                <p className="text-[10.5px] sm:text-[11px] text-rose-600/80 dark:text-rose-300/80 mt-0.5">10 دقیقه · 1</p>
              </button>
              <button
                type="button"
                onClick={() => handleRate('medium')}
                className="card-lift rounded-2xl border border-amber-500/35 bg-amber-500/12 hover:bg-amber-500/22 py-3 px-2 sm:py-3.5 sm:px-3 text-center cursor-pointer"
              >
                <p className="text-[13.5px] sm:text-[15px] font-extrabold text-amber-700 dark:text-amber-300">نصفه</p>
                <p className="text-[10.5px] sm:text-[11px] text-amber-700/80 dark:text-amber-300/80 mt-0.5">فردا · 2</p>
              </button>
              <button
                type="button"
                onClick={() => handleRate('good')}
                className="card-lift rounded-2xl border border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/22 py-3 px-2 sm:py-3.5 sm:px-3 text-center cursor-pointer"
              >
                <p className="text-[13.5px] sm:text-[15px] font-extrabold text-emerald-700 dark:text-emerald-300">بلدم</p>
                <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">جعبه بعد · 3</p>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  setIndex((i) => (i - 1 + deck.length) % deck.length);
                }}
                className="inline-flex items-center gap-1 px-4 py-3 rounded-2xl text-[13.5px] font-semibold border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
                قبلی
              </button>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="flex-1 max-w-xs py-3 rounded-2xl text-[14px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-950/30 transition-colors cursor-pointer"
              >
                {flipped ? 'نمایش رویه کارت' : 'نمایش پاسخ'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  setIndex((i) => (i + 1) % deck.length);
                }}
                className="inline-flex items-center gap-1 px-4 py-3 rounded-2xl text-[13.5px] font-semibold border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                بعدی
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          )}

          {reviewedInSession > 0 && (
            <p className="text-center text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
              مرورشده در این جلسه: {reviewedInSession} کارت
            </p>
          )}
        </>
      )}
    </div>
  );
};
