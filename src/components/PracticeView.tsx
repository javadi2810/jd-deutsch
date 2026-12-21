'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Zap,
  Puzzle,
  Headphones,
  AlignLeft,
  Volume2,
  RotateCcw,
  CheckCircle2,
  Flame,
  Trophy,
  Heart,
  Star,
  Lock,
  Crown,
  Sparkles,
  BookOpen,
  ArrowUp,
  ArrowDown,
  X,
  Check,
  Keyboard,
  Play,
  SlidersHorizontal,
  Brain,
  Clock,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import type { BookData, LessonData, SrsRating, SrsSource, WordItem } from '../types';
import { formatPluralDisplay, speakGerman } from '../lib/audio';
import {
  computeNextAnkiState,
  computeSrsDashboardStats,
  formatDueLabelFa,
  formatIntervalFa,
  type TrackedWordItem,
} from '../lib/srsEngine';

interface PracticeViewProps {
  book: BookData | null;
  lesson: LessonData | null;
  books?: BookData[];
  initialTab?: string;
  onClearInitialTab?: () => void;
  onAwardXp?: (amount: number, bumpStreak?: boolean) => void;
  onRateWord?: (
    wordId: string,
    lessonId: string,
    rating: SrsRating,
    bookIdOverride?: string,
    options?: { source?: SrsSource; silentXp?: boolean; antiSpam?: boolean }
  ) => void;
  onSaveStageProgress?: (
    stageId: string,
    entry: {
      bookId?: string;
      lessonId?: string;
      stars: number;
      bestAccuracy: number;
      completedAt: number;
    }
  ) => void;
  onSaveBookOrder?: (bookOrder: Array<{ bookId: string; enabled: boolean }>) => void;
}

type TopView = 'lesson-path' | 'all-books' | 'anki-review' | 'arcade';
type AnkiFilter = 'urgent' | 'lapsed' | 'duolingo' | 'lesson' | 'all';
type PracticeMode = 'article' | 'match' | 'listen' | 'scramble';

interface StageProgress {
  stars: number;
  bestAccuracy: number;
  completedAt: number;
}

type ProgressMap = Record<string, StageProgress>;

interface BookOrderEntry {
  bookId: string;
  enabled: boolean;
}

interface LessonStage {
  id: string;
  bookId: string;
  bookName: string;
  lessonId: string;
  lessonTitle: string;
  title: string;
  subtitle: string;
  kind: 'vocab' | 'article' | 'sentences' | 'boss';
  words: WordItem[];
  sentencePool: Array<{ id: string; de: string; fa: string; audio?: string }>;
  isBoss?: boolean;
}

type Exercise =
  | {
      id: string;
      kind: 'de-fa-mc';
      promptDe: string;
      audio?: string;
      artHint?: string;
      correct: string;
      options: string[];
      wordRef: WordItem;
    }
  | {
      id: string;
      kind: 'fa-de-mc';
      promptFa: string;
      correct: string;
      audio?: string;
      options: string[];
      wordRef: WordItem;
    }
  | {
      id: string;
      kind: 'article';
      wordDe: string;
      fa: string;
      audio?: string;
      correct: 'der' | 'die' | 'das';
      wordRef: WordItem;
    }
  | {
      id: string;
      kind: 'listen';
      audioText: string;
      audio?: string;
      correct: string;
      revealDe: string;
      options: string[];
      wordRef: WordItem;
    }
  | {
      id: string;
      kind: 'typing';
      promptFa: string;
      artHint?: string;
      expected: string;
      displayExpected: string;
      audio?: string;
      isDictation?: boolean;
      wordRef: WordItem;
    }
  | {
      id: string;
      kind: 'word-bank';
      promptFa: string;
      targetSentence: string;
      tokens: Array<{ key: string; text: string }>;
      audio?: string;
    }
  | {
      id: string;
      kind: 'match-mini';
      pairs: Array<{ id: string; de: string; fa: string; audio?: string }>;
    };

const PROGRESS_KEY = 'jd_duolingo_progress_v1';
const BOOK_ORDER_KEY = 'jd_duolingo_book_order_v1';
const GERMAN_CHARS = ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'];

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeGerman(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"„“()]/g, '')
    .replace(/\s+/g, ' ');
}

function getRealArticle(art?: string | null): 'der' | 'die' | 'das' | null {
  const clean = (art || '').trim().toLowerCase();
  return clean === 'der' || clean === 'die' || clean === 'das' ? clean : null;
}

function formatWordWithArt(w: WordItem): string {
  const art = getRealArticle(w.art);
  return art ? `${art} ${w.de}` : w.de;
}

function extractSentences(lesson: LessonData): Array<{ id: string; de: string; fa: string; audio?: string }> {
  const out: Array<{ id: string; de: string; fa: string; audio?: string }> = [];
  const seen = new Set<string>();
  const push = (id: string, de?: string, fa?: string, audio?: string) => {
    const cleanDe = (de || '').trim();
    const cleanFa = (fa || '').trim();
    if (!cleanDe || !cleanFa) return;
    const count = cleanDe.split(/\s+/).length;
    if (count < 3 || count > 10) return;
    const key = cleanDe.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ id, de: cleanDe, fa: cleanFa, audio });
  };

  for (const w of lesson.words || []) {
    push(`w-${w.id}`, w.ex, w.exMean, w.exAudio);
  }
  for (const s of lesson.stories || []) {
    for (const line of s.sentences || []) push(`s-${s.id}-${line.id}`, line.de, line.fa, line.audio);
  }
  for (const d of lesson.dialogues || []) {
    for (const line of d.lines || []) push(`d-${d.id}-${line.id}`, line.de, line.fa, line.audio);
  }
  for (const g of lesson.grammar || []) {
    for (const ex of g.examples || []) push(`g-${g.id}-${ex.id}`, ex.de, ex.fa, ex.audio);
  }
  return out;
}

function buildLessonStages(bookId: string, bookName: string, lesson: LessonData): LessonStage[] {
  const words = lesson.words || [];
  const sentences = extractSentences(lesson);
  const stages: LessonStage[] = [];
  if (words.length === 0 && sentences.length === 0) return stages;

  // Split ALL lesson words into chunks of 5-7 so nothing is missed
  const chunkSize = words.length <= 10 ? 5 : 6;
  for (let i = 0; i < words.length; i += chunkSize) {
    const chunk = words.slice(i, i + chunkSize);
    const num = Math.floor(i / chunkSize) + 1;
    stages.push({
      id: `${bookId}:${lesson.id}:vocab:${num}`,
      bookId,
      bookName,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      title: `واژگان ${num}`,
      subtitle: `${chunk.length} لغت درس (ترجمه، شنیدن و املا)`,
      kind: 'vocab',
      words: chunk,
      sentencePool: sentences.slice(0, 6),
    });
  }

  // Article checkpoint if lesson has nouns
  const nouns = words.filter((w) => ['der', 'die', 'das'].includes((w.art || '').toLowerCase()));
  if (nouns.length >= 2) {
    stages.push({
      id: `${bookId}:${lesson.id}:article`,
      bookId,
      bookName,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      title: 'چالش آرتیکل‌ها',
      subtitle: `${nouns.length} اسم با der / die / das`,
      kind: 'article',
      words: nouns,
      sentencePool: [],
    });
  }

  // Sentences / grammar checkpoint
  if (sentences.length >= 2) {
    stages.push({
      id: `${bookId}:${lesson.id}:sentences`,
      bookId,
      bookName,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      title: 'جمله‌سازی و ساختار',
      subtitle: `${Math.min(sentences.length, 8)} جمله کاربردی درس`,
      kind: 'sentences',
      words: words.slice(0, 6),
      sentencePool: sentences.slice(0, 8),
    });
  }

  // Hard Boss stage mixing everything in the lesson
  if (words.length >= 3) {
    const hardWords = [...words].sort((a, b) => b.de.length - a.de.length).slice(0, Math.min(10, words.length));
    stages.push({
      id: `${bookId}:${lesson.id}:boss`,
      bookId,
      bookName,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      title: 'مرحله سخت نهایی',
      subtitle: 'ترکیبی: تایپ آلمانی، شنیداری و جمله‌سازی',
      kind: 'boss',
      words: hardWords,
      sentencePool: sentences.slice(0, 5),
      isBoss: true,
    });
  }

  return stages;
}

function buildExercises(stage: LessonStage, distractorsPool: WordItem[]): Exercise[] {
  const list: Exercise[] = [];
  const allDistractors = distractorsPool.length >= 4 ? distractorsPool : stage.words;

  const pickFaOptions = (target: WordItem): string[] => {
    const others = shuffleArr(
      allDistractors.filter((w) => w.id !== target.id && w.fa.trim() && w.fa.trim() !== target.fa.trim())
    )
      .map((w) => w.fa.trim())
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .slice(0, 3);
    return shuffleArr([target.fa.trim(), ...others]);
  };

  const pickDeOptions = (target: WordItem): string[] => {
    const targetTxt = formatWordWithArt(target);
    const others = shuffleArr(allDistractors.filter((w) => w.id !== target.id && w.de.trim() !== target.de.trim()))
      .map((w) => formatWordWithArt(w))
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .slice(0, 3);
    return shuffleArr([targetTxt, ...others]);
  };

  if (stage.kind === 'article') {
    const picked = shuffleArr(stage.words).slice(0, 12);
    picked.forEach((w, idx) => {
      const art = (w.art || '').toLowerCase() as 'der' | 'die' | 'das';
      if (['der', 'die', 'das'].includes(art)) {
        list.push({
          id: `art-${idx}-${w.id}`,
          kind: 'article',
          wordDe: w.de,
          fa: w.fa,
          audio: w.audioUrl,
          correct: art,
          wordRef: w,
        });
      }
    });
    if (picked.length >= 3) {
      list.push({
        id: `match-art`,
        kind: 'match-mini',
        pairs: shuffleArr(picked)
          .slice(0, 4)
          .map((w) => ({ id: w.id, de: formatWordWithArt(w), fa: w.fa, audio: w.audioUrl })),
      });
    }
    return list;
  }

  if (stage.kind === 'sentences') {
    const picked = shuffleArr(stage.sentencePool).slice(0, 7);
    picked.forEach((s, idx) => {
      const rawTokens = s.de.trim().split(/\s+/);
      list.push({
        id: `wb-${idx}-${s.id}`,
        kind: 'word-bank',
        promptFa: s.fa,
        targetSentence: s.de.trim(),
        tokens: shuffleArr(rawTokens.map((text, i) => ({ key: `${idx}-${i}-${text}`, text }))),
        audio: s.audio,
      });
    });
    if (stage.words.length >= 2) {
      const w = stage.words[0];
      list.push({
        id: `sent-listen-${w.id}`,
        kind: 'listen',
        audioText: formatWordWithArt(w),
        audio: w.audioUrl,
        correct: w.fa,
        revealDe: formatWordWithArt(w),
        options: pickFaOptions(w),
        wordRef: w,
      });
    }
    return list;
  }

  if (stage.kind === 'boss') {
    const words = shuffleArr(stage.words);
    words.forEach((w, idx) => {
      const mode = idx % 4;
      if (mode === 0) {
        list.push({
          id: `boss-type-${idx}-${w.id}`,
          kind: 'typing',
          promptFa: w.fa,
          artHint: getRealArticle(w.art) || undefined,
          expected: w.de,
          displayExpected: formatWordWithArt(w),
          audio: w.audioUrl,
          wordRef: w,
        });
      } else if (mode === 1) {
        list.push({
          id: `boss-dict-${idx}-${w.id}`,
          kind: 'typing',
          promptFa: `شنیداری — آنچه می‌شنوید را تایپ کنید (${w.fa})`,
          expected: w.de,
          displayExpected: formatWordWithArt(w),
          audio: w.audioUrl,
          isDictation: true,
          wordRef: w,
        });
      } else if (mode === 2 && ['der', 'die', 'das'].includes((w.art || '').toLowerCase())) {
        list.push({
          id: `boss-art-${idx}-${w.id}`,
          kind: 'article',
          wordDe: w.de,
          fa: w.fa,
          audio: w.audioUrl,
          correct: w.art.toLowerCase() as 'der' | 'die' | 'das',
          wordRef: w,
        });
      } else {
        list.push({
          id: `boss-fade-${idx}-${w.id}`,
          kind: 'fa-de-mc',
          promptFa: w.fa,
          correct: formatWordWithArt(w),
          audio: w.audioUrl,
          options: pickDeOptions(w),
          wordRef: w,
        });
      }
    });
    if (stage.sentencePool.length > 0) {
      const s = shuffleArr(stage.sentencePool)[0];
      const rawTokens = s.de.trim().split(/\s+/);
      list.push({
        id: `boss-wb-${s.id}`,
        kind: 'word-bank',
        promptFa: s.fa,
        targetSentence: s.de.trim(),
        tokens: shuffleArr(rawTokens.map((text, i) => ({ key: `b-${i}-${text}`, text }))),
        audio: s.audio,
      });
    }
    return list;
  }

  // Standard 'vocab' stage covering every single word in this chunk
  const chunkWords = shuffleArr(stage.words);
  chunkWords.forEach((w, idx) => {
    list.push({
      id: `v-defa-${idx}-${w.id}`,
      kind: 'de-fa-mc',
      promptDe: formatWordWithArt(w),
      audio: w.audioUrl,
      artHint: getRealArticle(w.art) || undefined,
      correct: w.fa.trim(),
      options: pickFaOptions(w),
      wordRef: w,
    });
  });

  if (chunkWords.length >= 3) {
    list.push({
      id: `v-match-${stage.id}`,
      kind: 'match-mini',
      pairs: shuffleArr(chunkWords)
        .slice(0, 4)
        .map((w) => ({ id: w.id, de: formatWordWithArt(w), fa: w.fa, audio: w.audioUrl })),
    });
  }

  chunkWords.slice(0, 3).forEach((w, idx) => {
    list.push({
      id: `v-listen-${idx}-${w.id}`,
      kind: 'listen',
      audioText: formatWordWithArt(w),
      audio: w.audioUrl,
      correct: w.fa.trim(),
      revealDe: formatWordWithArt(w),
      options: pickFaOptions(w),
      wordRef: w,
    });
  });

  const typingCandidate = chunkWords[0];
  if (typingCandidate) {
    list.push({
      id: `v-type-${typingCandidate.id}`,
      kind: 'typing',
      promptFa: typingCandidate.fa,
      artHint: getRealArticle(typingCandidate.art) || undefined,
      expected: typingCandidate.de,
      displayExpected: formatWordWithArt(typingCandidate),
      audio: typingCandidate.audioUrl,
      wordRef: typingCandidate,
    });
  }

  return list;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  book,
  lesson,
  books,
  initialTab,
  onClearInitialTab,
  onAwardXp,
  onRateWord,
  onSaveStageProgress,
  onSaveBookOrder,
}) => {
  const [topView, setTopView] = useState<TopView>(() => {
    if (initialTab === 'anki-review' || initialTab === 'all-books' || initialTab === 'arcade' || initialTab === 'lesson-path') {
      return initialTab;
    }
    return 'lesson-path';
  });
  const [progress, setProgress] = useState<ProgressMap>({});
  const [bookOrder, setBookOrder] = useState<BookOrderEntry[]>([]);
  const [showOrderConfig, setShowOrderConfig] = useState(false);

  // Classic arcade state (preserved 100%)
  const [scope, setScope] = useState<'lesson' | 'book'>('lesson');
  const [mode, setMode] = useState<PracticeMode>('article');

  // Anki smart review state
  const [ankiFilter, setAnkiFilter] = useState<AnkiFilter>('urgent');
  const [ankiDirection, setAnkiDirection] = useState<'de-fa' | 'fa-de'>('de-fa');
  const [ankiFlipped, setAnkiFlipped] = useState(false);
  const [ankiSessionReviewed, setAnkiSessionReviewed] = useState(0);
  const [ankiSessionMissed, setAnkiSessionMissed] = useState(0);
  const [ankiSkippedIds, setAnkiSkippedIds] = useState<Record<string, boolean>>({});
  const [ankiDeferredIds, setAnkiDeferredIds] = useState<Record<string, number>>({});

  // Active Duolingo Session state
  const [activeStage, setActiveStage] = useState<LessonStage | null>(null);
  const [queue, setQueue] = useState<Exercise[]>([]);
  const [hearts, setHearts] = useState(5);
  const [streak, setStreak] = useState(0);
  const [initialCount, setInitialCount] = useState(1);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);
  const [xpEarned, setXpEarned] = useState(0);
  const [srsSyncedCount, setSrsSyncedCount] = useState(0);
  const [srsMissedCount, setSrsMissedCount] = useState(0);

  // Current exercise interaction state
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [typedText, setTypedText] = useState('');
  const [wbPicked, setWbPicked] = useState<Array<{ key: string; text: string }>>([]);
  const [miniSelDe, setMiniSelDe] = useState<string | null>(null);
  const [miniMatched, setMiniMatched] = useState<Record<string, boolean>>({});
  const [miniWrong, setMiniWrong] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; answer: string; note?: string } | null>(null);

  const allBooks = useMemo(() => (books && books.length ? books : book ? [book] : []), [books, book]);

  // Load persisted progress & book order
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) setProgress(JSON.parse(raw) as ProgressMap);
    } catch {
      // ignore
    }
    try {
      const rawOrder = localStorage.getItem(BOOK_ORDER_KEY);
      if (rawOrder) {
        setBookOrder(JSON.parse(rawOrder) as BookOrderEntry[]);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (
      initialTab === 'anki-review' ||
      initialTab === 'all-books' ||
      initialTab === 'arcade' ||
      initialTab === 'lesson-path'
    ) {
      setTopView(initialTab);
      setActiveStage(null);
      onClearInitialTab?.();
    }
  }, [initialTab, onClearInitialTab]);

  // Lookup map so every word (even from merged multi-book or Anki review workouts) updates the right book & lesson
  const wordLocationMap = useMemo(() => {
    const map = new Map<string, { bookId: string; lessonId: string; bookName: string; lessonTitle: string }>();
    for (const b of allBooks) {
      for (const l of b.lessons || []) {
        for (const w of l.words || []) {
          map.set(w.id, {
            bookId: b.id,
            lessonId: l.id,
            bookName: b.name,
            lessonTitle: l.title,
          });
        }
      }
    }
    return map;
  }, [allBooks]);

  const srsStats = useMemo(() => computeSrsDashboardStats(allBooks), [allBooks]);

  const ankiQueue = useMemo<TrackedWordItem[]>(() => {
    const now = Date.now();
    const allItems: TrackedWordItem[] = [];
    for (const b of allBooks) {
      for (const l of b.lessons || []) {
        for (const w of l.words || []) {
          if (ankiSkippedIds[w.id]) continue;
          const srs = w.srs;
          const totalRev = (srs?.correctCount || 0) + (srs?.wrongCount || 0);
          const hasHist = totalRev > 0 || Boolean(srs?.lastReview) || Boolean(srs?.practiceCount);
          const isBad = w.status === 'bad' || srs?.lastRating === 'bad';
          const isDue = Boolean(hasHist && (!srs?.nextReview || srs.nextReview <= now));
          const isDuo = srs?.lastSource === 'duolingo' || (srs?.practiceCount || 0) > 0;

          if (ankiFilter === 'urgent' && !isBad && !isDue) continue;
          if (ankiFilter === 'lapsed' && !isBad) continue;
          if (ankiFilter === 'duolingo' && !isDuo) continue;
          if (ankiFilter === 'lesson' && (b.id !== book?.id || l.id !== lesson?.id)) continue;

          const memState: TrackedWordItem['memoryState'] = !hasHist
            ? 'new'
            : isBad
            ? 'lapsed'
            : isDue
            ? 'due'
            : (srs?.intervalDays || 0) >= 7 || (srs?.box || 1) >= 4 || w.status === 'mastered'
            ? 'mature'
            : 'learning';

          const overdueHours = srs?.nextReview ? Math.max(0, (now - srs.nextReview) / (60 * 60 * 1000)) : 0;
          allItems.push({
            word: w,
            bookId: b.id,
            bookName: b.name,
            lessonId: l.id,
            lessonTitle: l.title,
            memoryState: memState,
            overdueHours,
            nextReviewLabel: formatDueLabelFa(srs?.nextReview, now),
          });
        }
      }
    }
    allItems.sort((a, b) => {
      const aDef = ankiDeferredIds[a.word.id] || 0;
      const bDef = ankiDeferredIds[b.word.id] || 0;
      if (aDef !== bDef) return aDef - bDef;
      const rank = (s: TrackedWordItem['memoryState']) =>
        s === 'lapsed' ? 0 : s === 'due' ? 1 : s === 'learning' ? 2 : s === 'new' ? 3 : 4;
      const d = rank(a.memoryState) - rank(b.memoryState);
      if (d !== 0) return d;
      return b.overdueHours - a.overdueHours;
    });
    return allItems;
  }, [allBooks, ankiFilter, book?.id, lesson?.id, ankiSkippedIds, ankiDeferredIds]);

  const currentAnkiItem = ankiQueue[0] || null;
  const ankiDueTotal = srsStats.lapsedCount + srsStats.dueCount;

  // Reconcile book order when book list changes
  const orderedBooks = useMemo(() => {
    const existing = new Map(bookOrder.map((e, i) => [e.bookId, { ...e, idx: i }]));
    const merged: Array<{ book: BookData; enabled: boolean; idx: number }> = allBooks.map((b, i) => {
      const found = existing.get(b.id);
      return {
        book: b,
        enabled: found ? found.enabled : true,
        idx: found ? found.idx : 1000 + i,
      };
    });
    merged.sort((a, b) => a.idx - b.idx);
    return merged;
  }, [allBooks, bookOrder]);

  const saveOrder = (entries: BookOrderEntry[]) => {
    setBookOrder(entries);
    try {
      localStorage.setItem(BOOK_ORDER_KEY, JSON.stringify(entries));
    } catch {
      // ignore
    }
    onSaveBookOrder?.(entries);
  };

  const moveBookOrder = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= orderedBooks.length) return;
    const next = orderedBooks.map((item) => ({ bookId: item.book.id, enabled: item.enabled }));
    [next[index], next[target]] = [next[target], next[index]];
    saveOrder(next);
  };

  const toggleBookEnabled = (bookId: string) => {
    const next = orderedBooks.map((item) =>
      item.book.id === bookId ? { bookId: item.book.id, enabled: !item.enabled } : { bookId: item.book.id, enabled: item.enabled }
    );
    saveOrder(next);
  };

  const saveStageProgress = (stageId: string, accuracy: number) => {
    const stars = accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1;
    const completedAt = Date.now();
    setProgress((prev) => {
      const old = prev[stageId];
      const mergedEntry = {
        stars: Math.max(old?.stars || 0, stars),
        bestAccuracy: Math.max(old?.bestAccuracy || 0, accuracy),
        completedAt,
      };
      const next: ProgressMap = {
        ...prev,
        [stageId]: mergedEntry,
      };
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      const parts = stageId.split(':');
      onSaveStageProgress?.(stageId, {
        bookId: parts[0] || book?.id,
        lessonId: parts[1] || lesson?.id,
        ...mergedEntry,
      });
      return next;
    });
  };

  const lessonStages = useMemo(() => {
    if (!book || !lesson) return [];
    return buildLessonStages(book.id, book.name, lesson);
  }, [book, lesson]);

  const globalStages = useMemo(() => {
    const out: LessonStage[] = [];
    for (const item of orderedBooks) {
      if (!item.enabled) continue;
      for (const l of item.book.lessons || []) {
        out.push(...buildLessonStages(item.book.id, item.book.name, l));
      }
    }
    return out;
  }, [orderedBooks]);

  const currentExercise = queue[0] || null;
  const miniRightOptions = useMemo(() => {
    if (!currentExercise || currentExercise.kind !== 'match-mini') return [];
    return shuffleArr(currentExercise.pairs);
  }, [currentExercise?.id]);

  const startStage = (stage: LessonStage) => {
    const sourceBook = allBooks.find((b) => b.id === stage.bookId);
    const distractors = sourceBook
      ? sourceBook.lessons.flatMap((l) => l.words || [])
      : stage.words;
    const ex = buildExercises(stage, distractors);
    if (!ex.length) return;
    setActiveStage(stage);
    setQueue(ex);
    setInitialCount(ex.length);
    setHearts(5);
    setStreak(0);
    setCorrectCount(0);
    setWrongCount(0);
    setSessionDone(false);
    setXpEarned(0);
    setSrsSyncedCount(0);
    setSrsMissedCount(0);
    resetTurnState();
    const first = ex[0];
    if (first.kind === 'listen') {
      speakGerman(first.audioText, first.audio, 0.85);
    } else if (first.kind === 'typing' && first.isDictation) {
      speakGerman(first.displayExpected, first.audio, 0.85);
    }
  };

  const startAnkiWorkout = () => {
    const pick = ankiQueue.slice(0, 8).map((item) => item.word);
    if (!pick.length) return;
    const stage: LessonStage = {
      id: `anki-workout:${Date.now()}`,
      bookId: book?.id || ankiQueue[0].bookId,
      bookName: 'مرور هوشمند انکی',
      lessonId: lesson?.id || ankiQueue[0].lessonId,
      lessonTitle: 'تمرین لغات سررسید و فراموش‌شده',
      title: 'تمرین هوشمند انکی',
      subtitle: `${pick.length} لغت اولویت‌دار`,
      kind: 'boss',
      words: pick,
      sentencePool: pick
        .filter((w) => w.ex && w.exMean)
        .map((w) => ({ id: `${w.id}-ex`, de: w.ex!, fa: w.exMean!, audio: w.exAudio })),
      isBoss: false,
    };
    startStage(stage);
  };

  const handleAnkiRate = (rating: SrsRating) => {
    if (!currentAnkiItem || !onRateWord) return;
    onRateWord(currentAnkiItem.word.id, currentAnkiItem.lessonId, rating, currentAnkiItem.bookId, {
      source: 'review',
    });
    setAnkiSessionReviewed((c) => c + 1);
    if (rating === 'bad') {
      setAnkiSessionMissed((c) => c + 1);
      setAnkiDeferredIds((prev) => ({ ...prev, [currentAnkiItem.word.id]: Date.now() }));
    } else {
      setAnkiSkippedIds((prev) => ({ ...prev, [currentAnkiItem.word.id]: true }));
    }
    setAnkiFlipped(false);
  };

  useEffect(() => {
    if (topView !== 'anki-review' || activeStage || !currentAnkiItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setAnkiFlipped((f) => !f);
      } else if (e.key.toLowerCase() === 's') {
        const w = currentAnkiItem.word;
        speakGerman(w.speak || formatWordWithArt(w), w.audioUrl, 0.9);
      } else if (ankiFlipped) {
        if (e.key === '1') handleAnkiRate('bad');
        else if (e.key === '2') handleAnkiRate('medium');
        else if (e.key === '3') handleAnkiRate('good');
        else if (e.key === '4') handleAnkiRate('easy');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const resetTurnState = () => {
    setSelectedOpt(null);
    setTypedText('');
    setWbPicked([]);
    setMiniSelDe(null);
    setMiniMatched({});
    setMiniWrong(null);
    setFeedback(null);
  };

  const finishTurn = (
    ok: boolean,
    answer: string,
    audioToPlay?: string,
    audioUrl?: string,
    note?: string,
    trackedWord?: WordItem
  ) => {
    setFeedback({ ok, answer, note });
    if (audioToPlay) {
      speakGerman(audioToPlay, audioUrl, 0.92);
    }
    if (ok) {
      setCorrectCount((c) => c + 1);
      setStreak((s) => s + 1);
    } else {
      setWrongCount((c) => c + 1);
      setStreak(0);
      setHearts((h) => Math.max(0, h - 1));
    }

    // Automatically track every practiced word in the Anki SM-2 spaced repetition engine
    const isRetry = Boolean(currentExercise?.id.includes('-retry-'));
    if (trackedWord && onRateWord && activeStage) {
      const loc = wordLocationMap.get(trackedWord.id);
      const targetBookId = loc?.bookId || activeStage.bookId;
      const targetLessonId = loc?.lessonId || activeStage.lessonId;
      if (!ok) {
        onRateWord(trackedWord.id, targetLessonId, 'bad', targetBookId, {
          source: 'duolingo',
          silentXp: true,
        });
        setSrsSyncedCount((c) => c + 1);
        setSrsMissedCount((c) => c + 1);
      } else if (!isRetry) {
        onRateWord(trackedWord.id, targetLessonId, 'good', targetBookId, {
          source: 'duolingo',
          silentXp: true,
          antiSpam: true,
        });
        setSrsSyncedCount((c) => c + 1);
      }
    }
  };

  const checkCurrentExercise = () => {
    if (!currentExercise || feedback) return;

    if (currentExercise.kind === 'de-fa-mc') {
      if (!selectedOpt) return;
      const ok = selectedOpt === currentExercise.correct;
      finishTurn(
        ok,
        currentExercise.correct,
        currentExercise.promptDe,
        currentExercise.audio,
        undefined,
        currentExercise.wordRef
      );
      return;
    }

    if (currentExercise.kind === 'fa-de-mc') {
      if (!selectedOpt) return;
      const ok = selectedOpt === currentExercise.correct;
      finishTurn(
        ok,
        currentExercise.correct,
        currentExercise.correct,
        currentExercise.audio,
        undefined,
        currentExercise.wordRef
      );
      return;
    }

    if (currentExercise.kind === 'article') {
      if (!selectedOpt) return;
      const ok = selectedOpt === currentExercise.correct;
      finishTurn(
        ok,
        `${currentExercise.correct} ${currentExercise.wordDe}`,
        `${currentExercise.correct} ${currentExercise.wordDe}`,
        currentExercise.audio,
        undefined,
        currentExercise.wordRef
      );
      return;
    }

    if (currentExercise.kind === 'listen') {
      if (!selectedOpt) return;
      const ok = selectedOpt === currentExercise.correct;
      finishTurn(
        ok,
        `${currentExercise.revealDe} — ${currentExercise.correct}`,
        currentExercise.audioText,
        currentExercise.audio,
        undefined,
        currentExercise.wordRef
      );
      return;
    }

    if (currentExercise.kind === 'typing') {
      if (!typedText.trim()) return;
      const normIn = normalizeGerman(typedText);
      const normPlain = normalizeGerman(currentExercise.expected);
      const normWithArt = normalizeGerman(currentExercise.displayExpected);
      const ok = normIn === normPlain || normIn === normWithArt;
      finishTurn(
        ok,
        currentExercise.displayExpected,
        currentExercise.displayExpected,
        currentExercise.audio,
        undefined,
        currentExercise.wordRef
      );
      return;
    }

    if (currentExercise.kind === 'word-bank') {
      if (!wbPicked.length) return;
      const built = normalizeGerman(wbPicked.map((p) => p.text).join(' '));
      const target = normalizeGerman(currentExercise.targetSentence);
      const ok = built === target;
      finishTurn(ok, currentExercise.targetSentence, currentExercise.targetSentence, currentExercise.audio);
      return;
    }

    if (currentExercise.kind === 'match-mini') {
      const done = Object.keys(miniMatched).length === currentExercise.pairs.length;
      if (!done) return;
      finishTurn(true, 'همه جفت‌ها درست وصل شدند!');
    }
  };

  const advanceNext = () => {
    if (!feedback || !activeStage) return;
    const [head, ...rest] = queue;
    const nextQueue = feedback.ok ? rest : [...rest, { ...head, id: `${head.id}-retry-${Date.now()}` }];
    resetTurnState();

    if (nextQueue.length === 0) {
      const totalAttempts = Math.max(1, correctCount + wrongCount);
      const accuracy = Math.round((correctCount / totalAttempts) * 100);
      const gained = activeStage.isBoss ? 40 : 20;
      setXpEarned(gained);
      setSessionDone(true);
      setQueue([]);
      if (!activeStage.id.startsWith('anki-workout:')) {
        saveStageProgress(activeStage.id, accuracy);
      }
      onAwardXp?.(gained, true);
      return;
    }

    setQueue(nextQueue);
    const nextEx = nextQueue[0];
    if (nextEx.kind === 'listen') {
      speakGerman(nextEx.audioText, nextEx.audio, 0.85);
    } else if (nextEx.kind === 'typing' && nextEx.isDictation) {
      speakGerman(nextEx.displayExpected, nextEx.audio, 0.85);
    }
  };

  const handleMiniMatchRight = (id: string) => {
    if (!miniSelDe || miniMatched[id] || !currentExercise || currentExercise.kind !== 'match-mini') return;
    if (miniSelDe === id) {
      const pair = currentExercise.pairs.find((p) => p.id === id);
      if (pair) speakGerman(pair.de, pair.audio);
      const next = { ...miniMatched, [id]: true };
      setMiniMatched(next);
      setMiniSelDe(null);
      if (Object.keys(next).length === currentExercise.pairs.length) {
        finishTurn(true, 'همه جفت‌ها با موفقیت وصل شدند!');
      }
    } else {
      setMiniWrong(id);
      setTimeout(() => setMiniWrong(null), 450);
    }
  };

  // === Classic Arcade State ===
  const pool = useMemo<WordItem[]>(() => {
    if (scope === 'book' && book) {
      return book.lessons.flatMap((l) => l.words || []);
    }
    return lesson?.words || [];
  }, [scope, book, lesson]);

  const nouns = useMemo(
    () => pool.filter((w) => ['der', 'die', 'das'].includes((w.art || '').toLowerCase())),
    [pool]
  );

  const [artQueue, setArtQueue] = useState<WordItem[]>([]);
  const [artIdx, setArtIdx] = useState(0);
  const [artStreak, setArtStreak] = useState(0);
  const [artScore, setArtScore] = useState(0);
  const [artPick, setArtPick] = useState<string | null>(null);
  const activeArtList = artQueue.length ? artQueue : nouns;
  const currentArt = activeArtList[artIdx % Math.max(1, activeArtList.length)] || null;

  const pickArticleClassic = (choice: 'der' | 'die' | 'das') => {
    if (!currentArt || artPick) return;
    setArtPick(choice);
    const right = currentArt.art.toLowerCase();
    const ok = choice === right;
    if (ok) {
      setArtScore((s) => s + 1);
      setArtStreak((s) => s + 1);
      speakGerman(`${right} ${currentArt.de}`, currentArt.audioUrl);
    } else {
      setArtStreak(0);
    }
    setTimeout(() => {
      setArtPick(null);
      setArtIdx((i) => i + 1);
    }, 850);
  };

  const [matchSeed, setMatchSeed] = useState(0);
  const matchWords = useMemo(() => shuffleArr(pool).slice(0, 6), [pool, matchSeed]);
  const rightOptions = useMemo(() => shuffleArr(matchWords), [matchWords]);
  const [selDe, setSelDe] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Record<string, boolean>>({});
  const [wrongFlash, setWrongFlash] = useState<string | null>(null);

  const handleMatchRightClassic = (id: string) => {
    if (!selDe || matchedIds[id]) return;
    if (selDe === id) {
      const w = matchWords.find((x) => x.id === id);
      if (w) speakGerman(formatWordWithArt(w), w.audioUrl);
      setMatchedIds((p) => ({ ...p, [id]: true }));
      setSelDe(null);
    } else {
      setWrongFlash(id);
      setTimeout(() => setWrongFlash(null), 500);
    }
  };

  const [listenSeed, setListenSeed] = useState(0);
  const listenWord = useMemo(() => {
    if (!pool.length) return null;
    return pool[(listenSeed * 7 + 3) % pool.length];
  }, [pool, listenSeed]);
  const listenOptions = useMemo(() => {
    if (!listenWord) return [];
    const others = shuffleArr(pool.filter((w) => w.id !== listenWord.id)).slice(0, 3);
    return shuffleArr([listenWord, ...others]);
  }, [listenWord, pool]);
  const [listenPick, setListenPick] = useState<string | null>(null);
  const [listenScore, setListenScore] = useState(0);

  const sentencePoolClassic = useMemo(
    () => pool.filter((w) => w.ex && w.ex.trim().split(/\s+/).length >= 3 && w.ex.trim().split(/\s+/).length <= 10),
    [pool]
  );
  const [scramIdx, setScramIdx] = useState(0);
  const currentScram = sentencePoolClassic[scramIdx % Math.max(1, sentencePoolClassic.length)] || null;
  const targetTokens = useMemo(
    () => (currentScram?.ex ? currentScram.ex.trim().split(/\s+/) : []),
    [currentScram?.id]
  );
  const shuffledTokens = useMemo(
    () => shuffleArr(targetTokens.map((t, i) => ({ key: `${i}-${t}`, text: t }))),
    [currentScram?.id, targetTokens]
  );
  const [pickedTokens, setPickedTokens] = useState<Array<{ key: string; text: string }>>([]);
  const scramDone = pickedTokens.length === targetTokens.length && targetTokens.length > 0;
  const scramCorrect = scramDone && pickedTokens.map((p) => p.text).join(' ') === targetTokens.join(' ');

  if (!lesson && allBooks.length === 0) return null;

  // === ACTIVE DUOLINGO SESSION RUNNER ===
  if (activeStage) {
    const doneSteps = Math.max(0, initialCount - queue.length);
    const pct = sessionDone ? 100 : Math.min(98, Math.round((doneSteps / Math.max(1, initialCount)) * 100));

    if (sessionDone) {
      const totalAttempts = Math.max(1, correctCount + wrongCount);
      const accuracy = Math.round((correctCount / totalAttempts) * 100);
      const stars = accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1;

      return (
        <div className="max-w-xl mx-auto py-8 px-2">
          <div className="rounded-3xl border border-emerald-500/30 bg-white dark:bg-[#131a30] p-8 text-center space-y-6 shadow-xl">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-white mx-auto flex items-center justify-center shadow-lg">
              {activeStage.isBoss ? <Crown className="w-10 h-10" /> : <Trophy className="w-10 h-10" />}
            </div>

            <div>
              <p className="text-[12.5px] font-bold text-emerald-500">مرحله با موفقیت تمام شد!</p>
              <h2 className="text-[24px] font-extrabold text-slate-900 dark:text-white mt-1">{activeStage.title}</h2>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">{activeStage.lessonTitle}</p>
            </div>

            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`w-10 h-10 transition-transform ${
                    n <= stars ? 'text-amber-400 scale-110' : 'text-slate-300 dark:text-slate-700'
                  }`}
                  fill={n <= stars ? 'currentColor' : 'none'}
                />
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-2.5 sm:p-3">
                <p className="text-[11px] sm:text-[11.5px] text-slate-500">دقت</p>
                <p className="text-[18px] sm:text-[20px] font-extrabold text-emerald-600 dark:text-emerald-400">{accuracy}٪</p>
              </div>
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-2.5 sm:p-3">
                <p className="text-[11px] sm:text-[11.5px] text-slate-500">امتیاز</p>
                <p className="text-[18px] sm:text-[20px] font-extrabold text-amber-600 dark:text-amber-400">+{xpEarned}</p>
              </div>
              <div className="rounded-2xl bg-sky-500/10 border border-sky-500/25 p-2.5 sm:p-3">
                <p className="text-[11px] sm:text-[11.5px] text-slate-500">درست</p>
                <p className="text-[18px] sm:text-[20px] font-extrabold text-sky-600 dark:text-sky-400">{correctCount}</p>
              </div>
            </div>

            {srsSyncedCount > 0 && (
              <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/8 p-3.5 text-[12.5px] text-indigo-700 dark:text-indigo-200 flex items-center justify-center gap-2 flex-wrap">
                <Brain className="w-4 h-4 shrink-0" />
                <span>
                  {srsSyncedCount} لغت در برنامه مرور هوشمند انکی ثبت شد
                  {srsMissedCount > 0
                    ? ` · ${srsMissedCount} لغت برای یادآوری سریع علامت خورد`
                    : ' · همه در حافظه بلندمدت زمان‌بندی شدند'}
                </span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveStage(null)}
                className="flex-1 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[14.5px] cursor-pointer"
              >
                بازگشت به نقشه مراحل
              </button>
              {srsMissedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveStage(null);
                    setAnkiFilter('lapsed');
                    setAnkiSkippedIds({});
                    setTopView('anki-review');
                  }}
                  className="py-3.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[13.5px] cursor-pointer"
                >
                  مرور انکی اشتباهات
                </button>
              )}
              <button
                type="button"
                onClick={() => startStage(activeStage)}
                className="py-3.5 px-5 rounded-2xl border border-slate-200 dark:border-slate-700 font-bold text-[14px] text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                تکرار مرحله
              </button>
            </div>
          </div>
        </div>
      );
    }

    const canCheck = (() => {
      if (!currentExercise) return false;
      if (currentExercise.kind === 'typing') return typedText.trim().length > 0;
      if (currentExercise.kind === 'word-bank') return wbPicked.length > 0;
      if (currentExercise.kind === 'match-mini')
        return Object.keys(miniMatched).length === currentExercise.pairs.length;
      return Boolean(selectedOpt);
    })();

    return (
      <div className="max-w-2xl mx-auto space-y-6 pb-28">
        {/* Duolingo Top Bar */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveStage(null)}
            className="w-10 h-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] flex items-center justify-center text-slate-500 hover:text-rose-500 cursor-pointer"
            title="خروج از تمرین"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex-1 h-4 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-emerald-600 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="flex items-center gap-2">
            {streak >= 2 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-500 font-extrabold text-[13px]">
                <Flame className="w-4 h-4" fill="currentColor" />
                {streak}
              </span>
            )}
            <button
              type="button"
              onClick={() => setHearts(5)}
              title={hearts === 0 ? 'پر کردن دوباره قلب‌ها' : 'تعداد قلب‌ها'}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-500/12 text-rose-500 font-extrabold text-[13px] cursor-pointer"
            >
              <Heart className="w-4 h-4" fill="currentColor" />
              {hearts}
            </button>
          </div>
        </div>

        {/* Low hearts gentle banner */}
        {hearts === 0 && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 flex items-center justify-between gap-3">
            <p className="text-[13px] text-amber-700 dark:text-amber-300 font-semibold">
              قلب‌هایت تمام شد، ولی می‌توانی با یک کلیک آن‌ها را پر کنی و یادگیری را ادامه بدهی!
            </p>
            <button
              type="button"
              onClick={() => setHearts(5)}
              className="px-3 py-1.5 rounded-xl bg-amber-500 text-white text-[12px] font-bold shrink-0 cursor-pointer"
            >
              پر کردن قلب‌ها
            </button>
          </div>
        )}

        {/* Active Exercise Card */}
        {currentExercise && (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-6 sm:p-8 space-y-6 shadow-sm">
            {/* 1. German -> Persian MC */}
            {currentExercise.kind === 'de-fa-mc' && (
              <div className="space-y-6 text-center">
                <p className="text-[13px] font-bold text-indigo-500">معنی فارسی این واژه چیست؟</p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => speakGerman(currentExercise.promptDe, currentExercise.audio, 0.9)}
                    className="w-12 h-12 rounded-2xl bg-indigo-500/12 text-indigo-500 flex items-center justify-center cursor-pointer"
                  >
                    <Volume2 className="w-6 h-6" />
                  </button>
                  <p dir="ltr" className="font-de text-[32px] sm:text-[40px] font-extrabold text-slate-900 dark:text-white">
                    {currentExercise.promptDe}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentExercise.options.map((opt) => {
                    const active = selectedOpt === opt;
                    const cls = feedback
                      ? opt === currentExercise.correct
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : active
                        ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-800 opacity-50'
                      : active
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] hover:border-indigo-400';
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => setSelectedOpt(opt)}
                        className={`p-4 rounded-2xl border-2 text-[15px] font-bold transition-all cursor-pointer ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 2. Persian -> German MC */}
            {currentExercise.kind === 'fa-de-mc' && (
              <div className="space-y-6 text-center">
                <p className="text-[13px] font-bold text-indigo-500">معادل آلمانی این واژه کدام است؟</p>
                <p className="text-[26px] sm:text-[32px] font-extrabold text-slate-900 dark:text-white">
                  {currentExercise.promptFa}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentExercise.options.map((opt) => {
                    const active = selectedOpt === opt;
                    const cls = feedback
                      ? opt === currentExercise.correct
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : active
                        ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-800 opacity-50'
                      : active
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] hover:border-indigo-400';
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(feedback)}
                        dir="ltr"
                        onClick={() => {
                          setSelectedOpt(opt);
                          speakGerman(opt, undefined, 0.9);
                        }}
                        className={`p-4 rounded-2xl border-2 font-de text-[16px] font-extrabold transition-all cursor-pointer ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. Article Sprint */}
            {currentExercise.kind === 'article' && (
              <div className="space-y-6 text-center">
                <p className="text-[13px] font-bold text-sky-500">آرتیکل صحیح این اسم چیست؟</p>
                <div className="space-y-1.5">
                  <p dir="ltr" className="font-de text-[36px] sm:text-[44px] font-extrabold text-slate-900 dark:text-white">
                    {feedback ? `${currentExercise.correct} ` : '___ '}
                    {currentExercise.wordDe}
                  </p>
                  <p className="text-[15px] text-slate-500">{currentExercise.fa}</p>
                </div>
                <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                  {(['der', 'die', 'das'] as const).map((art) => {
                    const active = selectedOpt === art;
                    const base =
                      art === 'der'
                        ? 'text-sky-600 dark:text-sky-300 border-sky-500/35 bg-sky-500/10'
                        : art === 'die'
                        ? 'text-rose-600 dark:text-rose-300 border-rose-500/35 bg-rose-500/10'
                        : 'text-emerald-600 dark:text-emerald-300 border-emerald-500/35 bg-emerald-500/10';
                    const cls = feedback
                      ? art === currentExercise.correct
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : active
                        ? 'border-rose-500 bg-rose-600 text-white'
                        : 'opacity-40 border-slate-300 dark:border-slate-700'
                      : active
                      ? 'border-indigo-500 bg-indigo-600 text-white scale-105'
                      : base;
                    return (
                      <button
                        key={art}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => setSelectedOpt(art)}
                        className={`py-4 rounded-2xl border-2 font-de text-[22px] font-extrabold transition-all cursor-pointer ${cls}`}
                      >
                        {art}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. Listening */}
            {currentExercise.kind === 'listen' && (
              <div className="space-y-6 text-center">
                <p className="text-[13px] font-bold text-violet-500">به تلفظ گوش بده و معنی درست را انتخاب کن</p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => speakGerman(currentExercise.audioText, currentExercise.audio, 0.9)}
                    className="px-6 py-4 rounded-3xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center gap-2 font-bold shadow-lg cursor-pointer"
                  >
                    <Volume2 className="w-6 h-6" />
                    پخش عادی
                  </button>
                  <button
                    type="button"
                    onClick={() => speakGerman(currentExercise.audioText, currentExercise.audio, 0.6)}
                    className="px-4 py-4 rounded-3xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[13px] font-bold cursor-pointer"
                  >
                    آهسته
                  </button>
                </div>
                {feedback && (
                  <p dir="ltr" className="font-de text-[22px] font-extrabold text-indigo-500">
                    {currentExercise.revealDe}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentExercise.options.map((opt) => {
                    const active = selectedOpt === opt;
                    const cls = feedback
                      ? opt === currentExercise.correct
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : active
                        ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-800 opacity-50'
                      : active
                      ? 'border-indigo-500 bg-indigo-500/15 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]';
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => setSelectedOpt(opt)}
                        className={`p-4 rounded-2xl border-2 text-[15px] font-bold cursor-pointer transition-all ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. Typing + German chars */}
            {currentExercise.kind === 'typing' && (
              <div className="space-y-5 text-center">
                <p className="text-[13px] font-bold text-amber-500 flex items-center justify-center gap-1.5">
                  <Keyboard className="w-4 h-4" />
                  {currentExercise.isDictation ? 'دیکته شنیداری به آلمانی' : 'معادل آلمانی را تایپ کنید'}
                </p>
                <p className="text-[22px] sm:text-[26px] font-extrabold text-slate-900 dark:text-white">
                  {currentExercise.promptFa}
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakGerman(currentExercise.displayExpected, currentExercise.audio, 0.8)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-500/12 text-indigo-500 text-[12.5px] font-bold cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    شنیدن تلفظ
                  </button>
                  {currentExercise.artHint && !currentExercise.isDictation && (
                    <span className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-[12px] font-de font-bold">
                      راهنما: {currentExercise.artHint} ...
                    </span>
                  )}
                </div>

                <input
                  dir="ltr"
                  type="text"
                  disabled={Boolean(feedback)}
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !feedback && typedText.trim()) {
                      checkCurrentExercise();
                    }
                  }}
                  placeholder="واژه آلمانی را بنویسید..."
                  className="w-full max-w-md mx-auto block px-4 py-3.5 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] font-de text-[20px] font-bold text-center text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />

                <div dir="ltr" className="flex items-center justify-center flex-wrap gap-1.5">
                  {GERMAN_CHARS.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => setTypedText((p) => p + ch)}
                      className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1a223d] font-de font-bold text-[15px] hover:border-indigo-400 cursor-pointer"
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 6. Word Bank Sentence Builder */}
            {currentExercise.kind === 'word-bank' && (
              <div className="space-y-5">
                <div className="space-y-1 text-center">
                  <p className="text-[13px] font-bold text-emerald-500">این جمله را به آلمانی بسازید</p>
                  <p className="text-[19px] sm:text-[22px] font-extrabold text-slate-900 dark:text-white">
                    {currentExercise.promptFa}
                  </p>
                </div>

                <div
                  dir="ltr"
                  className="min-h-[72px] rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] p-3 flex flex-wrap gap-2 items-center"
                >
                  {wbPicked.length === 0 && (
                    <span className="text-[13px] text-slate-400">روی کلمات پایین کلیک کنید...</span>
                  )}
                  {wbPicked.map((tk) => (
                    <button
                      key={tk.key}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => setWbPicked((p) => p.filter((x) => x.key !== tk.key))}
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-de text-[15px] font-bold cursor-pointer"
                    >
                      {tk.text}
                    </button>
                  ))}
                </div>

                <div dir="ltr" className="flex flex-wrap gap-2 justify-center">
                  {currentExercise.tokens
                    .filter((tk) => !wbPicked.some((p) => p.key === tk.key))
                    .map((tk) => (
                      <button
                        key={tk.key}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => setWbPicked((p) => [...p, tk])}
                        className="px-3.5 py-2 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1a223d] text-slate-900 dark:text-white font-de text-[15px] font-bold hover:border-indigo-400 cursor-pointer"
                      >
                        {tk.text}
                      </button>
                    ))}
                </div>
              </div>
            )}

            {/* 7. Mini Match Pairs */}
            {currentExercise.kind === 'match-mini' && (
              <div className="space-y-5">
                <p className="text-[14px] font-bold text-center text-emerald-500">جفت‌های آلمانی و فارسی را به هم وصل کنید</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2.5">
                    {currentExercise.pairs.map((p) => {
                      const done = miniMatched[p.id];
                      const active = miniSelDe === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={done}
                          dir="ltr"
                          onClick={() => {
                            setMiniSelDe(p.id);
                            speakGerman(p.de, p.audio, 0.9);
                          }}
                          className={`w-full py-3.5 px-3 rounded-2xl border-2 font-de text-[14.5px] font-bold cursor-pointer transition-all ${
                            done
                              ? 'opacity-35 bg-emerald-500/15 border-emerald-500/30 line-through'
                              : active
                              ? 'border-indigo-500 bg-indigo-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]'
                          }`}
                        >
                          {p.de}
                        </button>
                      );
                    })}
                  </div>
                  <div className="space-y-2.5">
                    {miniRightOptions.map((p) => {
                      const done = miniMatched[p.id];
                      const wrong = miniWrong === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={done}
                          onClick={() => handleMiniMatchRight(p.id)}
                          className={`w-full py-3.5 px-3 rounded-2xl border-2 text-[14px] font-bold cursor-pointer transition-all ${
                            done
                              ? 'opacity-35 bg-emerald-500/15 border-emerald-500/30 line-through'
                              : wrong
                              ? 'border-rose-500 bg-rose-500/20 text-rose-600'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]'
                          }`}
                        >
                          {p.fa}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Duolingo Bottom Action / Feedback Bar */}
        <div
          className={`fixed bottom-0 inset-x-0 z-50 border-t px-3 sm:px-4 pt-3 sm:pt-4 pb-[calc(0.85rem+env(safe-area-inset-bottom))] sm:pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-md transition-colors ${
            feedback
              ? feedback.ok
                ? 'bg-emerald-50/95 dark:bg-emerald-950/95 border-emerald-500/40'
                : 'bg-rose-50/95 dark:bg-rose-950/95 border-rose-500/40'
              : 'bg-white/95 dark:bg-[#0d1224]/95 border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="max-w-2xl mx-auto flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-4">
            {feedback ? (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      feedback.ok ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {feedback.ok ? <Check className="w-5 h-5" /> : <X className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-[15px] font-extrabold ${
                        feedback.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {feedback.ok ? 'آفرین! کاملاً درست است' : 'دقت کن! در انتهای جلسه دوباره پرسیده می‌شود'}
                    </p>
                    <p className="text-[13px] font-semibold text-slate-700 dark:text-slate-200 truncate" dir="auto">
                      {feedback.answer}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={advanceNext}
                  className={`px-6 py-3 rounded-2xl text-white font-extrabold text-[14.5px] shrink-0 cursor-pointer ${
                    feedback.ok ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  ادامه
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const [head, ...rest] = queue;
                    if (!head) return;
                    resetTurnState();
                    setQueue([...rest, head]);
                  }}
                  className="px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-500 text-[13.5px] font-bold cursor-pointer"
                >
                  بعداً بپرس
                </button>
                <button
                  type="button"
                  disabled={!canCheck}
                  onClick={checkCurrentExercise}
                  className="px-8 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-extrabold text-[14.5px] cursor-pointer"
                >
                  بررسی پاسخ
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Helper to render a Duolingo-style stage path
  const renderStagePath = (stages: LessonStage[], groupByBook: boolean) => {
    if (!stages.length) {
      return (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] p-10 text-center space-y-2">
          <p className="text-[15px] font-bold text-slate-700 dark:text-slate-200">
            هنوز لغت یا جمله‌ای برای ساخت مسیر تمرین وجود ندارد.
          </p>
          <p className="text-[13px] text-slate-500">
            ابتدا چند لغت به درس اضافه کنید تا مراحل تمرینی به‌صورت خودکار ساخته شوند.
          </p>
        </div>
      );
    }

    // Group sequentially by lesson for clean visual banners
    const groups: Array<{ key: string; bookName: string; lessonTitle: string; stages: LessonStage[] }> = [];
    for (const s of stages) {
      const k = `${s.bookId}:${s.lessonId}`;
      const last = groups[groups.length - 1];
      if (!last || last.key !== k) {
        groups.push({ key: k, bookName: s.bookName, lessonTitle: s.lessonTitle, stages: [s] });
      } else {
        last.stages.push(s);
      }
    }

    let globalIdx = 0;

    return (
      <div className="space-y-8">
        {groups.map((grp) => (
          <div key={grp.key} className="space-y-6">
            <div className="rounded-3xl bg-gradient-to-l from-indigo-600 via-violet-600 to-sky-600 p-5 text-white shadow-lg flex items-center justify-between gap-4">
              <div>
                {groupByBook && (
                  <p className="text-[11.5px] font-bold text-white/80 flex items-center gap-1.5 mb-0.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    {grp.bookName}
                  </p>
                )}
                <h2 className="text-[18px] font-extrabold">{grp.lessonTitle}</h2>
                <p className="text-[12.5px] text-white/85 mt-0.5">
                  {grp.stages.filter((s) => progress[s.id]?.stars).length} از {grp.stages.length} مرحله تکمیل شده
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shrink-0">
                <Sparkles className="w-6 h-6" />
              </div>
            </div>

            <div className="relative flex flex-col items-center gap-6 py-2">
              {grp.stages.map((stage, idx) => {
                const stProg = progress[stage.id];
                const prevStage = globalIdx > 0 ? stages[globalIdx - 1] : null;
                const unlocked = true || !prevStage || Boolean(progress[prevStage.id]?.stars);
                const isNextRecommended =
                  !stProg?.stars && (!prevStage || Boolean(progress[prevStage.id]?.stars));
                globalIdx += 1;

                // Subtle winding offset like Duolingo path
                const offsetCls =
                  idx % 4 === 1 ? 'translate-x-10' : idx % 4 === 3 ? '-translate-x-10' : 'translate-x-0';

                const circleCls = stProg?.stars
                  ? 'bg-gradient-to-br from-amber-400 to-orange-500 border-amber-300 text-white shadow-amber-500/30'
                  : stage.isBoss
                  ? 'bg-gradient-to-br from-rose-500 to-purple-600 border-rose-300 text-white shadow-rose-500/30'
                  : isNextRecommended
                  ? 'bg-gradient-to-br from-emerald-400 to-emerald-600 border-emerald-300 text-white ring-4 ring-emerald-500/25 shadow-emerald-500/35'
                  : 'bg-white dark:bg-[#1a223d] border-slate-300 dark:border-slate-700 text-indigo-500';

                return (
                  <div key={stage.id} className={`flex flex-col items-center gap-2 transition-transform ${offsetCls}`}>
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => startStage(stage)}
                      className={`relative w-20 h-20 rounded-full border-4 flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition-all cursor-pointer ${circleCls}`}
                    >
                      {!unlocked ? (
                        <Lock className="w-7 h-7" />
                      ) : stage.isBoss ? (
                        <Crown className="w-8 h-8" />
                      ) : stage.kind === 'article' ? (
                        <Zap className="w-8 h-8" />
                      ) : stage.kind === 'sentences' ? (
                        <AlignLeft className="w-8 h-8" />
                      ) : stProg?.stars ? (
                        <CheckCircle2 className="w-8 h-8" />
                      ) : (
                        <Play className="w-8 h-8 mr-[-2px]" fill="currentColor" />
                      )}
                    </button>

                    {stProg?.stars && (
                      <div className="flex items-center gap-0.5 -mt-1">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`w-4 h-4 ${
                              n <= stProg.stars ? 'text-amber-400' : 'text-slate-300 dark:text-slate-700'
                            }`}
                            fill={n <= stProg.stars ? 'currentColor' : 'none'}
                          />
                        ))}
                      </div>
                    )}

                    <div className="text-center max-w-[180px]">
                      <p className="text-[13.5px] font-extrabold text-slate-900 dark:text-white">{stage.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{stage.subtitle}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header & Main Switcher */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="w-6 h-6 text-emerald-500" />
              مسیر تمرین و بازی‌ها
            </h1>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
              مراحل گام‌به‌گام برای تسلط کامل روی لغات، آرتیکل، شنیدن و جمله‌سازی همین درس یا همه کتاب‌ها
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            {
              id: 'lesson-path' as const,
              label: 'مسیر همین درس',
              sub: lesson ? `${lesson.words.length} لغت` : 'درس فعلی',
              icon: Sparkles,
              badge: null,
            },
            {
              id: 'anki-review' as const,
              label: 'مرور هوشمند انکی',
              sub: ankiDueTotal > 0 ? `${ankiDueTotal} لغت آماده مرور` : 'همه مرور شده‌اند',
              icon: Brain,
              badge: ankiDueTotal > 0 ? ankiDueTotal : null,
            },
            {
              id: 'all-books' as const,
              label: 'مسیر جامع کتاب‌ها',
              sub: `${orderedBooks.filter((b) => b.enabled).length} کتاب فعال`,
              icon: BookOpen,
              badge: null,
            },
            {
              id: 'arcade' as const,
              label: 'بازی‌های آزاد',
              sub: '۴ تمرین کلاسیک',
              icon: Puzzle,
              badge: null,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = topView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTopView(tab.id)}
                className={`relative rounded-2xl border p-3.5 text-right flex items-center gap-3 transition-all cursor-pointer ${
                  active
                    ? tab.id === 'anki-review'
                      ? 'border-indigo-500 bg-indigo-500/12 ring-2 ring-indigo-500/20'
                      : 'border-emerald-500 bg-emerald-500/12 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224]'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    active
                      ? tab.id === 'anki-review'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-[#1a223d] text-slate-500'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <p className="text-[13px] font-extrabold text-slate-900 dark:text-white truncate">
                      {tab.label}
                    </p>
                    {tab.badge !== null && (
                      <span className="font-mono-num text-[11px] font-extrabold px-1.5 py-0.5 rounded-md bg-rose-500 text-white shrink-0">
                        {tab.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{tab.sub}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* === TAB 1: CURRENT LESSON DUOLINGO PATH === */}
      {topView === 'lesson-path' && renderStagePath(lessonStages, false)}

      {/* === TAB 2: ALL BOOKS MERGED PATH === */}
      {topView === 'all-books' && (
        <div className="space-y-5">
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[15.5px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-indigo-500" />
                  ترتیب و انتخاب کتاب‌ها در مسیر جامع
                </h2>
                <p className="text-[12.5px] text-slate-500 mt-0.5">
                  مشخص کنید کدام کتاب اول، دوم یا سوم بیاید و کدام کتاب‌ها فعال باشند.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOrderConfig((v) => !v)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[12.5px] font-bold cursor-pointer shrink-0"
              >
                {showOrderConfig ? 'بستن تنظیمات' : 'ویرایش ترتیب'}
              </button>
            </div>

            {showOrderConfig && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {orderedBooks.map((item, idx) => (
                  <div
                    key={item.book.id}
                    className={`rounded-2xl border p-3 flex items-center justify-between gap-3 ${
                      item.enabled
                        ? 'border-indigo-500/30 bg-indigo-500/5'
                        : 'border-slate-200 dark:border-slate-800 opacity-60'
                    }`}
                  >
                    <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={item.enabled}
                        onChange={() => toggleBookEnabled(item.book.id)}
                        className="w-4 h-4 accent-emerald-600 rounded"
                      />
                      <span className="w-6 h-6 rounded-lg bg-slate-200 dark:bg-slate-800 text-[12px] font-extrabold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-slate-900 dark:text-white truncate">{item.book.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.book.level} · {item.book.lessons.length} درس
                        </p>
                      </div>
                    </label>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveBookOrder(idx, -1)}
                        className="w-8 h-8 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        title="انتقال به بالا"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedBooks.length - 1}
                        onClick={() => moveBookOrder(idx, 1)}
                        className="w-8 h-8 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        title="انتقال به پایین"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {renderStagePath(globalStages, true)}
        </div>
      )}

      {/* === TAB 3: ANKI SMART SPACED REPETITION REVIEW === */}
      {topView === 'anki-review' && (
        <div className="space-y-5">
          {/* Anki Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                label: 'فراموش‌شده / سخت',
                value: srsStats.lapsedCount,
                sub: 'اولویت فوری',
                tone: 'border-rose-500/30 bg-rose-500/8 text-rose-600 dark:text-rose-300',
              },
              {
                label: 'سررسید امروز',
                value: srsStats.dueCount,
                sub: 'موعد مرور رسیده',
                tone: 'border-amber-500/30 bg-amber-500/8 text-amber-700 dark:text-amber-300',
              },
              {
                label: 'در حال یادگیری',
                value: srsStats.learningCount,
                sub: `${srsStats.duolingoTrackedCount} لغت از دولینگو`,
                tone: 'border-indigo-500/30 bg-indigo-500/8 text-indigo-700 dark:text-indigo-300',
              },
              {
                label: 'تثبیت‌شده',
                value: srsStats.matureCount,
                sub: srsStats.retentionRate !== null ? `ماندگاری ${srsStats.retentionRate}٪` : 'حافظه بلندمدت',
                tone: 'border-emerald-500/30 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300',
              },
            ].map((m) => (
              <div key={m.label} className={`rounded-2xl border p-4 space-y-1 ${m.tone}`}>
                <p className="text-[11.5px] font-bold opacity-85">{m.label}</p>
                <p className="font-mono-num text-[26px] font-extrabold leading-none">{m.value}</p>
                <p className="text-[11px] opacity-75">{m.sub}</p>
              </div>
            ))}
          </div>

          {/* Filters & Actions Bar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'urgent', label: 'همه سررسیدها' },
                  { id: 'lapsed', label: 'فراموش‌شده و سخت' },
                  { id: 'duolingo', label: 'کارشده در دولینگو' },
                  { id: 'lesson', label: 'همین درس' },
                  { id: 'all', label: 'همه لغات' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setAnkiFilter(f.id);
                    setAnkiFlipped(false);
                    setAnkiSkippedIds({});
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[12px] font-bold border transition-colors cursor-pointer ${
                    ankiFilter === f.id
                      ? 'border-indigo-500 bg-indigo-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAnkiDirection((d) => (d === 'de-fa' ? 'fa-de' : 'de-fa'))}
                className="px-3 py-1.5 rounded-xl text-[12px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {ankiDirection === 'de-fa' ? 'آلمانی ← فارسی' : 'فارسی ← آلمانی'}
              </button>
              {ankiQueue.length > 0 && (
                <button
                  type="button"
                  onClick={startAnkiWorkout}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  تمرین دولینگویی این لغات
                </button>
              )}
            </div>
          </div>

          {/* Active Anki Review Card */}
          {!currentAnkiItem ? (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-10 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <div className="space-y-1">
                <h2 className="text-[19px] font-extrabold text-slate-900 dark:text-white">
                  {ankiSessionReviewed > 0
                    ? 'عالی بود! همه لغات این صف را مرور کردید.'
                    : 'فعلاً لغتی در این فیلتر آماده مرور نیست.'}
                </h2>
                <p className="text-[13px] text-slate-500 dark:text-slate-400">
                  {ankiSessionReviewed > 0
                    ? `در این نشست ${ankiSessionReviewed} کارت بررسی شد${ankiSessionMissed ? ` و ${ankiSessionMissed} مورد برای تکرار سریع علامت خورد` : ''}.`
                    : 'با کار کردن در مسیر تمرین دولینگویی، لغات خودکار در اینجا زمان‌بندی می‌شوند.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setAnkiSkippedIds({});
                    setAnkiFilter('all');
                  }}
                  className="px-4 py-2.5 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                >
                  مرور همه لغات
                </button>
                <button
                  type="button"
                  onClick={() => setTopView('lesson-path')}
                  className="px-4 py-2.5 rounded-xl text-[13px] font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  بازگشت به مسیر دولینگویی
                </button>
              </div>
            </div>
          ) : (() => {
            const w = currentAnkiItem.word;
            const realArt = getRealArticle(w.art);
            const pluralText = formatPluralDisplay(w.plural);
            const prevBad = computeNextAnkiState(w, 'bad');
            const prevMed = computeNextAnkiState(w, 'medium');
            const prevGood = computeNextAnkiState(w, 'good');
            const prevEasy = computeNextAnkiState(w, 'easy');
            const memBadge =
              currentAnkiItem.memoryState === 'lapsed'
                ? { text: 'فراموش‌شده / سخت', cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30' }
                : currentAnkiItem.memoryState === 'due'
                ? { text: 'سررسید مرور', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' }
                : currentAnkiItem.memoryState === 'mature'
                ? { text: 'تثبیت‌شده', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' }
                : currentAnkiItem.memoryState === 'learning'
                ? { text: 'در حال یادگیری', cls: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30' }
                : { text: 'جدید', cls: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30' };
            const sourceText =
              w.srs?.lastSource === 'duolingo'
                ? 'تمرین دولینگویی'
                : w.srs?.lastSource === 'review'
                ? 'مرور انکی'
                : w.srs?.lastSource === 'flashcard'
                ? 'فلش‌کارت'
                : 'ثبت‌شده';

            return (
              <div className="space-y-4">
                <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-5 sm:p-8 space-y-6 shadow-sm">
                  {/* Card Meta Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-1 rounded-lg border font-bold ${memBadge.cls}`}>
                        {memBadge.text}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-600 dark:text-slate-300 font-semibold">
                        منبع: {sourceText}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
                      <span className="truncate max-w-[200px]">
                        {currentAnkiItem.bookName} · {currentAnkiItem.lessonTitle}
                      </span>
                      <span className="font-mono-num font-bold text-slate-700 dark:text-slate-200">
                        باقی‌مانده: {ankiQueue.length}
                      </span>
                    </div>
                  </div>

                  {/* Card Face */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setAnkiFlipped((f) => !f)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setAnkiFlipped((f) => !f);
                      }
                    }}
                    className="rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-[#161e38] via-[#1b2447] to-[#121830] text-white p-7 sm:p-10 min-h-[260px] flex flex-col items-center justify-center text-center gap-4 cursor-pointer select-none"
                  >
                    {ankiDirection === 'de-fa' ? (
                      <>
                        <div className="flex items-center justify-center gap-2.5 flex-wrap" dir="ltr">
                          {realArt && (
                            <span className="font-de text-[18px] font-bold px-3 py-1 rounded-xl bg-white/15 border border-white/20">
                              {realArt}
                            </span>
                          )}
                          <p className="font-de text-[32px] sm:text-[42px] font-extrabold tracking-tight">
                            {w.de}
                          </p>
                        </div>
                        {pluralText && (
                          <span className="text-[13px] font-semibold px-3 py-1 rounded-xl bg-amber-400/20 text-amber-100 border border-amber-300/30">
                            جمع: <span dir="ltr" className="font-de font-bold">{pluralText}</span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            speakGerman(w.speak || formatWordWithArt(w), w.audioUrl, 0.9);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-bold bg-white/12 hover:bg-white/22 border border-white/15 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                          پخش تلفظ
                        </button>
                      </>
                    ) : (
                      <p className="text-[30px] sm:text-[38px] font-extrabold leading-snug">{w.fa}</p>
                    )}

                    {ankiFlipped ? (
                      <div className="w-full max-w-xl pt-5 mt-2 border-t border-white/15 space-y-3">
                        {ankiDirection === 'de-fa' ? (
                          <p className="text-[24px] sm:text-[28px] font-extrabold text-emerald-300">
                            {w.fa}
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            <p dir="ltr" className="font-de text-[26px] sm:text-[32px] font-extrabold text-emerald-300">
                              {formatWordWithArt(w)}
                            </p>
                            {pluralText && (
                              <p className="text-[12.5px] text-amber-200">
                                جمع: <span dir="ltr" className="font-de font-bold">{pluralText}</span>
                              </p>
                            )}
                          </div>
                        )}
                        {w.ex && (
                          <div className="rounded-2xl bg-black/25 border border-white/10 p-3.5 text-right space-y-1">
                            <p dir="ltr" className="font-de text-[14px] font-semibold text-white text-left">
                              {w.ex}
                            </p>
                            {w.exMean && <p className="text-[12.5px] text-emerald-100/85">{w.exMean}</p>}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-indigo-200/75 pt-2">
                        برای دیدن پاسخ و زمان‌بندی مرور کلیک کنید
                      </p>
                    )}
                  </div>

                  {/* Memory Telemetry Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-[12px]">
                    <div className="rounded-xl bg-slate-50 dark:bg-[#0d1224] border border-slate-200/80 dark:border-slate-800 p-2.5">
                      <p className="text-slate-500">جعبه لایتنر</p>
                      <p className="font-mono-num font-extrabold text-slate-900 dark:text-white mt-0.5">
                        {w.srs?.box || 1} / 5
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-[#0d1224] border border-slate-200/80 dark:border-slate-800 p-2.5">
                      <p className="text-slate-500">ضریب آسانی</p>
                      <p className="font-mono-num font-extrabold text-slate-900 dark:text-white mt-0.5">
                        {(w.srs?.easeFactor || 2.5).toFixed(2)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-[#0d1224] border border-slate-200/80 dark:border-slate-800 p-2.5">
                      <p className="text-slate-500">فاصله فعلی</p>
                      <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                        {w.srs?.intervalDays ? formatIntervalFa(w.srs.intervalDays * 24 * 60) : 'تازه'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-[#0d1224] border border-slate-200/80 dark:border-slate-800 p-2.5">
                      <p className="text-slate-500">دفعات خطا</p>
                      <p className="font-mono-num font-extrabold text-rose-500 mt-0.5">
                        {w.srs?.lapses || 0}
                      </p>
                    </div>
                  </div>

                  {/* 4 Anki Rating Buttons */}
                  {ankiFlipped ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {[
                        {
                          rating: 'bad' as const,
                          title: 'دوباره',
                          sub: prevBad.intervalLabel,
                          cls: 'border-rose-500/40 bg-rose-500/12 hover:bg-rose-500/22 text-rose-600 dark:text-rose-300',
                        },
                        {
                          rating: 'medium' as const,
                          title: 'سخت',
                          sub: prevMed.intervalLabel,
                          cls: 'border-amber-500/40 bg-amber-500/12 hover:bg-amber-500/22 text-amber-700 dark:text-amber-300',
                        },
                        {
                          rating: 'good' as const,
                          title: 'خوب',
                          sub: prevGood.intervalLabel,
                          cls: 'border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/22 text-emerald-700 dark:text-emerald-300',
                        },
                        {
                          rating: 'easy' as const,
                          title: 'آسان',
                          sub: prevEasy.intervalLabel,
                          cls: 'border-sky-500/40 bg-sky-500/12 hover:bg-sky-500/22 text-sky-700 dark:text-sky-300',
                        },
                      ].map((btn) => (
                        <button
                          key={btn.rating}
                          type="button"
                          onClick={() => handleAnkiRate(btn.rating)}
                          className={`rounded-2xl border py-3.5 px-3 text-center transition-all cursor-pointer ${btn.cls}`}
                        >
                          <p className="text-[15px] font-extrabold">{btn.title}</p>
                          <p className="text-[11.5px] opacity-85 mt-0.5">{btn.sub}</p>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAnkiFlipped(true)}
                      className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-[14.5px] font-extrabold cursor-pointer shadow-lg shadow-indigo-950/20"
                    >
                      نمایش پاسخ
                    </button>
                  )}
                </div>

                {/* Compact Queue Preview */}
                {ankiQueue.length > 1 && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-indigo-500" />
                        لغات بعدی در صف مرور
                      </span>
                      <span className="text-slate-400">نمایش ۵ مورد اول</span>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {ankiQueue.slice(1, 6).map((item) => (
                        <div key={`${item.bookId}:${item.lessonId}:${item.word.id}`} className="py-2 flex items-center justify-between gap-3 text-[13px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <span dir="ltr" className="font-de font-bold text-slate-900 dark:text-white truncate">
                              {formatWordWithArt(item.word)}
                            </span>
                            <span className="text-slate-500 truncate">{item.word.fa}</span>
                          </div>
                          <span className="text-[11px] font-semibold text-slate-400 shrink-0 flex items-center gap-1">
                            {item.memoryState === 'lapsed' ? (
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 text-amber-500" />
                            )}
                            {item.nextReviewLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* === TAB 4: CLASSIC 4 FREE-PLAY GAMES (100% PRESERVED) === */}
      {topView === 'arcade' && (
        <div className="space-y-5">
          <div className="flex items-center justify-end">
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-0.5">
              <button
                type="button"
                onClick={() => setScope('lesson')}
                className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold cursor-pointer ${
                  scope === 'lesson' ? 'bg-indigo-600 text-white' : 'text-slate-500'
                }`}
              >
                درس فعلی
              </button>
              <button
                type="button"
                onClick={() => setScope('book')}
                className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold cursor-pointer ${
                  scope === 'book' ? 'bg-indigo-600 text-white' : 'text-slate-500'
                }`}
              >
                کل کتاب
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { id: 'article' as const, label: 'اسپید آرتیکل', sub: 'der / die / das', icon: Zap, color: 'text-sky-500' },
              { id: 'match' as const, label: 'جفت‌سازی لغات', sub: 'اتصال آلمانی به فارسی', icon: Puzzle, color: 'text-emerald-500' },
              { id: 'listen' as const, label: 'چالش شنیداری', sub: 'تشخیص از روی صدا', icon: Headphones, color: 'text-violet-500' },
              { id: 'scramble' as const, label: 'جمله‌سازی', sub: 'مرتب‌سازی کلمات', icon: AlignLeft, color: 'text-amber-500' },
            ].map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`card-lift rounded-2xl border p-4 text-right space-y-1.5 cursor-pointer ${
                    active
                      ? 'border-indigo-500 bg-indigo-500/12 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30]'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${m.color}`} />
                  <p className="text-[14.5px] font-bold text-slate-900 dark:text-white">{m.label}</p>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400">{m.sub}</p>
                </button>
              );
            })}
          </div>

          {mode === 'article' && (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-7 space-y-6 text-center">
              <div className="flex items-center justify-between text-[13px]">
                <span className="inline-flex items-center gap-1.5 font-bold text-amber-500">
                  <Flame className="w-4 h-4" fill="currentColor" />
                  رکورد متوالی: {artStreak}
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-500">
                  <Trophy className="w-4 h-4" />
                  امتیاز: {artScore}
                </span>
              </div>
              {!currentArt ? (
                <p className="text-slate-500 py-8">اسمی با آرتیکل در این درس پیدا نشد.</p>
              ) : (
                <>
                  <div className="space-y-2 py-4">
                    <p dir="ltr" className="font-de text-[36px] sm:text-[46px] font-extrabold text-slate-900 dark:text-white">
                      {artPick ? `${currentArt.art} ` : '___ '}
                      {currentArt.de}
                    </p>
                    <p className="text-[17px] text-slate-500 dark:text-slate-400">{currentArt.fa}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                    {(['der', 'die', 'das'] as const).map((art) => {
                      const isRight = currentArt.art.toLowerCase() === art;
                      let cls =
                        art === 'der'
                          ? 'border-sky-500/40 bg-sky-500/12 text-sky-600 dark:text-sky-300 hover:bg-sky-500 hover:text-white'
                          : art === 'die'
                          ? 'border-rose-500/40 bg-rose-500/12 text-rose-600 dark:text-rose-300 hover:bg-rose-500 hover:text-white'
                          : 'border-emerald-500/40 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500 hover:text-white';
                      if (artPick) {
                        if (isRight) cls = 'border-emerald-500 bg-emerald-600 text-white';
                        else if (artPick === art) cls = 'border-rose-500 bg-rose-600 text-white';
                        else cls = 'opacity-40 border-slate-300 dark:border-slate-700';
                      }
                      return (
                        <button
                          key={art}
                          type="button"
                          onClick={() => pickArticleClassic(art)}
                          className={`py-4 rounded-2xl border font-de text-[22px] font-extrabold transition-all cursor-pointer ${cls}`}
                        >
                          {art}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setArtQueue(shuffleArr(nouns));
                      setArtIdx(0);
                      setArtPick(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-indigo-500 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    برهم‌زدن دوباره اسم‌ها
                  </button>
                </>
              )}
            </div>
          )}

          {mode === 'match' && (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
                  هر لغت آلمانی را به معنی فارسی آن وصل کنید
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setMatchedIds({});
                    setSelDe(null);
                    setMatchSeed((s) => s + 1);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-bold bg-indigo-600 text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  دور جدید
                </button>
              </div>
              {Object.keys(matchedIds).length === matchWords.length && matchWords.length > 0 && (
                <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/35 p-4 flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300 font-bold">
                  <CheckCircle2 className="w-5 h-5" />
                  عالی! همه جفت‌ها را درست وصل کردید.
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  {matchWords.map((w) => {
                    const done = matchedIds[w.id];
                    const active = selDe === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        disabled={done}
                        onClick={() => {
                          setSelDe(w.id);
                          speakGerman(formatWordWithArt(w), w.audioUrl);
                        }}
                        dir="ltr"
                        className={`w-full py-3.5 px-4 rounded-2xl border font-de text-[15px] font-bold transition-all cursor-pointer ${
                          done
                            ? 'opacity-35 bg-emerald-500/15 border-emerald-500/30 line-through'
                            : active
                            ? 'border-indigo-500 bg-indigo-600 text-white shadow-md'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white'
                        }`}
                      >
                        {formatWordWithArt(w)}
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-2.5">
                  {rightOptions.map((w) => {
                    const done = matchedIds[w.id];
                    const wrong = wrongFlash === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        disabled={done}
                        onClick={() => handleMatchRightClassic(w.id)}
                        className={`w-full py-3.5 px-4 rounded-2xl border text-[14.5px] font-semibold transition-all cursor-pointer ${
                          done
                            ? 'opacity-35 bg-emerald-500/15 border-emerald-500/30 line-through'
                            : wrong
                            ? 'border-rose-500 bg-rose-500/20 text-rose-600'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-100 hover:border-indigo-400'
                        }`}
                      >
                        {w.fa}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {mode === 'listen' && listenWord && (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-7 space-y-6 text-center">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-slate-500">به تلفظ گوش دهید و معنی درست را انتخاب کنید</span>
                <span className="font-bold text-emerald-500">امتیاز: {listenScore}</span>
              </div>
              <button
                type="button"
                onClick={() => speakGerman(formatWordWithArt(listenWord), listenWord.audioUrl, 0.85)}
                className="w-24 h-24 rounded-3xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white mx-auto flex flex-col items-center justify-center gap-1 shadow-xl hover:scale-105 transition-transform cursor-pointer"
              >
                <Volume2 className="w-9 h-9" />
                <span className="text-[11px] font-bold">پخش صدا</span>
              </button>
              {listenPick && (
                <p dir="ltr" className="font-de text-[22px] font-extrabold text-indigo-500">
                  {formatWordWithArt(listenWord)}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto">
                {listenOptions.map((opt) => {
                  const isRight = opt.id === listenWord.id;
                  let cls =
                    'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white';
                  if (listenPick) {
                    if (isRight) cls = 'border-emerald-500 bg-emerald-600 text-white';
                    else if (listenPick === opt.id) cls = 'border-rose-500 bg-rose-600 text-white';
                    else cls = 'opacity-45 border-slate-300 dark:border-slate-700';
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        if (listenPick) return;
                        setListenPick(opt.id);
                        if (isRight) setListenScore((s) => s + 1);
                        setTimeout(() => {
                          setListenPick(null);
                          setListenSeed((s) => s + 1);
                        }, 1200);
                      }}
                      className={`py-4 px-4 rounded-2xl border text-[15px] font-bold cursor-pointer transition-all ${cls}`}
                    >
                      {opt.fa}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'scramble' && (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-6 space-y-5">
              {!currentScram ? (
                <p className="text-slate-500 text-center py-8">جمله مثالی برای مرتب‌سازی پیدا نشد.</p>
              ) : (
                <>
                  <div className="space-y-1">
                    <p className="text-[12.5px] font-semibold text-indigo-500">ترجمه فارسی جمله:</p>
                    <p className="text-[17px] font-bold text-slate-900 dark:text-white">
                      {currentScram.exMean || currentScram.fa}
                    </p>
                  </div>
                  <div
                    dir="ltr"
                    className={`min-h-[68px] rounded-2xl border-2 border-dashed p-3 flex flex-wrap gap-2 items-center ${
                      scramCorrect
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : scramDone
                        ? 'border-rose-500 bg-rose-500/10'
                        : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]'
                    }`}
                  >
                    {pickedTokens.length === 0 && (
                      <span className="text-[13px] text-slate-400">روی کلمات پایین کلیک کنید تا جمله ساخته شود...</span>
                    )}
                    {pickedTokens.map((tk) => (
                      <button
                        key={tk.key}
                        type="button"
                        onClick={() => setPickedTokens((p) => p.filter((x) => x.key !== tk.key))}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-de text-[14.5px] font-semibold cursor-pointer"
                      >
                        {tk.text}
                      </button>
                    ))}
                  </div>
                  <div dir="ltr" className="flex flex-wrap gap-2">
                    {shuffledTokens
                      .filter((tk) => !pickedTokens.some((p) => p.key === tk.key))
                      .map((tk) => (
                        <button
                          key={tk.key}
                          type="button"
                          onClick={() => setPickedTokens((p) => [...p, tk])}
                          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1a223d] text-slate-900 dark:text-white font-de text-[14.5px] font-semibold hover:border-indigo-400 cursor-pointer"
                        >
                          {tk.text}
                        </button>
                      ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => speakGerman(currentScram.ex || '', currentScram.exAudio)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[12.5px] font-semibold cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                        شنیدن جمله
                      </button>
                      <button
                        type="button"
                        onClick={() => setPickedTokens([])}
                        className="px-3 py-1.5 text-[12.5px] text-slate-500 cursor-pointer"
                      >
                        پاک کردن
                      </button>
                    </div>
                    {scramDone && (
                      <p className={`text-[13.5px] font-bold ${scramCorrect ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {scramCorrect ? 'آفرین! کاملاً درست است.' : `پاسخ صحیح: ${currentScram.ex}`}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPickedTokens([]);
                        setScramIdx((i) => i + 1);
                      }}
                      className="px-4 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 text-white cursor-pointer"
                    >
                      جمله بعدی
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
