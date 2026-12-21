import type {
  BookData,
  LessonData,
  SrsRating,
  SrsSource,
  SrsState,
  WordItem,
  WordStatus,
} from '../types';

export const DUOLINGO_PROGRESS_KEY = 'jd_duolingo_progress_v1';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ANTI_SPAM_WINDOW = 12 * HOUR;

export interface DuolingoStageProgress {
  stars: number;
  bestAccuracy: number;
  completedAt: number;
}

export type DuolingoProgressMap = Record<string, DuolingoStageProgress>;

export type WordMemoryState = 'new' | 'lapsed' | 'due' | 'learning' | 'mature';

export interface SrsPreview {
  nextReview: number;
  intervalDays: number;
  intervalMinutes: number;
  intervalLabel: string;
  easeFactor: number;
  box: number;
  status: WordStatus;
}

export interface TrackedWordItem {
  word: WordItem;
  bookId: string;
  bookName: string;
  lessonId: string;
  lessonTitle: string;
  memoryState: WordMemoryState;
  overdueHours: number;
  nextReviewLabel: string;
}

export interface ForecastDay {
  dayIndex: number;
  label: string;
  shortLabel: string;
  count: number;
}

export interface SrsDashboardStats {
  totalWords: number;
  studiedWords: number;
  newCount: number;
  lapsedCount: number;
  dueCount: number;
  learningCount: number;
  matureCount: number;
  duolingoTrackedCount: number;
  duolingoDueCount: number;
  retentionRate: number | null;
  forecast: ForecastDay[];
  urgentWords: TrackedWordItem[];
}

export interface DuolingoStatsSummary {
  totalStages: number;
  completedStages: number;
  totalStars: number;
  maxStars: number;
  completionPct: number;
  avgAccuracy: number | null;
  activeLessonStages: number;
  activeLessonCompleted: number;
  activeLessonPct: number;
  activeLessonStars: number;
}

export function ensureWordSrs(word: WordItem): SrsState {
  if (!word.srs || typeof word.srs !== 'object') {
    return {
      box: 1,
      nextReview: Date.now(),
      correctCount: 0,
      wrongCount: 0,
      streak: 0,
      easeFactor: 2.5,
      intervalDays: 0,
      lapses: 0,
      repetitions: 0,
    };
  }
  return word.srs;
}

export function formatIntervalFa(intervalMinutes: number): string {
  if (intervalMinutes < 60) {
    return `${Math.max(1, Math.round(intervalMinutes))} دقیقه`;
  }
  const hours = intervalMinutes / 60;
  if (hours < 24) {
    return `${Math.max(1, Math.round(hours))} ساعت`;
  }
  const days = intervalMinutes / (24 * 60);
  if (days < 14) {
    const rounded = Math.max(1, Math.round(days));
    return `${rounded} روز`;
  }
  if (days < 60) {
    const weeks = Math.max(1, Math.round(days / 7));
    return `${weeks} هفته`;
  }
  const months = Math.max(1, Math.round(days / 30));
  return `${months} ماه`;
}

export function formatDueLabelFa(nextReview: number | undefined, now = Date.now()): string {
  if (!nextReview || nextReview <= now) {
    const overdueMs = nextReview ? Math.max(0, now - nextReview) : 0;
    if (overdueMs >= DAY) {
      const d = Math.floor(overdueMs / DAY);
      return `${d} روز تاخیر`;
    }
    if (overdueMs >= HOUR) {
      const h = Math.floor(overdueMs / HOUR);
      return `${h} ساعت تاخیر`;
    }
    return 'الان سررسید';
  }
  const diffMin = (nextReview - now) / MINUTE;
  return `تا ${formatIntervalFa(diffMin)} دیگر`;
}

export function computeNextAnkiState(
  word: WordItem,
  rating: SrsRating,
  now = Date.now()
): SrsPreview {
  const srs = ensureWordSrs(word);
  let box = srs.box || 1;
  let ease = Number.isFinite(srs.easeFactor) ? Number(srs.easeFactor) : 2.5;
  let intervalDays = Math.max(0, Number(srs.intervalDays || 0));
  let intervalMinutes = 10;
  let status: WordStatus = word.status || 'new';

  if (rating === 'bad') {
    box = 1;
    ease = Math.max(1.3, ease - 0.2);
    intervalDays = 0;
    intervalMinutes = 10;
    status = 'bad';
  } else if (rating === 'medium') {
    box = Math.min(5, Math.max(2, box));
    ease = Math.max(1.3, ease - 0.05);
    if (intervalDays <= 0) {
      intervalDays = 0.5;
      intervalMinutes = 12 * 60;
    } else {
      intervalDays = Math.max(1, Math.round(intervalDays * 1.2));
      intervalMinutes = intervalDays * 24 * 60;
    }
    status = 'medium';
  } else if (rating === 'good') {
    box = Math.min(5, box + 1);
    ease = Math.min(3.0, ease + 0.05);
    if (intervalDays <= 0) {
      intervalDays = 1;
    } else if (intervalDays < 1.5) {
      intervalDays = 3;
    } else {
      intervalDays = Math.max(2, Math.round(intervalDays * ease));
    }
    intervalMinutes = intervalDays * 24 * 60;
    status = intervalDays >= 7 || box >= 4 ? 'mastered' : 'good';
  } else {
    // easy
    box = Math.min(5, box + 2);
    ease = Math.min(3.0, ease + 0.15);
    if (intervalDays <= 0) {
      intervalDays = 4;
    } else if (intervalDays < 2) {
      intervalDays = 6;
    } else {
      intervalDays = Math.max(4, Math.round(intervalDays * ease * 1.3));
    }
    intervalMinutes = intervalDays * 24 * 60;
    status = 'mastered';
  }

  return {
    nextReview: now + intervalMinutes * MINUTE,
    intervalDays: Number(intervalDays.toFixed(1)),
    intervalMinutes,
    intervalLabel: formatIntervalFa(intervalMinutes),
    easeFactor: Number(ease.toFixed(2)),
    box,
    status,
  };
}

export function applyAnkiSrsRating(
  word: WordItem,
  rating: SrsRating,
  options?: {
    source?: SrsSource;
    antiSpam?: boolean;
    now?: number;
  }
): WordItem {
  const now = options?.now ?? Date.now();
  const srs = ensureWordSrs(word);
  const source = options?.source ?? srs.lastSource ?? 'flashcard';
  const lastReview = srs.lastReview || 0;
  const isRecentSuccess =
    Boolean(options?.antiSpam) &&
    rating !== 'bad' &&
    lastReview > 0 &&
    now - lastReview < ANTI_SPAM_WINDOW &&
    srs.lastRating !== 'bad' &&
    (srs.repetitions || 0) > 0;

  if (isRecentSuccess) {
    return {
      ...word,
      srs: {
        ...srs,
        correctCount: (srs.correctCount || 0) + 1,
        practiceCount: (srs.practiceCount || 0) + (source === 'duolingo' ? 1 : 0),
        lastPracticeAt: source === 'duolingo' ? now : srs.lastPracticeAt,
        lastSource: source,
        streak: (srs.streak || 0) + 1,
      },
    };
  }

  const next = computeNextAnkiState(word, rating, now);
  const isBad = rating === 'bad';

  return {
    ...word,
    status: next.status,
    srs: {
      ...srs,
      box: next.box,
      streak: isBad ? 0 : (srs.streak || 0) + 1,
      easeFactor: next.easeFactor,
      intervalDays: next.intervalDays,
      correctCount: isBad ? srs.correctCount || 0 : (srs.correctCount || 0) + 1,
      wrongCount: isBad ? (srs.wrongCount || 0) + 1 : srs.wrongCount || 0,
      lapses: isBad ? (srs.lapses || 0) + 1 : srs.lapses || 0,
      repetitions: isBad ? 0 : (srs.repetitions || 0) + 1,
      lastRating: rating,
      lastReview: now,
      nextReview: next.nextReview,
      lastSource: source,
      practiceCount: (srs.practiceCount || 0) + (source === 'duolingo' ? 1 : 0),
      lastPracticeAt: source === 'duolingo' ? now : srs.lastPracticeAt,
    },
  };
}

export function getWordMemoryState(word: WordItem, now = Date.now()): WordMemoryState {
  const srs = word.srs;
  const totalReviews = (srs?.correctCount || 0) + (srs?.wrongCount || 0);
  const hasHistory = totalReviews > 0 || Boolean(srs?.lastReview) || Boolean(srs?.practiceCount);

  if (!hasHistory && (word.status === 'new' || !word.status)) {
    return 'new';
  }

  if (word.status === 'bad' || srs?.lastRating === 'bad') {
    return 'lapsed';
  }

  if (srs?.nextReview && srs.nextReview <= now) {
    return 'due';
  }

  if ((srs?.intervalDays || 0) >= 7 || (srs?.box || 1) >= 4 || word.status === 'mastered') {
    return 'mature';
  }

  return 'learning';
}

export function computeSrsDashboardStats(books: BookData[], now = Date.now()): SrsDashboardStats {
  let totalWords = 0;
  let studiedWords = 0;
  let newCount = 0;
  let lapsedCount = 0;
  let dueCount = 0;
  let learningCount = 0;
  let matureCount = 0;
  let duolingoTrackedCount = 0;
  let duolingoDueCount = 0;
  let totalCorrect = 0;
  let totalWrong = 0;

  const dayNames = ['امروز', 'فردا', '۲ روز بعد', '۳ روز بعد', '۴ روز بعد', '۵ روز بعد', '۶ روز بعد'];
  const shortNames = ['امروز', 'فردا', '+۲', '+۳', '+۴', '+۵', '+۶'];
  const forecastCounts = [0, 0, 0, 0, 0, 0, 0];

  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayStartMs = todayStart.getTime();

  const urgentWords: TrackedWordItem[] = [];

  for (const book of books) {
    for (const lesson of book.lessons || []) {
      for (const word of lesson.words || []) {
        totalWords += 1;
        const srs = word.srs;
        totalCorrect += srs?.correctCount || 0;
        totalWrong += srs?.wrongCount || 0;

        const memState = getWordMemoryState(word, now);
        const fromDuolingo = srs?.lastSource === 'duolingo' || (srs?.practiceCount || 0) > 0;

        if (fromDuolingo) {
          duolingoTrackedCount += 1;
          if (memState === 'lapsed' || memState === 'due') {
            duolingoDueCount += 1;
          }
        }

        if (memState === 'new') {
          newCount += 1;
        } else {
          studiedWords += 1;
          if (memState === 'lapsed') lapsedCount += 1;
          else if (memState === 'due') dueCount += 1;
          else if (memState === 'mature') matureCount += 1;
          else learningCount += 1;
        }

        // Forecast bucket (only studied words + lapsed/due roll into today)
        if (memState === 'lapsed' || memState === 'due') {
          forecastCounts[0] += 1;
        } else if (memState !== 'new' && srs?.nextReview) {
          const dayOffset = Math.floor((srs.nextReview - todayStartMs) / DAY);
          if (dayOffset <= 0) forecastCounts[0] += 1;
          else if (dayOffset < 7) forecastCounts[dayOffset] += 1;
        }

        if (memState === 'lapsed' || memState === 'due') {
          const overdueHours = srs?.nextReview ? Math.max(0, (now - srs.nextReview) / HOUR) : 0;
          urgentWords.push({
            word,
            bookId: book.id,
            bookName: book.name,
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            memoryState: memState,
            overdueHours,
            nextReviewLabel: formatDueLabelFa(srs?.nextReview, now),
          });
        }
      }
    }
  }

  urgentWords.sort((a, b) => {
    const rank = (s: WordMemoryState) => (s === 'lapsed' ? 0 : s === 'due' ? 1 : 2);
    const diffRank = rank(a.memoryState) - rank(b.memoryState);
    if (diffRank !== 0) return diffRank;
    const aDuo = a.word.srs?.lastSource === 'duolingo' ? 0 : 1;
    const bDuo = b.word.srs?.lastSource === 'duolingo' ? 0 : 1;
    if (aDuo !== bDuo) return aDuo - bDuo;
    return b.overdueHours - a.overdueHours;
  });

  const totalAttempts = totalCorrect + totalWrong;
  const retentionRate = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;

  return {
    totalWords,
    studiedWords,
    newCount,
    lapsedCount,
    dueCount,
    learningCount,
    matureCount,
    duolingoTrackedCount,
    duolingoDueCount,
    retentionRate,
    forecast: forecastCounts.map((count, i) => ({
      dayIndex: i,
      label: dayNames[i],
      shortLabel: shortNames[i],
      count,
    })),
    urgentWords,
  };
}

export function loadDuolingoProgress(): DuolingoProgressMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DUOLINGO_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as DuolingoProgressMap) : {};
  } catch {
    return {};
  }
}

function countLessonSentencesQuick(lesson: LessonData): number {
  const seen = new Set<string>();
  const add = (de?: string, fa?: string) => {
    const cleanDe = (de || '').trim();
    const cleanFa = (fa || '').trim();
    if (!cleanDe || !cleanFa) return;
    const wc = cleanDe.split(/\s+/).length;
    if (wc < 3 || wc > 12) return;
    seen.add(cleanDe.toLowerCase());
  };
  for (const w of lesson.words || []) add(w.ex, w.exMean);
  for (const st of lesson.stories || []) for (const s of st.sentences || []) add(s.de, s.fa);
  for (const dl of lesson.dialogues || []) for (const s of dl.lines || []) add(s.de, s.fa);
  for (const ch of lesson.chats || []) for (const s of ch.lines || []) add(s.de, s.fa);
  return seen.size;
}

export function getLessonStageIds(bookId: string, lesson: LessonData): string[] {
  const words = lesson.words || [];
  const sentenceCount = countLessonSentencesQuick(lesson);
  const ids: string[] = [];
  if (words.length === 0 && sentenceCount === 0) return ids;

  const chunkSize = words.length <= 10 ? 5 : 6;
  for (let i = 0; i < words.length; i += chunkSize) {
    const num = Math.floor(i / chunkSize) + 1;
    ids.push(`${bookId}:${lesson.id}:vocab:${num}`);
  }

  const nounCount = words.filter((w) => ['der', 'die', 'das'].includes((w.art || '').toLowerCase())).length;
  if (nounCount >= 2) ids.push(`${bookId}:${lesson.id}:article`);
  if (sentenceCount >= 2) ids.push(`${bookId}:${lesson.id}:sentences`);
  if (words.length >= 3) ids.push(`${bookId}:${lesson.id}:boss`);

  return ids;
}

export function computeDuolingoStats(
  books: BookData[],
  activeBookId?: string | null,
  activeLessonId?: string | null
): DuolingoStatsSummary {
  const progress = loadDuolingoProgress();
  let totalStages = 0;
  let completedStages = 0;
  let totalStars = 0;
  let accuracySum = 0;
  let accuracyCount = 0;
  let activeLessonStages = 0;
  let activeLessonCompleted = 0;
  let activeLessonStars = 0;

  for (const book of books) {
    for (const lesson of book.lessons || []) {
      const ids = getLessonStageIds(book.id, lesson);
      const isActive = book.id === activeBookId && lesson.id === activeLessonId;
      for (const id of ids) {
        totalStages += 1;
        if (isActive) activeLessonStages += 1;
        const p = progress[id];
        if (p && p.stars > 0) {
          completedStages += 1;
          totalStars += p.stars;
          accuracySum += p.bestAccuracy || 0;
          accuracyCount += 1;
          if (isActive) {
            activeLessonCompleted += 1;
            activeLessonStars += p.stars;
          }
        }
      }
    }
  }

  return {
    totalStages,
    completedStages,
    totalStars,
    maxStars: totalStages * 3,
    completionPct: totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0,
    avgAccuracy: accuracyCount > 0 ? Math.round(accuracySum / accuracyCount) : null,
    activeLessonStages,
    activeLessonCompleted,
    activeLessonPct:
      activeLessonStages > 0 ? Math.round((activeLessonCompleted / activeLessonStages) * 100) : 0,
    activeLessonStars,
  };
}
