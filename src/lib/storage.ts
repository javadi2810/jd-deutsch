import type {
  AppState,
  BookData,
  CustomFolder,
  GlobalMediaItem,
  LessonData,
  MediaPlaylist,
  QuizHistoryEntry,
  SrsState,
  UserProfile,
  UserSettings,
  WordItem,
  WordStatus,
} from '../types';
import { uid } from './audio';
import { idbGet, idbSet } from './idb';
import { applyAnkiSrsRating } from './srsEngine';

const STORAGE_KEY = 'jd_deutsch_modern_v1';
const IDB_BOOKS_KEY = 'catalog:books';
const IDB_MEDIA_KEY = 'catalog:media';
const IDB_PROFILES_KEY = 'meta:profiles';
const IDB_ACTIVE_PROFILE_KEY = 'meta:active_profile';

export const DEFAULT_PROFILE: UserProfile = {
  id: 'profile-admin-default',
  name: 'مدیر اصلی',
  role: 'admin',
  avatarColor: '#6366f1',
  initials: 'JD',
  createdAt: Date.now(),
  lastActiveAt: Date.now(),
};

export interface ProfileSnapshot {
  folders: CustomFolder[];
  grammarSeen: Record<string, boolean>;
  quizHistory: QuizHistoryEntry[];
  playlists: MediaPlaylist[];
  settings: UserSettings;
  theme: 'light' | 'dark';
  activeBookId: string | null;
  activeLessonId: string | null;
}

export function makeInitials(name: string): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export const DEFAULT_SETTINGS: UserSettings = {
  accentColor: 'indigo',
  deFontSize: 'normal',
  faFontSize: 'normal',
  showPlural: true,
  showIpa: true,
  showTranslationByDefault: true,
  autoPlayFlashcard: true,
  speechRate: 0.9,
  voiceName: '',
  readPersianInAutoPlay: false,
  defaultRepeat: 1,
  defaultDelayMs: 1200,
  dailyGoal: 20,
  defaultCardDirection: 'de-fa',
  aiStyle: 'beginner',
  aiAutoAnalyzeSentences: false,
  aiExampleCount: 2,
};

export function ensureSrs(word: WordItem): SrsState {
  if (!word.srs || typeof word.srs !== 'object') {
    word.srs = {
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

export function applySrsRating(
  word: WordItem,
  rating: 'bad' | 'medium' | 'good' | 'easy',
  options?: { source?: 'flashcard' | 'duolingo' | 'review'; antiSpam?: boolean }
): WordItem {
  return applyAnkiSrsRating(word, rating, options);
}

export function normalizeBookPayload(raw: unknown): BookData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const lessonsRaw = Array.isArray(obj.lessons) ? obj.lessons : Array.isArray(obj.words) ? [obj] : [];
  if (!lessonsRaw.length) return null;

  const lessons: LessonData[] = lessonsRaw
    .map((lr) => {
      if (!lr || typeof lr !== 'object') return null;
      const l = lr as Record<string, unknown>;
      return {
        id: String(l.id || uid()),
        title: String(l.title || l.name || 'درس'),
        isSample: Boolean(l.isSample),
        metadata: (l.metadata as Record<string, unknown>) || {},
        words: Array.isArray(l.words)
          ? (l.words as WordItem[]).map((w) => ({
              ...w,
              id: w.id || uid(),
              art: w.art || '–',
              plural: w.plural || '–',
              status: w.status || 'new',
              srs: w.srs || {
                box: 1,
                nextReview: Date.now(),
                correctCount: 0,
                wrongCount: 0,
                streak: 0,
              },
            }))
          : [],
        stories: Array.isArray(l.stories) ? (l.stories as LessonData['stories']) : [],
        dialogues: Array.isArray(l.dialogues) ? (l.dialogues as LessonData['dialogues']) : [],
        chats: Array.isArray(l.chats) ? (l.chats as LessonData['chats']) : [],
        letters: Array.isArray(l.letters) ? (l.letters as LessonData['letters']) : [],
        grammar: Array.isArray(l.grammar) ? (l.grammar as LessonData['grammar']) : [],
        verbs: Array.isArray(l.verbs) ? (l.verbs as LessonData['verbs']) : [],
        exercises: Array.isArray(l.exercises) ? (l.exercises as LessonData['exercises']) : [],
        quiz: (l.quiz as LessonData['quiz']) || null,
        genderTest: (l.genderTest as Record<string, unknown>) || null,
        conjugationTest: (l.conjugationTest as Record<string, unknown>) || null,
        videos: Array.isArray(l.videos) ? (l.videos as LessonData['videos']) : [],
        audioCollections: Array.isArray(l.audioCollections) ? (l.audioCollections as LessonData['audioCollections']) : [],
      } as LessonData;
    })
    .filter((x): x is LessonData => Boolean(x));

  if (!lessons.length) return null;

  const rawName = String(obj.name || obj.title || 'کتاب آلمانی');
  const rawId = String(obj.id || uid());
  const normalizedName =
    rawId === 'idmxcvf0m91oi2gm' && rawName.trim() === 'Menschen' ? 'Menschen A1.2' : rawName;

  return {
    id: rawId,
    name: normalizedName,
    level: String(obj.level || 'A1.2'),
    description: obj.description ? String(obj.description) : undefined,
    coverImage: obj.coverImage ? String(obj.coverImage) : undefined,
    coverColor: obj.coverColor ? String(obj.coverColor) : '#2B4C7E',
    lessons,
  };
}

export function loadInitialState(): AppState {
  const defaultTheme: 'light' | 'dark' = 'dark';
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (parsed && Array.isArray(parsed.books)) {
        const normalizedBooks = parsed.books.map((b) =>
          b && b.id === 'idmxcvf0m91oi2gm' && b.name.trim() === 'Menschen'
            ? { ...b, name: 'Menschen A1.2' }
            : b
        );
        return {
          books: normalizedBooks,
          activeBookId: parsed.activeBookId || normalizedBooks[0]?.id || null,
          activeLessonId: parsed.activeLessonId || null,
          folders: Array.isArray(parsed.folders) ? parsed.folders : [],
          grammarSeen: parsed.grammarSeen && typeof parsed.grammarSeen === 'object' ? parsed.grammarSeen : {},
          quizHistory: Array.isArray(parsed.quizHistory) ? parsed.quizHistory : [],
          theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : defaultTheme,
          settings: {
            ...DEFAULT_SETTINGS,
            ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
          },
          globalMedia: Array.isArray(parsed.globalMedia) ? parsed.globalMedia : [],
          playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
          profiles: Array.isArray(parsed.profiles) && parsed.profiles.length ? parsed.profiles : [DEFAULT_PROFILE],
          activeProfileId: parsed.activeProfileId || DEFAULT_PROFILE.id,
        };
      }
    }
  } catch {
    // ignore corrupt storage
  }
  return {
    books: [],
    activeBookId: null,
    activeLessonId: null,
    folders: [
      { id: 'folder-important', name: 'مهم‌ها برای مرور', color: '#6366f1', items: [] },
    ],
    grammarSeen: {},
    quizHistory: [],
    theme: defaultTheme,
    settings: { ...DEFAULT_SETTINGS },
    globalMedia: [],
    playlists: [],
    profiles: [DEFAULT_PROFILE],
    activeProfileId: DEFAULT_PROFILE.id,
  };
}

export async function loadHydratedState(): Promise<AppState | null> {
  const [books, media, profiles, activeProfileId] = await Promise.all([
    idbGet<BookData[]>(IDB_BOOKS_KEY),
    idbGet<GlobalMediaItem[]>(IDB_MEDIA_KEY),
    idbGet<UserProfile[]>(IDB_PROFILES_KEY),
    idbGet<string>(IDB_ACTIVE_PROFILE_KEY),
  ]);

  if (!books && !profiles) {
    // Nothing in IndexedDB yet; keep localStorage fallback state and let first save populate IDB
    return null;
  }

  const safeProfiles =
    Array.isArray(profiles) && profiles.length > 0 ? profiles : [DEFAULT_PROFILE];
  const resolvedProfileId =
    activeProfileId && safeProfiles.some((p) => p.id === activeProfileId)
      ? activeProfileId
      : safeProfiles[0].id;
  const profileSnap = await idbGet<ProfileSnapshot>(`profile:${resolvedProfileId}`);
  const safeBooks = (Array.isArray(books) ? books : []).map((b) =>
    b && b.id === 'idmxcvf0m91oi2gm' && b.name.trim() === 'Menschen'
      ? { ...b, name: 'Menschen A1.2' }
      : b
  );

  return {
    books: safeBooks,
    globalMedia: Array.isArray(media) ? media : [],
    profiles: safeProfiles,
    activeProfileId: resolvedProfileId,
    activeBookId: profileSnap?.activeBookId || safeBooks[0]?.id || null,
    activeLessonId: profileSnap?.activeLessonId || safeBooks[0]?.lessons[0]?.id || null,
    folders:
      profileSnap && Array.isArray(profileSnap.folders)
        ? profileSnap.folders
        : [{ id: 'folder-important', name: 'مهم‌ها برای مرور', color: '#6366f1', items: [] }],
    grammarSeen: profileSnap?.grammarSeen || {},
    quizHistory: Array.isArray(profileSnap?.quizHistory) ? profileSnap.quizHistory : [],
    playlists: Array.isArray(profileSnap?.playlists) ? profileSnap.playlists : [],
    theme: profileSnap?.theme === 'light' || profileSnap?.theme === 'dark' ? profileSnap.theme : 'dark',
    settings: {
      ...DEFAULT_SETTINGS,
      ...(profileSnap?.settings || {}),
    },
  };
}

export async function loadProfileSnapshot(profileId: string): Promise<ProfileSnapshot | null> {
  return idbGet<ProfileSnapshot>(`profile:${profileId}`);
}

export async function saveProfileSnapshot(profileId: string, snap: ProfileSnapshot): Promise<void> {
  await idbSet(`profile:${profileId}`, snap);
}

export function persistState(state: AppState): void {
  // Primary: scalable IndexedDB (handles thousands of books & media)
  const snap: ProfileSnapshot = {
    folders: state.folders,
    grammarSeen: state.grammarSeen,
    quizHistory: state.quizHistory,
    playlists: state.playlists,
    settings: state.settings,
    theme: state.theme,
    activeBookId: state.activeBookId,
    activeLessonId: state.activeLessonId,
  };
  void Promise.all([
    idbSet(IDB_BOOKS_KEY, state.books),
    idbSet(IDB_MEDIA_KEY, state.globalMedia),
    idbSet(IDB_PROFILES_KEY, state.profiles),
    idbSet(IDB_ACTIVE_PROFILE_KEY, state.activeProfileId),
    idbSet(`profile:${state.activeProfileId}`, snap),
  ]);

  // Lightweight localStorage mirror only for small states (fallback for instant theme boot)
  try {
    const serialized = JSON.stringify(state);
    if (serialized.length < 3_500_000) {
      localStorage.setItem(STORAGE_KEY, serialized);
    }
  } catch {
    // IndexedDB is primary — safely ignore localStorage quota overflow at large scale
  }
}

export async function fetchDefaultBook(): Promise<BookData | null> {
  try {
    const res = await fetch('/json/Menschen-A1.2.json', { cache: 'no-cache' });
    if (!res.ok) return null;
    const raw = await res.json();
    return normalizeBookPayload(raw);
  } catch {
    return null;
  }
}
