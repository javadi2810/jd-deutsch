'use client';

import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import {
  LayoutGrid,
  Languages,
  Layers,
  BookOpen,
  GraduationCap,
  Sparkles,
  ClipboardCheck,
  Bookmark,
  FileJson,
  Sun,
  Moon,
  Search,
  ChevronDown,
  X,
  Folder,
  FolderPlus,
  Check,
  Library,
  Settings,
  Film,
  Zap,
  ShieldCheck,
  LogIn,
  LogOut,
  Flame,
  Trophy,
  Cloud,
  SearchCheck,
  ArrowRight,
  Crown,
  Bot,
  Wallet,
  Ban,
  Trash2,
  Loader2,
  AlertTriangle,
  ChevronUp,
} from 'lucide-react';
import type {
  ActiveRoute,
  AppState,
  AudioCollection,
  BookAccessTier,
  BookAiReviewReport,
  BookData,
  ChatItem,
  DialogueItem,
  ExerciseItem,
  FolderScopeSection,
  GlobalMediaItem,
  GrammarItem,
  LessonData,
  LetterItem,
  MediaPlaylistItem,
  QuizHistoryEntry,
  SavedBookmarkItem,
  SentenceObj,
  SrsRating,
  SrsSource,
  StoryItem,
  UserSettings,
  VerbItem,
  VideoCollection,
  WordItem,
} from '@/types';
import {
  DEFAULT_SETTINGS,
  applySrsRating,
  fetchDefaultBook,
  loadHydratedState,
  loadInitialState,
  persistState,
} from '@/lib/storage';
import { cleanToken, findWordAnywhere } from '@/lib/analyzer';
import { setPreferredGermanVoice, uid } from '@/lib/audio';
import {
  deleteCatalogBook,
  deleteUserFolderCloud,
  deleteUserPlaylistCloud,
  deletePersonalBookCloud,
  fetchCatalogBookWithLessons,
  fetchMyWallet,
  listCatalogBooks,
  listCatalogMedia,
  loadPersonalBooksCloud,
  loadUserCloudBundle,
  publishBookToCatalog,
  reviewBookDecision,
  runAiBookReview,
  saveDuolingoBookOrderCloud,
  saveDuolingoProgressBatchCloud,
  saveDuolingoStageCloud,
  savePersonalBookCloud,
  saveUserCloudState,
  saveUserFolderCloud,
  saveUserPlaylistCloud,
  saveUserQuizCloud,
  saveWordSrsCloud,
  saveWordToSharedDictionary,
  type CatalogBookMeta,
} from '@/lib/cloudCatalog';
import { useFirebaseAuth } from './FirebaseProvider';
import { BookCoverThumb } from './BookCoverThumb';
import { HomeView } from './HomeView';
import { UserDashboardView } from './UserDashboardView';
import { LibraryShelfView } from './LibraryShelfView';
import { BookWorkspaceView } from './BookWorkspaceView';
import { DictionaryView } from './DictionaryView';
import { WordsView } from './WordsView';
import { VerbsView } from './VerbsView';
import { GrammarView } from './GrammarView';
import { ReadingView } from './ReadingView';
import { FlashcardsView } from './FlashcardsView';
import { PracticeView } from './PracticeView';
import { MediaHubView } from './MediaHubView';
import { QuizView } from './QuizView';
import { SavedFoldersView } from './SavedFoldersView';
import { JsonStudioView } from './JsonStudioView';
import { AdminView } from './AdminView';
import { CreatorWalletView } from './CreatorWalletView';
import { SettingsView } from './SettingsView';
import { SentenceAnalyzerDrawer } from './SentenceAnalyzerDrawer';
import { WordInspectorDrawer } from './WordInspectorDrawer';
import { BookLibraryModal } from './BookLibraryModal';
import { SubscriptionModal } from './SubscriptionModal';
import { AiTutorView } from './AiTutorView';
import { CompleteLessonModal } from './CompleteLessonModal';
import { PWAInstallButton } from './PWAInstallButton';
import { ColorSwatchPicker } from './ColorSwatchPicker';
import { LessonMediaView } from './LessonMediaView';
import { ScrollToTopButton } from './ScrollToTopButton';

const PRIMARY_NAV_ITEMS: Array<{
  id: ActiveRoute;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'خانه', shortLabel: 'خانه', icon: LayoutGrid },
  { id: 'overview', label: 'داشبورد من', shortLabel: 'داشبورد', icon: Trophy },
  { id: 'library', label: 'کتابخانه', shortLabel: 'کتابخانه', icon: Library },
  { id: 'dictionary', label: 'دیکشنری', shortLabel: 'دیکشنری', icon: Search },
  { id: 'media', label: 'رسانه', shortLabel: 'رسانه', icon: Film },
];

const BOOK_TAB_ITEMS: Array<{
  id: ActiveRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'book', label: 'نمای کتاب', icon: BookOpen },
  { id: 'words', label: 'لغات', icon: Languages },
  { id: 'flashcards', label: 'فلش‌کارت', icon: Layers },
  { id: 'practice', label: 'تمرین', icon: Zap },
  { id: 'reading', label: 'متون', icon: BookOpen },
  { id: 'grammar', label: 'گرامر', icon: GraduationCap },
  { id: 'verbs', label: 'افعال', icon: Sparkles },
  { id: 'quiz', label: 'آزمون', icon: ClipboardCheck },
  { id: 'lesson-media', label: 'رسانه', icon: Film },
  { id: 'saved', label: 'پوشه‌ها', icon: Bookmark },
  { id: 'ai', label: 'معلم AI', icon: Bot },
];

const BOOK_CONTEXT_ROUTES = new Set<ActiveRoute>([
  'book',
  'words',
  'flashcards',
  'practice',
  'reading',
  'grammar',
  'verbs',
  'quiz',
  'lesson-media',
  'saved',
  'ai',
]);

const BASE_NAV_ITEMS: Array<{
  id: ActiveRoute;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  ...PRIMARY_NAV_ITEMS,
  { id: 'book', label: 'محیط کتاب', shortLabel: 'کتاب', icon: BookOpen },
  { id: 'words', label: 'لغات درس', shortLabel: 'لغات', icon: Languages },
  { id: 'flashcards', label: 'فلش‌کارت SRS', shortLabel: 'کارت', icon: Layers },
  { id: 'practice', label: 'آزمایشگاه تمرین', shortLabel: 'تمرین', icon: Zap },
  { id: 'reading', label: 'متون و چت‌ها', shortLabel: 'متون', icon: BookOpen },
  { id: 'grammar', label: 'گرامر', shortLabel: 'گرامر', icon: GraduationCap },
  { id: 'verbs', label: 'افعال و صرف', shortLabel: 'افعال', icon: Sparkles },
  { id: 'quiz', label: 'آزمون و تمرین', shortLabel: 'آزمون', icon: ClipboardCheck },
  { id: 'lesson-media', label: 'رسانه درس', shortLabel: 'رسانه', icon: Film },
  { id: 'saved', label: 'پوشه‌های ذخیره', shortLabel: 'ذخیره', icon: Bookmark },
  { id: 'json', label: 'استودیوی JSON', shortLabel: 'JSON', icon: FileJson },
  { id: 'ai', label: 'معلم هوش مصنوعی', shortLabel: 'AI', icon: Bot },
  { id: 'settings', label: 'تنظیمات', shortLabel: 'تنظیمات', icon: Settings },
];

const QUICK_FOLDER_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#0ea5e9'];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function JDDeutschWorkspace() {
  const {
    user,
    authReady,
    isAdmin,
    isBlocked,
    blockedReason,
    hasActiveSubscription,
    subscriptionInfo,
    refreshSubscription,
    authBusy,
    authError,
    signInGoogle,
    logOut,
    clearAuthError,
  } = useFirebaseAuth();

  // Start with deterministic SSR-safe default state, then hydrate on client
  const [state, setState] = useState<AppState>(() => ({
    books: [],
    activeBookId: null,
    activeLessonId: null,
    folders: [{ id: 'folder-important', name: 'مهم‌ها برای مرور', color: '#6366f1', items: [] }],
    grammarSeen: {},
    quizHistory: [],
    theme: 'dark',
    settings: { ...DEFAULT_SETTINGS },
    globalMedia: [],
    playlists: [],
    profiles: [],
    activeProfileId: 'profile-admin-default',
  }));
  const [hydrated, setHydrated] = useState(false);
  const [booting, setBooting] = useState(true);

  // Study XP & Streak counters
  const [totalXp, setTotalXp] = useState(0);
  const [dailyStreak, setDailyStreak] = useState(1);
  const [reviewedToday, setReviewedToday] = useState(0);
  const [lastStudyDate, setLastStudyDate] = useState(todayIso());

  // Scalable Cloud Catalog state
  const [cloudBooks, setCloudBooks] = useState<CatalogBookMeta[]>([]);
  const [cloudCursor, setCloudCursor] = useState<string | null>(null);
  const [cloudHasMore, setCloudHasMore] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudMedia, setCloudMedia] = useState<GlobalMediaItem[]>([]);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [walletActive, setWalletActive] = useState(false);

  // Admin full-book moderation preview state (never pollutes admin's personal library)
  const [moderationTarget, setModerationTarget] = useState<{
    meta: CatalogBookMeta;
    book: BookData;
    aiReport: BookAiReviewReport | null;
    reviewNote: string;
  } | null>(null);
  const [moderationLessonId, setModerationLessonId] = useState<string | null>(null);
  const [moderationBusy, setModerationBusy] = useState(false);
  const [moderationAiBusy, setModerationAiBusy] = useState(false);
  const [moderationAiOpen, setModerationAiOpen] = useState(false);
  const [moderationDeleteConfirm, setModerationDeleteConfirm] = useState(false);

  const [route, setRoute] = useState<ActiveRoute>('home');
  const [navHistory, setNavHistory] = useState<ActiveRoute[]>([]);
  const [dictQueryHint, setDictQueryHint] = useState('');
  const [readingTabHint, setReadingTabHint] = useState<string | undefined>(undefined);
  const [flashModeHint, setFlashModeHint] = useState<string | undefined>(undefined);
  const [practiceTabHint, setPracticeTabHint] = useState<string | undefined>(undefined);
  const [libraryTabHint, setLibraryTabHint] = useState<
    'all' | 'mine' | 'downloaded' | 'cloud' | undefined
  >(undefined);
  const [libraryBookIdHint, setLibraryBookIdHint] = useState<string | null>(null);
  const [libraryAddBookHint, setLibraryAddBookHint] = useState(false);
  const [focusedGrammarId, setFocusedGrammarId] = useState<string | null>(null);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [completeLessonOpen, setCompleteLessonOpen] = useState(false);
  const [subModal, setSubModal] = useState<{
    mode: 'subscription' | 'paid';
    reason?: string;
    paidBook?: CatalogBookMeta;
  } | null>(null);

  // Keep latest state in a ref so Firestore writes never silently skip under React 19 batching
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const [analyzerTarget, setAnalyzerTarget] = useState<{
    sentence: SentenceObj;
    sourceLabel?: string;
  } | null>(null);

  const [inspectedWord, setInspectedWord] = useState<{
    wordId: string;
    lessonId: string;
  } | null>(null);

  const [pendingBookmark, setPendingBookmark] = useState<Omit<SavedBookmarkItem, 'key'> | null>(
    null
  );
  const [quickFolderName, setQuickFolderName] = useState('');
  const [quickFolderColor, setQuickFolderColor] = useState(QUICK_FOLDER_COLORS[0]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // 1) Client-side hydration from IndexedDB / localStorage (safe for Next.js SSR)
  useEffect(() => {
    let alive = true;
    async function boot() {
      const idbState = await loadHydratedState();
      const base = idbState || loadInitialState();
      if (!alive) return;

      if (base.books.length === 0) {
        const defaultBook = await fetchDefaultBook();
        if (!alive) return;
        if (defaultBook) {
          const firstReal =
            defaultBook.lessons.find((l) => !l.isSample) || defaultBook.lessons[0] || null;
          setState({
            ...base,
            books: [defaultBook],
            activeBookId: defaultBook.id,
            activeLessonId: firstReal?.id || null,
          });
        } else {
          setState(base);
        }
      } else {
        setState(base);
      }

      try {
        const xpRaw = localStorage.getItem('jd_xp_stats_v1');
        if (xpRaw) {
          const parsed = JSON.parse(xpRaw) as {
            xp?: number;
            streak?: number;
            reviewed?: number;
            date?: string;
          };
          const today = todayIso();
          setTotalXp(Number(parsed.xp || 0));
          setDailyStreak(Number(parsed.streak || 1));
          setReviewedToday(parsed.date === today ? Number(parsed.reviewed || 0) : 0);
          setLastStudyDate(parsed.date || today);
        }
      } catch {
        // ignore
      }

      setHydrated(true);
      setBooting(false);
    }
    void boot();
    return () => {
      alive = false;
    };
  }, []);

  // Apply theme, accent, typography scale, and TTS voice
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.classList.toggle('dark', state.theme === 'dark');
    root.dataset.accent = state.settings?.accentColor || 'indigo';
    root.dataset.deSize = state.settings?.deFontSize || 'normal';
    root.dataset.faSize = state.settings?.faFontSize || 'normal';
    setPreferredGermanVoice(state.settings?.voiceName || '');
  }, [hydrated, state.theme, state.settings]);

  // Persist to IndexedDB + lightweight localStorage mirror
  useEffect(() => {
    if (!hydrated) return;
    persistState(state);
  }, [hydrated, state]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        'jd_xp_stats_v1',
        JSON.stringify({
          xp: totalXp,
          streak: dailyStreak,
          reviewed: reviewedToday,
          date: lastStudyDate,
        })
      );
    } catch {
      // ignore
    }
  }, [hydrated, totalXp, dailyStreak, reviewedToday, lastStudyDate]);

  // 2) Load global public catalog (books metadata + global media)
  const refreshCloudCatalog = useCallback(async () => {
    setCloudLoading(true);
    try {
      const [bPage, mPage] = await Promise.all([
        listCatalogBooks({ pageSize: 20 }),
        listCatalogMedia({ pageSize: 24 }),
      ]);
      setCloudBooks(bPage.items);
      setCloudCursor(bPage.lastDoc);
      setCloudHasMore(bPage.hasMore);
      setCloudMedia(mPage.items);
    } catch (err) {
      console.warn('Cloud catalog load warning:', err);
    } finally {
      setCloudLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated || !authReady) return;
    void refreshCloudCatalog();
  }, [hydrated, authReady, refreshCloudCatalog]);

  useEffect(() => {
    if (!user || !authReady) {
      setWalletActive(false);
      return;
    }
    let cancelled = false;
    void fetchMyWallet()
      .then((res) => {
        if (!cancelled) setWalletActive(Boolean(res.isActive));
      })
      .catch(() => {
        if (!cancelled) setWalletActive(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, authReady, cloudBooks.length]);

  const hasCreatorWallet = useMemo(() => {
    if (!user) return false;
    if (walletActive) return true;
    return cloudBooks.some((b) => b.authorUid === user.uid && b.accessTier === 'paid');
  }, [user, walletActive, cloudBooks]);

  const handleLoadMoreCloud = async () => {
    if (!cloudHasMore || cloudLoading) return;
    setCloudLoading(true);
    try {
      const page = await listCatalogBooks({ pageSize: 20, cursor: cloudCursor });
      setCloudBooks((prev) => {
        const ids = new Set(prev.map((x) => x.id));
        return [...prev, ...page.items.filter((x) => !ids.has(x.id))];
      });
      setCloudCursor(page.lastDoc);
      setCloudHasMore(page.hasMore);
    } finally {
      setCloudLoading(false);
    }
  };

  // 3) Sync user cloud state after sign-in
  const loadedUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (!hydrated || !authReady || !user || !user.emailVerified) {
      if (!user) {
        loadedUidRef.current = null;
        setCloudSynced(false);
      }
      return;
    }
    if (loadedUidRef.current === user.uid) return;
    loadedUidRef.current = user.uid;

    let alive = true;
    Promise.all([
      loadUserCloudBundle(user.uid),
      loadPersonalBooksCloud(user.uid),
    ])
      .then(([bundle, privateBooks]) => {
        if (!alive) return;
        if (privateBooks.length > 0) {
          setState((prev) => {
            const existingIds = new Set(prev.books.map((b) => b.id));
            const newPrivate = privateBooks.filter((pb) => !existingIds.has(pb.id));
            if (!newPrivate.length) return prev;
            return { ...prev, books: [...newPrivate, ...prev.books] };
          });
        }
        // Merge Duolingo stage progress (keeping best stars & accuracy) and upload any local-only stages
        if (typeof window !== 'undefined') {
          try {
            const rawLocal = window.localStorage.getItem('jd_duolingo_progress_v1');
            const localMap = rawLocal
              ? (JSON.parse(rawLocal) as Record<
                  string,
                  { stars: number; bestAccuracy: number; completedAt: number }
                >)
              : {};
            const cloudMap = bundle.duolingoProgress || {};
            const merged: Record<
              string,
              { stars: number; bestAccuracy: number; completedAt: number }
            > = { ...localMap };
            const toUpload: Record<
              string,
              { stars: number; bestAccuracy: number; completedAt: number }
            > = {};

            for (const [sid, cv] of Object.entries(cloudMap)) {
              const lv = merged[sid];
              if (!lv) {
                merged[sid] = cv;
              } else {
                merged[sid] = {
                  stars: Math.max(lv.stars || 0, cv.stars || 0),
                  bestAccuracy: Math.max(lv.bestAccuracy || 0, cv.bestAccuracy || 0),
                  completedAt: Math.max(lv.completedAt || 0, cv.completedAt || 0),
                };
              }
            }
            for (const [sid, lv] of Object.entries(localMap)) {
              const cv = cloudMap[sid];
              if (!cv || (lv.stars || 0) > (cv.stars || 0) || (lv.bestAccuracy || 0) > (cv.bestAccuracy || 0)) {
                toUpload[sid] = lv;
              }
            }
            if (Object.keys(merged).length > 0) {
              window.localStorage.setItem('jd_duolingo_progress_v1', JSON.stringify(merged));
            }
            if (user.emailVerified && Object.keys(toUpload).length > 0) {
              void saveDuolingoProgressBatchCloud(toUpload).catch(() => {});
            }
            const cloudOrder = bundle.state?.duolingoBookOrder;
            if (Array.isArray(cloudOrder) && cloudOrder.length > 0) {
              window.localStorage.setItem('jd_duolingo_book_order_v1', JSON.stringify(cloudOrder));
            }
          } catch {
            // ignore storage parse issues
          }
        }

        if (bundle.state) {
          setTotalXp((prev) => Math.max(prev, bundle.state?.totalXp || 0));
          setDailyStreak((prev) => Math.max(prev, bundle.state?.dailyStreak || 1));
          const today = todayIso();
          if (bundle.state.lastStudyDate === today) {
            setReviewedToday((prev) => Math.max(prev, bundle.state?.reviewedToday || 0));
          }
          setState((prev) => ({
            ...prev,
            theme: bundle.state?.theme || prev.theme,
            settings: { ...DEFAULT_SETTINGS, ...prev.settings, ...(bundle.state?.settings || {}) },
            grammarSeen: { ...prev.grammarSeen, ...(bundle.state?.grammarSeen || {}) },
            activeBookId: bundle.state?.activeBookId || prev.activeBookId,
            activeLessonId: bundle.state?.activeLessonId || prev.activeLessonId,
            folders: bundle.folders.length ? bundle.folders : prev.folders,
            playlists: bundle.playlists.length ? bundle.playlists : prev.playlists,
            quizHistory: bundle.quizHistory.length ? bundle.quizHistory : prev.quizHistory,
            books: prev.books.map((b) => ({
              ...b,
              lessons: b.lessons.map((l) => ({
                ...l,
                words: l.words.map((w) => {
                  const rec = bundle.srsMap[`${b.id}:${l.id}:${w.id}`];
                  if (!rec) return w;
                  return {
                    ...w,
                    status: rec.status,
                    heart: rec.heart ?? w.heart,
                    star: rec.star ?? w.star,
                    fire: rec.fire ?? w.fire,
                    srs: {
                      ...w.srs,
                      box: rec.box,
                      nextReview: rec.nextReview,
                      correctCount: rec.correctCount,
                      wrongCount: rec.wrongCount,
                      streak: rec.streak,
                      easeFactor: rec.easeFactor ?? w.srs?.easeFactor,
                      intervalDays: rec.intervalDays ?? w.srs?.intervalDays,
                      lapses: rec.lapses ?? w.srs?.lapses,
                      repetitions: rec.repetitions ?? w.srs?.repetitions,
                      lastRating: rec.lastRating ?? w.srs?.lastRating,
                      lastReview: rec.lastReview ?? w.srs?.lastReview,
                      lastSource: rec.lastSource ?? w.srs?.lastSource,
                      practiceCount: rec.practiceCount ?? w.srs?.practiceCount,
                      lastPracticeAt: rec.lastPracticeAt ?? w.srs?.lastPracticeAt,
                    },
                  };
                }),
              })),
            })),
          }));
        }
        setCloudSynced(true);
      })
      .catch((err) => {
        console.warn('Cloud bundle sync skipped:', err);
      });

    return () => {
      alive = false;
    };
  }, [hydrated, authReady, user]);

  // Debounced user cloud state save (>= 1.5s)
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!cloudSynced || !user || !user.emailVerified) return;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      void saveUserCloudState(user.uid, {
        activeBookId: state.activeBookId || '',
        activeLessonId: state.activeLessonId || '',
        theme: state.theme,
        dailyStreak,
        totalXp,
        reviewedToday,
        lastStudyDate,
        settings: state.settings,
        grammarSeen: state.grammarSeen,
      }).catch((e) => console.warn('Debounced state sync error:', e));
    }, 1500);
    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [
    cloudSynced,
    user,
    state.activeBookId,
    state.activeLessonId,
    state.theme,
    state.settings,
    state.grammarSeen,
    dailyStreak,
    totalXp,
    reviewedToday,
    lastStudyDate,
  ]);

  // Global Cmd/Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setAuthModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navItems = useMemo(() => {
    if (!isAdmin) return BASE_NAV_ITEMS;
    const copy = [...BASE_NAV_ITEMS];
    copy.splice(copy.length - 1, 0, {
      id: 'admin',
      label: 'پنل مدیریت کاتالوگ',
      shortLabel: 'مدیریت',
      icon: ShieldCheck,
    });
    return copy;
  }, [isAdmin]);

  const inModerationMode = Boolean(
    isAdmin && moderationTarget && BOOK_CONTEXT_ROUTES.has(route)
  );

  const activeBook = useMemo<BookData | null>(() => {
    if (isAdmin && moderationTarget && BOOK_CONTEXT_ROUTES.has(route)) {
      return moderationTarget.book;
    }
    return (
      state.books.find((b) => b.id === state.activeBookId) ||
      state.books[0] ||
      null
    );
  }, [isAdmin, moderationTarget, route, state.books, state.activeBookId]);

  const activeLesson = useMemo<LessonData | null>(() => {
    if (!activeBook) return null;
    const targetLessonId =
      isAdmin && moderationTarget && BOOK_CONTEXT_ROUTES.has(route)
        ? moderationLessonId
        : state.activeLessonId;
    return (
      activeBook.lessons.find((l) => l.id === targetLessonId) ||
      activeBook.lessons[0] ||
      null
    );
  }, [activeBook, isAdmin, moderationTarget, moderationLessonId, route, state.activeLessonId]);

  const mergedGlobalMedia = useMemo<GlobalMediaItem[]>(() => {
    const ids = new Set(state.globalMedia.map((m) => m.id));
    return [...state.globalMedia, ...cloudMedia.filter((m) => !ids.has(m.id))];
  }, [state.globalMedia, cloudMedia]);

  const dueCount = useMemo(() => {
    if (!activeLesson) return 0;
    const now = Date.now();
    return (activeLesson.words || []).filter(
      (w) => !w.srs?.nextReview || w.srs.nextReview <= now
    ).length;
  }, [activeLesson]);

  const liveInspectedWord = useMemo(() => {
    if (!inspectedWord || !activeBook) return null;
    const l = activeBook.lessons.find((x) => x.id === inspectedWord.lessonId);
    const w = l?.words.find((x) => x.id === inspectedWord.wordId);
    return w && l ? { word: w, lesson: l } : null;
  }, [inspectedWord, activeBook]);

  const awardXp = (amount: number, countReview = false) => {
    const today = todayIso();
    setTotalXp((x) => x + amount);
    if (countReview) {
      setReviewedToday((r) => (lastStudyDate === today ? r + 1 : 1));
      if (lastStudyDate !== today) {
        const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        setDailyStreak((s) => (lastStudyDate === yesterday ? s + 1 : 1));
        setLastStudyDate(today);
      }
    }
  };

  const updateLesson = useCallback(
    (lessonId: string, updater: (l: LessonData) => LessonData) => {
      setState((prev) => {
        const bId = prev.activeBookId || prev.books[0]?.id;
        return {
          ...prev,
          books: prev.books.map((b) =>
            b.id !== bId
              ? b
              : {
                  ...b,
                  lessons: b.lessons.map((l) => (l.id === lessonId ? updater(l) : l)),
                }
          ),
        };
      });
    },
    []
  );

  const handleNavigate = (
    next: ActiveRoute,
    options?: { readingTab?: string; flashMode?: string; practiceTab?: string }
  ) => {
    if (options?.readingTab !== undefined) setReadingTabHint(options.readingTab);
    if (options?.flashMode !== undefined) setFlashModeHint(options.flashMode);
    if (options?.practiceTab !== undefined) setPracticeTabHint(options.practiceTab);
    if (moderationTarget && !BOOK_CONTEXT_ROUTES.has(next)) {
      setModerationTarget(null);
      setModerationLessonId(null);
      setModerationAiOpen(false);
      setModerationDeleteConfirm(false);
    }
    if (next !== route) {
      setNavHistory((prev) => [...prev.slice(-15), route]);
      setRoute(next);
    }
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoBack = () => {
    if (navHistory.length > 0) {
      const prevRoute = navHistory[navHistory.length - 1];
      if (moderationTarget && !BOOK_CONTEXT_ROUTES.has(prevRoute)) {
        setModerationTarget(null);
        setModerationLessonId(null);
        setModerationAiOpen(false);
        setModerationDeleteConfirm(false);
      }
      setNavHistory((prev) => prev.slice(0, -1));
      setRoute(prevRoute);
    } else {
      setModerationTarget(null);
      setModerationLessonId(null);
      setRoute('overview');
    }
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenBookForModeration = async (meta: CatalogBookMeta) => {
    const full = await fetchCatalogBookWithLessons(meta);
    setModerationTarget({
      meta,
      book: full,
      aiReport: meta.aiReviewReport || null,
      reviewNote: meta.reviewNote || '',
    });
    setModerationLessonId(full.lessons[0]?.id || null);
    setModerationAiOpen(Boolean(meta.aiReviewReport));
    setModerationDeleteConfirm(false);
    setNavHistory((prev) => [...prev.slice(-15), route]);
    setRoute('book');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExitModeration = () => {
    setModerationTarget(null);
    setModerationLessonId(null);
    setModerationAiOpen(false);
    setModerationDeleteConfirm(false);
    setRoute('admin');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleModerationAiReview = async () => {
    if (!moderationTarget) return;
    setModerationAiBusy(true);
    try {
      const report = await runAiBookReview(moderationTarget.meta.id);
      setModerationTarget((prev) => (prev ? { ...prev, aiReport: report } : null));
      setModerationAiOpen(true);
      showToast('بررسی هوشمند کتاب انجام و ذخیره شد.');
      void refreshCloudCatalog();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'بررسی هوشمند ناموفق بود.');
    } finally {
      setModerationAiBusy(false);
    }
  };

  const handleModerationDecision = async (decision: 'approved' | 'rejected') => {
    if (!moderationTarget) return;
    setModerationBusy(true);
    try {
      const note =
        moderationTarget.reviewNote.trim() ||
        (decision === 'approved' ? 'تأیید شده توسط مدیر' : 'نیاز به اصلاح دارد');
      await reviewBookDecision(moderationTarget.meta.id, decision, note);
      showToast(
        decision === 'approved'
          ? `کتاب «${moderationTarget.meta.name}» تأیید و در کتابخانه عمومی منتشر شد.`
          : `کتاب «${moderationTarget.meta.name}» رد شد.`
      );
      void refreshCloudCatalog();
      handleExitModeration();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ثبت تصمیم ناموفق بود.');
    } finally {
      setModerationBusy(false);
    }
  };

  const handleModerationDeletePublic = async () => {
    if (!moderationTarget) return;
    setModerationBusy(true);
    try {
      const name = moderationTarget.meta.name;
      await deleteCatalogBook(moderationTarget.meta.id);
      showToast(`کتاب «${name}» فقط از کتابخانه عمومی حذف شد.`);
      void refreshCloudCatalog();
      handleExitModeration();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'حذف کتاب ناموفق بود.');
    } finally {
      setModerationBusy(false);
    }
  };

  const handleDeletePublicBookFromShelf = async (meta: CatalogBookMeta) => {
    await deleteCatalogBook(meta.id);
    showToast(`کتاب «${meta.name}» فقط از کتابخانه عمومی حذف شد.`);
    void refreshCloudCatalog();
  };

  const handleOpenCloudBook = async (meta: CatalogBookMeta) => {
    setModerationTarget(null);
    setModerationLessonId(null);
    const tier = meta.accessTier || 'free';
    const isOwner = Boolean(user?.uid && meta.authorUid && user.uid === meta.authorUid);
    if (!isAdmin && !isOwner) {
      if (tier === 'subscription' && !hasActiveSubscription) {
        setSubModal({
          mode: 'subscription',
          reason: `کتاب «${meta.name}» مخصوص مشترکین ویژه JD Deutsch است. برای دانلود و استفاده، درخواست اشتراک ثبت کنید.`,
        });
        return;
      }
      if (tier === 'paid') {
        setSubModal({
          mode: 'paid',
          paidBook: meta,
          reason: `کتاب «${meta.name}» یک کتاب فروشی در مارکت‌پلیس است. پس از ثبت درخواست، هماهنگی خرید و دسترسی انجام می‌شود.`,
        });
        return;
      }
    }

    const full = await fetchCatalogBookWithLessons(meta);
    if (!full.lessons.length) {
      showToast('این کتاب هنوز درسی ندارد.');
      return;
    }
    const tagged: BookData = {
      ...full,
      category: meta.category || full.category,
      accessTier: meta.accessTier || 'free',
      priceToman: meta.priceToman || 0,
      isOfficial: meta.isOfficial,
      source: 'downloaded',
      cloudBookId: meta.id,
      updatedAt: Date.now(),
      createdAt: full.createdAt || Date.now(),
    };
    setState((prev) => {
      const rest = prev.books.filter(
        (b) => b.id !== tagged.id && b.cloudBookId !== meta.id && b.name !== tagged.name
      );
      return {
        ...prev,
        books: [tagged, ...rest],
        activeBookId: tagged.id,
        activeLessonId: tagged.lessons[0]?.id || null,
      };
    });
    showToast(`کتاب «${tagged.name}» دانلود و به کتابخانه شما اضافه شد.`);
    setNavHistory((prev) => [...prev.slice(-15), route]);
    setRoute('book');
  };

  const handleToggleMarkWord = (
    wordId: string,
    lessonId: string,
    mark: 'heart' | 'star' | 'fire'
  ) => {
    const current = stateRef.current;
    const bId = current.activeBookId || current.books[0]?.id || '';
    const book = current.books.find((b) => b.id === bId);
    const lesson = book?.lessons.find((l) => l.id === lessonId);
    const target = lesson?.words.find((w) => w.id === wordId);
    const updatedWord: WordItem | null = target ? { ...target, [mark]: !target[mark] } : null;

    updateLesson(lessonId, (l) => ({
      ...l,
      words: l.words.map((w) => (w.id === wordId ? { ...w, [mark]: !w[mark] } : w)),
    }));
    if (updatedWord && user?.emailVerified && bId) {
      void saveWordSrsCloud(user.uid, bId, lessonId, updatedWord).catch(() => {});
    }
  };

  const handleRateWord = (
    wordId: string,
    lessonId: string,
    rating: SrsRating,
    bookIdOverride?: string,
    options?: { source?: SrsSource; silentXp?: boolean; antiSpam?: boolean }
  ) => {
    const current = stateRef.current;
    const bId = bookIdOverride || current.activeBookId || current.books[0]?.id || '';
    const book = current.books.find((b) => b.id === bId);
    const lesson = book?.lessons.find((l) => l.id === lessonId);
    const target = lesson?.words.find((w) => w.id === wordId);
    const srsOpts = {
      source: options?.source || 'flashcard',
      antiSpam: options?.antiSpam,
    };
    const updatedWord: WordItem | null = target ? applySrsRating(target, rating, srsOpts) : null;

    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id !== bId
          ? b
          : {
              ...b,
              lessons: b.lessons.map((l) =>
                l.id !== lessonId
                  ? l
                  : {
                      ...l,
                      words: l.words.map((w) =>
                        w.id === wordId ? applySrsRating(w, rating, srsOpts) : w
                      ),
                    }
              ),
            }
      ),
    }));
    if (!options?.silentXp) {
      awardXp(rating === 'easy' ? 18 : rating === 'good' ? 15 : rating === 'medium' ? 10 : 5, true);
    }
    if (updatedWord && user?.emailVerified && bId) {
      void saveWordSrsCloud(user.uid, bId, lessonId, updatedWord).catch(() => {});
    }
  };

  const handleAddWord = (
    partial: Omit<WordItem, 'id' | 'srs' | 'status'>,
    targetFolderId?: string
  ) => {
    if (!activeLesson || !activeBook) return;
    const word: WordItem = {
      ...partial,
      id: uid(),
      status: 'new',
      srs: {
        box: 1,
        nextReview: Date.now(),
        correctCount: 0,
        wrongCount: 0,
        streak: 0,
      },
    };
    const bookmarkItem: SavedBookmarkItem | null = targetFolderId
      ? {
          key: `word:${word.id}`,
          type: 'word',
          refId: word.id,
          bookId: activeBook.id,
          lessonId: activeLesson.id,
          lessonTitle: activeLesson.title,
          de: word.de,
          fa: word.fa,
          art: word.art,
          plural: word.plural,
          ex: word.ex,
          exMean: word.exMean,
        }
      : null;

    let syncedFolder: AppState['folders'][number] | null = null;
    if (targetFolderId && bookmarkItem) {
      const f = stateRef.current.folders.find((x) => x.id === targetFolderId);
      if (f && !f.items.some((it) => it.key === bookmarkItem.key)) {
        syncedFolder = { ...f, items: [bookmarkItem, ...f.items] };
      }
    }

    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id !== activeBook.id
          ? b
          : {
              ...b,
              updatedAt: Date.now(),
              lessons: b.lessons.map((l) =>
                l.id !== activeLesson.id ? l : { ...l, words: [word, ...l.words] }
              ),
            }
      ),
      folders: syncedFolder
        ? prev.folders.map((f) => (f.id === syncedFolder!.id ? syncedFolder! : f))
        : prev.folders,
    }));

    if (syncedFolder && user?.emailVerified) {
      void saveUserFolderCloud(user.uid, syncedFolder).catch(() => {});
    }
    if (user?.emailVerified) {
      void saveWordToSharedDictionary(word, activeBook.level);
      if (activeBook.source !== 'downloaded') {
        const updatedBook = {
          ...activeBook,
          updatedAt: Date.now(),
          lessons: activeBook.lessons.map((l) =>
            l.id !== activeLesson.id ? l : { ...l, words: [word, ...l.words] }
          ),
        };
        void savePersonalBookCloud(user.uid, updatedBook).catch(() => {});
      }
    }
    showToast(
      syncedFolder
        ? `لغت «${word.de}» اضافه و در پوشه «${syncedFolder.name}» ذخیره شد.`
        : `لغت «${word.de}» اضافه شد.`
    );
  };

  const handleDeleteWord = (wordId: string, lessonId: string) => {
    updateLesson(lessonId, (l) => ({
      ...l,
      words: l.words.filter((w) => w.id !== wordId),
    }));
    showToast('لغت حذف شد.');
  };

  const handleUpdateWord = (wordId: string, lessonId: string, patch: Partial<WordItem>) => {
    updateLesson(lessonId, (l) => ({
      ...l,
      words: l.words.map((w) => (w.id === wordId ? { ...w, ...patch } : w)),
    }));
    showToast('تغییرات لغت ذخیره شد.');
  };

  const handleToggleSentenceMark = (
    kind: 'story' | 'dialogue' | 'chat' | 'letter',
    parentId: string,
    sentenceId: string,
    mark: 'heart' | 'star' | 'fire'
  ) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => {
      if (kind === 'story') {
        return {
          ...l,
          stories: l.stories.map((s) =>
            s.id !== parentId
              ? s
              : {
                  ...s,
                  sentences: s.sentences.map((x) =>
                    x.id === sentenceId ? { ...x, [mark]: !x[mark] } : x
                  ),
                }
          ),
        };
      }
      if (kind === 'dialogue') {
        return {
          ...l,
          dialogues: l.dialogues.map((d) =>
            d.id !== parentId
              ? d
              : {
                  ...d,
                  lines: d.lines.map((x) =>
                    x.id === sentenceId ? { ...x, [mark]: !x[mark] } : x
                  ),
                }
          ),
        };
      }
      if (kind === 'chat') {
        return {
          ...l,
          chats: l.chats.map((c) =>
            c.id !== parentId
              ? c
              : {
                  ...c,
                  lines: c.lines.map((x) =>
                    x.id === sentenceId ? { ...x, [mark]: !x[mark] } : x
                  ),
                }
          ),
        };
      }
      return {
        ...l,
        letters: l.letters.map((lt) =>
          lt.id !== parentId
            ? lt
            : {
                ...lt,
                sentences: (lt.sentences || []).map((x) =>
                  x.id === sentenceId ? { ...x, [mark]: !x[mark] } : x
                ),
              }
        ),
      };
    });
  };

  const handleAddStory = (story: StoryItem) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => ({ ...l, stories: [story, ...l.stories] }));
    showToast('داستان جدید ذخیره شد.');
  };

  const handleAddChat = (chat: ChatItem) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => ({ ...l, chats: [chat, ...l.chats] }));
    showToast('چت جدید ذخیره شد.');
  };

  const handleAddDialogue = (dialogue: DialogueItem) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => ({ ...l, dialogues: [dialogue, ...(l.dialogues || [])] }));
    showToast('دیالوگ جدید ذخیره شد.');
  };

  const handleAddLetter = (letter: LetterItem) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => ({ ...l, letters: [letter, ...(l.letters || [])] }));
    showToast('نامه جدید ذخیره شد.');
  };

  const handleAddReadingEntry = (
    kind: 'story' | 'dialogue' | 'chat' | 'letter',
    entry: StoryItem | DialogueItem | ChatItem | LetterItem
  ) => {
    if (kind === 'story') handleAddStory(entry as StoryItem);
    else if (kind === 'dialogue') handleAddDialogue(entry as DialogueItem);
    else if (kind === 'chat') handleAddChat(entry as ChatItem);
    else handleAddLetter(entry as LetterItem);
  };

  const handleAddGrammarItems = (items: GrammarItem[]) => {
    if (!activeLesson || !items.length) return;
    updateLesson(activeLesson.id, (l) => ({
      ...l,
      grammar: [...(l.grammar || []), ...items],
    }));
    showToast(`${items.length} نکته گرامری به درس اضافه شد.`);
  };

  const handleDeleteGrammarItem = (id: string) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => ({
      ...l,
      grammar: (l.grammar || []).filter((g) => g.id !== id),
    }));
    showToast('نکته گرامری حذف شد.');
  };

  const handleApplyLessonCompletion = (generated: Record<string, unknown>, sections: string[]) => {
    if (!activeLesson) return;
    const wanted = new Set(sections);
    const ts = Date.now();
    updateLesson(activeLesson.id, (l) => {
      const next = { ...l };
      if (wanted.has('stories') && Array.isArray(generated.stories)) {
        const added: StoryItem[] = (generated.stories as Array<{ title?: string; coverColor?: string; sentences?: SentenceObj[] }>).map((s, i) => ({
          id: `ai-st-${ts}-${i}`,
          title: s.title || 'داستان هوشمند',
          type: 'story',
          coverColor: s.coverColor || '#6366f1',
          sentences: (s.sentences || []).map((ln, j) => ({ ...ln, id: `ai-sts-${ts}-${i}-${j}` })),
        }));
        next.stories = [...added, ...(l.stories || [])];
      }
      if (wanted.has('dialogues') && Array.isArray(generated.dialogues)) {
        const added: DialogueItem[] = (generated.dialogues as Array<{ title?: string; coverColor?: string; lines?: SentenceObj[] }>).map((d, i) => ({
          id: `ai-dg-${ts}-${i}`,
          title: d.title || 'دیالوگ هوشمند',
          type: 'dialogue',
          coverColor: d.coverColor || '#0ea5e9',
          lines: (d.lines || []).map((ln, j) => ({ ...ln, id: `ai-dgl-${ts}-${i}-${j}` })),
        }));
        next.dialogues = [...added, ...(l.dialogues || [])];
      }
      if (wanted.has('chats') && Array.isArray(generated.chats)) {
        const added: ChatItem[] = (generated.chats as Array<{ title?: string; description?: string; coverColor?: string; lines?: SentenceObj[] }>).map((c, i) => ({
          id: `ai-ch-${ts}-${i}`,
          title: c.title || 'چت هوشمند',
          type: 'chat',
          description: c.description || '',
          coverColor: c.coverColor || '#10b981',
          lines: (c.lines || []).map((ln, j) => ({ ...ln, id: `ai-chl-${ts}-${i}-${j}` })),
        }));
        next.chats = [...added, ...(l.chats || [])];
      }
      if (wanted.has('letters') && Array.isArray(generated.letters)) {
        const added: LetterItem[] = (generated.letters as Array<{ title?: string; type?: 'letter-formal' | 'letter-informal'; topic?: string; de?: string; fa?: string; sentences?: SentenceObj[] }>).map((lt, i) => ({
          id: `ai-lt-${ts}-${i}`,
          title: lt.title || 'نامه هوشمند',
          type: lt.type === 'letter-formal' ? 'letter-formal' : 'letter-informal',
          topic: lt.topic || '',
          de: lt.de || '',
          fa: lt.fa || '',
          sentences: (lt.sentences || []).map((ln, j) => ({ ...ln, id: `ai-lts-${ts}-${i}-${j}` })),
        }));
        next.letters = [...added, ...(l.letters || [])];
      }
      if (wanted.has('grammar') && Array.isArray(generated.grammar)) {
        const added: GrammarItem[] = (generated.grammar as Array<{ title?: string; priority?: number; explanation?: string; rules?: string[]; examples?: SentenceObj[]; commonMistakes?: string[] }>).map((g, i) => ({
          id: `ai-gr-${ts}-${i}`,
          title: g.title || 'نکته گرامری',
          priority: typeof g.priority === 'number' ? g.priority : (l.grammar?.length || 0) + i + 1,
          explanation: g.explanation || '',
          rules: Array.isArray(g.rules) ? g.rules : [],
          commonMistakes: Array.isArray(g.commonMistakes) ? g.commonMistakes : [],
          examples: (g.examples || []).map((ex, j) => ({ ...ex, id: `ai-gre-${ts}-${i}-${j}` })),
        }));
        next.grammar = [...(l.grammar || []), ...added];
      }
      if (wanted.has('verbs') && Array.isArray(generated.verbs)) {
        const added: VerbItem[] = (generated.verbs as Array<Partial<VerbItem>>).map((v, i) => ({
          id: `ai-vb-${ts}-${i}`,
          infinitive: v.infinitive || '',
          fa: v.fa || '',
          type: v.type || 'regular',
          isSeparable: Boolean(v.isSeparable),
          present: v.present || {},
          past: v.past || {},
          perfect: v.perfect || '',
          note: v.note || '',
          examples: (v.examples || []).map((ex, j) => ({ ...ex, id: `ai-vbe-${ts}-${i}-${j}` })),
        }));
        next.verbs = [...(l.verbs || []), ...added];
      }
      if (wanted.has('exercises') && Array.isArray(generated.exercises)) {
        const added: ExerciseItem[] = (generated.exercises as Array<Partial<ExerciseItem>>).map((ex, i) => ({
          id: `ai-ex-${ts}-${i}`,
          type: ex.type || 'fill-in-the-blank',
          question: ex.question || '',
          answer: ex.answer || '',
          options: ex.options,
          explanation: ex.explanation || '',
        }));
        next.exercises = [...(l.exercises || []), ...added];
      }
      if (wanted.has('quiz') && Array.isArray(generated.quizQuestions)) {
        const added: ExerciseItem[] = (generated.quizQuestions as Array<Partial<ExerciseItem>>).map((q, i) => ({
          id: `ai-qz-${ts}-${i}`,
          type: 'multiple-choice',
          question: q.question || '',
          options: q.options || [],
          answer: q.answer || '',
          explanation: q.explanation || '',
        }));
        next.quiz = {
          id: l.quiz?.id || `quiz-${ts}`,
          title: l.quiz?.title || `آزمون ${l.title}`,
          passScore: l.quiz?.passScore ?? 70,
          questions: [...(l.quiz?.questions || []), ...added],
        };
      }
      return next;
    });
    showToast('بخش‌های درس با هوش مصنوعی تکمیل شدند.');
  };

  const handleAddLessonVideo = (item: VideoCollection) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => ({
      ...l,
      videos: [item, ...(l.videos || [])],
    }));
    showToast(`ویدیو/سریال «${item.title}» به این درس اضافه شد.`);
  };

  const handleUpdateLessonVideo = (id: string, patch: Partial<VideoCollection>) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => ({
      ...l,
      videos: (l.videos || []).map((v) => (v.id === id ? { ...v, ...patch } : v)),
    }));
  };

  const handleDeleteLessonVideo = (id: string) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => ({
      ...l,
      videos: (l.videos || []).filter((v) => v.id !== id),
    }));
    showToast('از رسانه این درس حذف شد.');
  };

  const handleAddLessonAudio = (item: AudioCollection) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => ({
      ...l,
      audioCollections: [item, ...(l.audioCollections || [])],
    }));
    showToast(`فایل صوتی «${item.title}» به این درس اضافه شد.`);
  };

  const handleUpdateLessonAudio = (id: string, patch: Partial<AudioCollection>) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => ({
      ...l,
      audioCollections: (l.audioCollections || []).map((a) =>
        a.id === id ? { ...a, ...patch } : a
      ),
    }));
  };

  const handleDeleteLessonAudio = (id: string) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => ({
      ...l,
      audioCollections: (l.audioCollections || []).filter((a) => a.id !== id),
    }));
    showToast('از رسانه این درس حذف شد.');
  };

  const handleOpenGrammar = (grammar: GrammarItem, lesson: LessonData) => {
    setState((prev) => ({ ...prev, activeLessonId: lesson.id }));
    setFocusedGrammarId(grammar.id);
    setRoute('grammar');
  };

  const handleToggleGrammarSeen = (key: string) => {
    setState((prev) => ({
      ...prev,
      grammarSeen: { ...prev.grammarSeen, [key]: !prev.grammarSeen[key] },
    }));
  };

  const handleSaveToFolder = (folderId: string) => {
    if (!pendingBookmark) return;
    const key = `${pendingBookmark.type}:${pendingBookmark.refId || pendingBookmark.de}`;
    const existingFolder = stateRef.current.folders.find((f) => f.id === folderId);
    if (!existingFolder) {
      setPendingBookmark(null);
      return;
    }
    if (existingFolder.items.some((x) => x.key === key)) {
      setPendingBookmark(null);
      showToast(`این مورد قبلاً در پوشه «${existingFolder.name}» بوده است.`);
      return;
    }
    const updatedFolder = {
      ...existingFolder,
      items: [{ ...pendingBookmark, key }, ...existingFolder.items],
    };
    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((f) => (f.id === folderId ? updatedFolder : f)),
    }));
    if (user?.emailVerified) {
      void saveUserFolderCloud(user.uid, updatedFolder).catch(() => {});
    }
    setPendingBookmark(null);
    showToast(`در پوشه «${updatedFolder.name}» ذخیره شد.`);
  };

  const handleAddItemsToFolder = (
    folderId: string,
    items: Array<Omit<SavedBookmarkItem, 'key'>>
  ) => {
    const existingFolder = stateRef.current.folders.find((f) => f.id === folderId);
    if (!existingFolder || !items.length) return;
    const seen = new Set(existingFolder.items.map((x) => x.key));
    const toAdd: SavedBookmarkItem[] = [];
    for (const raw of items) {
      const key = `${raw.type}:${raw.refId || raw.de}`;
      if (seen.has(key)) continue;
      seen.add(key);
      toAdd.push({ ...raw, key });
    }
    if (!toAdd.length) {
      showToast(`همه موارد انتخابی قبلاً در پوشه «${existingFolder.name}» وجود داشتند.`);
      return;
    }
    const updatedFolder = {
      ...existingFolder,
      items: [...toAdd, ...existingFolder.items],
    };
    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((f) => (f.id === folderId ? updatedFolder : f)),
    }));
    if (user?.emailVerified) {
      void saveUserFolderCloud(user.uid, updatedFolder).catch(() => {});
    }
    showToast(`${toAdd.length} مورد به پوشه «${existingFolder.name}» اضافه شد.`);
  };

  const handleCreateFolder = (
    name: string,
    color: string,
    scope?: { section?: FolderScopeSection; bookId?: string; lessonId?: string }
  ) => {
    const newFolder = {
      id: uid(),
      name: name.trim() || 'پوشه جدید',
      color,
      items: [],
      ...(scope?.section ? { section: scope.section } : {}),
      ...(scope?.bookId ? { bookId: scope.bookId } : {}),
      ...(scope?.lessonId ? { lessonId: scope.lessonId } : {}),
    };
    setState((prev) => ({ ...prev, folders: [...prev.folders, newFolder] }));
    if (user?.emailVerified) {
      void saveUserFolderCloud(user.uid, newFolder).catch(() => {});
    }
    showToast(`پوشه «${newFolder.name}» ساخته شد.`);
    return newFolder.id;
  };

  const activeFolderSection: FolderScopeSection =
    route === 'words'
      ? 'words'
      : route === 'reading'
      ? 'reading'
      : route === 'flashcards'
      ? 'flashcards'
      : route === 'dictionary'
      ? 'dictionary'
      : 'saved';

  const handleCreateAndSaveToFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickFolderName.trim();
    if (!trimmed || !pendingBookmark) return;
    const key = `${pendingBookmark.type}:${pendingBookmark.refId || pendingBookmark.de}`;
    const newFolder = {
      id: uid(),
      name: trimmed,
      color: quickFolderColor,
      items: [{ ...pendingBookmark, key }],
      section: activeFolderSection,
      ...(activeFolderSection === 'words' && activeBook?.id ? { bookId: activeBook.id } : {}),
      ...(activeFolderSection === 'words' && activeLesson?.id ? { lessonId: activeLesson.id } : {}),
    };
    setState((prev) => ({ ...prev, folders: [...prev.folders, newFolder] }));
    if (user?.emailVerified) {
      void saveUserFolderCloud(user.uid, newFolder).catch(() => {});
    }
    setQuickFolderName('');
    setPendingBookmark(null);
    showToast(`پوشه «${trimmed}» ساخته شد و ذخیره گردید.`);
  };

  const handleUpdateFolder = (folderId: string, name: string, color: string) => {
    const existingFolder = stateRef.current.folders.find((f) => f.id === folderId);
    if (!existingFolder) return;
    const updatedFolder = { ...existingFolder, name: name.trim() || existingFolder.name, color };
    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((f) => (f.id === folderId ? updatedFolder : f)),
    }));
    if (user?.emailVerified) {
      void saveUserFolderCloud(user.uid, updatedFolder).catch(() => {});
    }
    showToast('نام و رنگ پوشه به‌روزرسانی شد.');
  };

  const handleDuplicateFolder = (folderId: string) => {
    const src = stateRef.current.folders.find((f) => f.id === folderId);
    if (!src) return undefined;
    const clone = {
      id: uid(),
      name: `${src.name} (کپی)`,
      color: src.color,
      items: src.items.map((it) => ({ ...it })),
    };
    setState((prev) => ({ ...prev, folders: [...prev.folders, clone] }));
    if (user?.emailVerified) {
      void saveUserFolderCloud(user.uid, clone).catch(() => {});
    }
    showToast(`کپی پوشه «${src.name}» ساخته شد.`);
    return clone.id;
  };

  const handleImportFolder = (raw: { name: string; color?: string; items: SavedBookmarkItem[] }) => {
    const seen = new Set<string>();
    const items: SavedBookmarkItem[] = [];
    for (const it of raw.items) {
      const key = it.key || `${it.type || 'word'}:${it.refId || it.de}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ ...it, key, type: it.type || 'word', bookId: it.bookId || '', lessonId: it.lessonId || '', fa: it.fa || '' });
    }
    const newFolder = {
      id: uid(),
      name: (raw.name || 'پوشه واردشده').trim(),
      color: raw.color || '#6366f1',
      items,
    };
    setState((prev) => ({ ...prev, folders: [...prev.folders, newFolder] }));
    if (user?.emailVerified) {
      void saveUserFolderCloud(user.uid, newFolder).catch(() => {});
    }
    showToast(`پوشه «${newFolder.name}» با ${items.length} مورد وارد شد.`);
    return newFolder.id;
  };

  const handleRemoveFolderItemsBulk = (folderId: string, keys: string[]) => {
    const existing = stateRef.current.folders.find((f) => f.id === folderId);
    if (!existing || !keys.length) return;
    const removeSet = new Set(keys);
    const updated = {
      ...existing,
      items: existing.items.filter((it) => !removeSet.has(it.key)),
    };
    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((f) => (f.id === folderId ? updated : f)),
    }));
    if (user?.emailVerified) {
      void saveUserFolderCloud(user.uid, updated).catch(() => {});
    }
    showToast(`${keys.length} مورد از پوشه حذف شد.`);
  };

  const handleMoveFolderItems = (
    sourceFolderId: string,
    targetFolderId: string,
    keys: string[],
    copyOnly = false
  ) => {
    if (sourceFolderId === targetFolderId || !keys.length) return;
    const src = stateRef.current.folders.find((f) => f.id === sourceFolderId);
    const dst = stateRef.current.folders.find((f) => f.id === targetFolderId);
    if (!src || !dst) return;
    const keySet = new Set(keys);
    const picked = src.items.filter((it) => keySet.has(it.key));
    if (!picked.length) return;

    const dstExisting = new Set(dst.items.map((it) => it.key));
    const toInsert = picked.filter((it) => !dstExisting.has(it.key));
    const updatedDst = { ...dst, items: [...toInsert, ...dst.items] };
    const updatedSrc = copyOnly
      ? src
      : { ...src, items: src.items.filter((it) => !keySet.has(it.key)) };

    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((f) => {
        if (f.id === targetFolderId) return updatedDst;
        if (!copyOnly && f.id === sourceFolderId) return updatedSrc;
        return f;
      }),
    }));
    if (user?.emailVerified) {
      void saveUserFolderCloud(user.uid, updatedDst).catch(() => {});
      if (!copyOnly) void saveUserFolderCloud(user.uid, updatedSrc).catch(() => {});
    }
    showToast(
      copyOnly
        ? `${toInsert.length} مورد به «${dst.name}» کپی شد.`
        : `${picked.length} مورد به «${dst.name}» منتقل شد.`
    );
  };

  const handleDeleteFolder = (folderId: string, deleteWordsToo = false) => {
    const folder = stateRef.current.folders.find((f) => f.id === folderId);
    if (!folder) return;

    const wordIdsToDelete = new Map<string, Set<string>>();
    let deletedWordsCount = 0;

    if (deleteWordsToo) {
      for (const it of folder.items) {
        if (it.type === 'word' && it.refId) {
          const lk = `${it.bookId}:${it.lessonId}`;
          if (!wordIdsToDelete.has(lk)) wordIdsToDelete.set(lk, new Set());
          wordIdsToDelete.get(lk)!.add(it.refId);
        }
      }
      wordIdsToDelete.forEach((s) => {
        deletedWordsCount += s.size;
      });
    }

    setState((prev) => ({
      ...prev,
      folders: prev.folders.filter((f) => f.id !== folderId),
      books:
        deleteWordsToo && wordIdsToDelete.size > 0
          ? prev.books.map((b) => ({
              ...b,
              lessons: b.lessons.map((l) => {
                const set = wordIdsToDelete.get(`${b.id}:${l.id}`);
                if (!set) return l;
                return { ...l, words: l.words.filter((w) => !set.has(w.id)) };
              }),
            }))
          : prev.books,
    }));
    if (user?.emailVerified) {
      void deleteUserFolderCloud(user.uid, folderId).catch(() => {});
    }
    showToast(
      deleteWordsToo && deletedWordsCount > 0
        ? `پوشه «${folder.name}» و ${deletedWordsCount} لغت متصل حذف شدند.`
        : `پوشه «${folder.name}» حذف شد (تمام لغات درس‌ها محفوظ ماندند).`
    );
  };

  const handleRemoveBookmark = (folderId: string, key: string) => {
    const existingFolder = stateRef.current.folders.find((f) => f.id === folderId);
    if (!existingFolder) return;
    const updatedFolder = {
      ...existingFolder,
      items: existingFolder.items.filter((x) => x.key !== key),
    };
    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((f) => (f.id === folderId ? updatedFolder : f)),
    }));
    if (user?.emailVerified) {
      void saveUserFolderCloud(user.uid, updatedFolder).catch(() => {});
    }
  };

  // Media Hub & Playlists handlers
  const handleAddGlobalMedia = (item: GlobalMediaItem) => {
    setState((prev) => ({ ...prev, globalMedia: [item, ...prev.globalMedia] }));
    showToast(`«${item.title}» به کتابخانه رسانه اضافه شد.`);
  };

  const handleUpdateGlobalMedia = (id: string, patch: Partial<GlobalMediaItem>) => {
    setState((prev) => ({
      ...prev,
      globalMedia: prev.globalMedia.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  };

  const handleDeleteGlobalMedia = (id: string) => {
    setState((prev) => ({
      ...prev,
      globalMedia: prev.globalMedia.filter((m) => m.id !== id),
    }));
    showToast('رسانه حذف شد.');
  };

  const handleCreatePlaylist = (name: string, color: string, description?: string) => {
    const pl = { id: uid(), name, color, description, items: [], createdAt: Date.now() };
    setState((prev) => ({ ...prev, playlists: [pl, ...prev.playlists] }));
    if (user?.emailVerified) {
      void saveUserPlaylistCloud(user.uid, pl).catch(() => {});
    }
    showToast(`پلی‌لیست «${name}» ساخته شد.`);
  };

  const handleDeletePlaylist = (id: string) => {
    setState((prev) => ({
      ...prev,
      playlists: prev.playlists.filter((p) => p.id !== id),
    }));
    if (user?.emailVerified) {
      void deleteUserPlaylistCloud(user.uid, id).catch(() => {});
    }
    showToast('پلی‌لیست حذف شد.');
  };

  const handleAddToPlaylist = (playlistId: string, item: MediaPlaylistItem) => {
    const existingPl = stateRef.current.playlists.find((p) => p.id === playlistId);
    if (!existingPl) return;
    const updatedPl = { ...existingPl, items: [...existingPl.items, item] };
    setState((prev) => ({
      ...prev,
      playlists: prev.playlists.map((p) => (p.id === playlistId ? updatedPl : p)),
    }));
    if (user?.emailVerified) {
      void saveUserPlaylistCloud(user.uid, updatedPl).catch(() => {});
    }
    showToast('به پلی‌لیست اضافه شد.');
  };

  const handleRemoveFromPlaylist = (playlistId: string, itemId: string) => {
    const existingPl = stateRef.current.playlists.find((p) => p.id === playlistId);
    if (!existingPl) return;
    const updatedPl = { ...existingPl, items: existingPl.items.filter((it) => it.id !== itemId) };
    setState((prev) => ({
      ...prev,
      playlists: prev.playlists.map((p) => (p.id === playlistId ? updatedPl : p)),
    }));
    if (user?.emailVerified) {
      void saveUserPlaylistCloud(user.uid, updatedPl).catch(() => {});
    }
  };

  const handleReorderPlaylist = (playlistId: string, nextItems: MediaPlaylistItem[]) => {
    const existingPl = stateRef.current.playlists.find((p) => p.id === playlistId);
    if (!existingPl) return;
    const updatedPl = { ...existingPl, items: nextItems };
    setState((prev) => ({
      ...prev,
      playlists: prev.playlists.map((p) => (p.id === playlistId ? updatedPl : p)),
    }));
    if (user?.emailVerified) {
      void saveUserPlaylistCloud(user.uid, updatedPl).catch(() => {});
    }
  };

  const handleUpdateSettings = (patch: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...DEFAULT_SETTINGS, ...prev.settings, ...patch },
    }));
  };

  const handleResetSettings = () => {
    setState((prev) => ({ ...prev, settings: { ...DEFAULT_SETTINGS } }));
    showToast('تنظیمات به حالت پیش‌فرض بازگشت.');
  };

  const handleRecordQuiz = (entry: QuizHistoryEntry) => {
    setState((prev) => ({
      ...prev,
      quizHistory: [entry, ...prev.quizHistory].slice(0, 60),
    }));
    awardXp(Math.max(10, entry.correct * 8), true);
    if (user?.emailVerified) {
      void saveUserQuizCloud(user.uid, entry).catch(() => {});
    }
  };

  const handleAddBook = (
    name: string,
    level: string,
    description: string,
    extra?: { category?: string; author?: string; coverColor?: string; coverImage?: string }
  ): string => {
    const newLesson: LessonData = {
      id: uid(),
      title: 'Lektion 1',
      words: [],
      stories: [],
      dialogues: [],
      chats: [],
      letters: [],
      grammar: [],
      verbs: [],
      exercises: [],
    };
    const now = Date.now();
    const newBook: BookData = {
      id: uid(),
      name,
      level,
      category: extra?.category || 'کتاب درسی',
      author: extra?.author || user?.displayName || undefined,
      coverColor: extra?.coverColor || '#4f46e5',
      coverImage: extra?.coverImage || undefined,
      source: 'created',
      createdAt: now,
      updatedAt: now,
      description: description || undefined,
      lessons: [newLesson],
    };
    setState((prev) => ({
      ...prev,
      books: [newBook, ...prev.books],
      activeBookId: newBook.id,
      activeLessonId: newLesson.id,
    }));
    if (user?.emailVerified) {
      void savePersonalBookCloud(user.uid, newBook).catch(() => {});
    }
    showToast(`کتاب شخصی «${name}» (خصوصی فقط برای شما) ایجاد شد.`);
    return newBook.id;
  };

  const handleUpdateBook = (bookId: string, patch: Partial<BookData>) => {
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id !== bookId ? b : { ...b, ...patch, updatedAt: Date.now() }
      ),
    }));
    showToast('اطلاعات کتاب به‌روزرسانی شد.');
  };

  const handleAddWordToBook = (
    targetBookId: string,
    targetLessonId: string,
    partial: Omit<WordItem, 'id' | 'srs' | 'status'>
  ) => {
    const word: WordItem = {
      ...partial,
      id: uid(),
      status: 'new',
      srs: {
        box: 1,
        nextReview: Date.now(),
        correctCount: 0,
        wrongCount: 0,
        streak: 0,
      },
    };
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id !== targetBookId
          ? b
          : {
              ...b,
              updatedAt: Date.now(),
              lessons: b.lessons.map((l) =>
                l.id !== targetLessonId
                  ? l
                  : { ...l, words: [word, ...(l.words || [])] }
              ),
            }
      ),
    }));
    const targetBook = stateRef.current.books.find((b) => b.id === targetBookId);
    if (user?.emailVerified && targetBook?.source === 'created') {
      setTimeout(() => {
        const latest = stateRef.current.books.find((b) => b.id === targetBookId);
        if (latest) void savePersonalBookCloud(user.uid, latest).catch(() => {});
      }, 250);
    }
    showToast(`لغت «${word.de}» به درس اضافه شد.`);
  };

  const handleOpenBookWorkspace = (
    bookId: string,
    lessonId?: string,
    subRoute: ActiveRoute = 'book'
  ) => {
    setModerationTarget(null);
    setModerationLessonId(null);
    const target = stateRef.current.books.find((b) => b.id === bookId);
    setState((prev) => ({
      ...prev,
      activeBookId: bookId,
      activeLessonId: lessonId || target?.lessons[0]?.id || prev.activeLessonId,
    }));
    setNavHistory((prev) => [...prev.slice(-15), route]);
    setRoute(subRoute);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRenameLesson = (bookId: string, lessonId: string, title: string) => {
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id !== bookId
          ? b
          : {
              ...b,
              updatedAt: Date.now(),
              lessons: b.lessons.map((l) => (l.id === lessonId ? { ...l, title } : l)),
            }
      ),
    }));
    showToast(`نام درس به «${title}» تغییر یافت.`);
  };

  const handlePublishBookToCloud = async (
    book: BookData,
    opts: {
      category: string;
      accessTier: BookAccessTier;
      priceToman: number;
      isOfficial: boolean;
      termsAccepted?: boolean;
    }
  ) => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('برای انتشار کتاب در مارکت‌پلیس ابتدا وارد حساب خود شوید.');
      return;
    }
    if (isBlocked && !isAdmin) {
      showToast('حساب کاربری شما مسدود شده است و امکان انتشار کتاب ندارید.');
      return;
    }
    if (!user.emailVerified) {
      showToast('برای انتشار کتاب، ایمیل حساب خود را تأیید کنید.');
      return;
    }
    if (opts.accessTier === 'subscription' && !isAdmin) {
      showToast('فقط مدیر سایت می‌تواند کتاب ویژه اشتراک منتشر کند.');
      return;
    }
    if (!isAdmin && !opts.termsAccepted) {
      showToast('لطفاً ابتدا شرایط و ضوابط انتشار کتاب را مطالعه و تأیید کنید.');
      return;
    }
    try {
      const meta = await publishBookToCatalog(book, user.uid, {
        category: opts.category || book.category || 'کتاب درسی',
        authorName: user.displayName || user.email?.split('@')[0] || 'کاربر JD Deutsch',
        accessTier: opts.accessTier,
        priceToman: opts.accessTier === 'paid' ? Math.max(0, Math.round(opts.priceToman || 0)) : 0,
        isOfficial: isAdmin ? Boolean(opts.isOfficial) : false,
        isPublished: isAdmin,
        termsAccepted: isAdmin ? true : Boolean(opts.termsAccepted),
      });
      setState((prev) => ({
        ...prev,
        books: prev.books.map((b) =>
          b.id === book.id
            ? {
                ...b,
                cloudBookId: meta.id,
                accessTier: meta.accessTier,
                priceToman: meta.priceToman,
                isOfficial: meta.isOfficial,
                updatedAt: Date.now(),
              }
            : b
        ),
      }));
      await refreshCloudCatalog();
      if (opts.accessTier === 'paid') {
        setWalletActive(true);
      }
      if (meta.pendingModeration) {
        showToast(
          `کتاب «${book.name}» برای بررسی مدیر ارسال شد و پس از تأیید در کتابخانه عمومی نمایش داده می‌شود.`
        );
      } else {
        showToast(`کتاب «${book.name}» با موفقیت در کاتالوگ عمومی منتشر شد.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطا در انتشار کتاب در کاتالوگ ابری.';
      showToast(msg);
    }
  };

  const handleDeleteBook = (bookId: string) => {
    const target = stateRef.current.books.find((b) => b.id === bookId);
    setState((prev) => {
      const rest = prev.books.filter((b) => b.id !== bookId);
      const nextBook = rest[0] || null;
      return {
        ...prev,
        books: rest,
        activeBookId: nextBook?.id || null,
        activeLessonId: nextBook?.lessons[0]?.id || null,
      };
    });
    if (user?.emailVerified && target?.source === 'created') {
      void deletePersonalBookCloud(user.uid, bookId).catch(() => {});
    }
    showToast('کتاب حذف شد.');
  };

  const handleAddLesson = (bookId: string, title: string) => {
    const lesson: LessonData = {
      id: uid(),
      title,
      words: [],
      stories: [],
      dialogues: [],
      chats: [],
      letters: [],
      grammar: [],
      verbs: [],
      exercises: [],
    };
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id !== bookId ? b : { ...b, updatedAt: Date.now(), lessons: [...b.lessons, lesson] }
      ),
      activeBookId: bookId,
      activeLessonId: lesson.id,
    }));
    showToast(`درس «${title}» اضافه شد.`);
  };

  const handleDeleteLesson = (bookId: string, lessonId: string) => {
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) => {
        if (b.id !== bookId) return b;
        return { ...b, updatedAt: Date.now(), lessons: b.lessons.filter((l) => l.id !== lessonId) };
      }),
      activeLessonId:
        prev.activeLessonId === lessonId
          ? prev.books.find((b) => b.id === bookId)?.lessons.find((l) => l.id !== lessonId)?.id ||
            null
          : prev.activeLessonId,
    }));
  };

  const handleImportBook = (book: BookData, mode: 'new' | 'merge') => {
    const now = Date.now();
    if (mode === 'merge' && activeBook) {
      setState((prev) => ({
        ...prev,
        books: prev.books.map((b) =>
          b.id !== activeBook.id
            ? b
            : { ...b, updatedAt: now, lessons: [...b.lessons, ...book.lessons] }
        ),
        activeLessonId: book.lessons[0]?.id || prev.activeLessonId,
      }));
      showToast(`${book.lessons.length} درس ادغام شد.`);
    } else {
      const fresh: BookData = {
        ...book,
        id: uid(),
        source: 'imported',
        category: book.category || 'کتاب درسی',
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        books: [fresh, ...prev.books],
        activeBookId: fresh.id,
        activeLessonId: fresh.lessons[0]?.id || null,
      }));
      showToast(`کتاب «${fresh.name}» وارد شد.`);
    }
    setRoute('overview');
  };

  const handleResetDefault = async () => {
    const book = await fetchDefaultBook();
    if (!book) {
      showToast('خطا در بارگذاری فایل اصلی.');
      return;
    }
    const firstReal = book.lessons.find((l) => !l.isSample) || book.lessons[0] || null;
    setState((prev) => ({
      ...prev,
      books: [book, ...prev.books.filter((b) => b.name !== book.name)],
      activeBookId: book.id,
      activeLessonId: firstReal?.id || null,
    }));
    showToast('فایل اصلی Menschen A1.2 دوباره بارگذاری شد.');
    setRoute('overview');
  };

  // Global Quick Search Results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      key: string;
      kind: string;
      title: string;
      sub: string;
      action: () => void;
    }> = [];

    if (activeBook) {
      for (const l of activeBook.lessons) {
        for (const w of l.words || []) {
          if (w.de.toLowerCase().includes(q) || w.fa.toLowerCase().includes(q)) {
            results.push({
              key: `w:${l.id}:${w.id}`,
              kind: 'لغت',
              title: w.art && w.art !== '–' ? `${w.art} ${w.de}` : w.de,
              sub: `${w.fa} · ${l.title}`,
              action: () => {
                setState((p) => ({ ...p, activeLessonId: l.id }));
                setInspectedWord({ wordId: w.id, lessonId: l.id });
                setSearchOpen(false);
              },
            });
          }
        }
        for (const v of l.verbs || []) {
          if (v.infinitive.toLowerCase().includes(q) || v.fa.toLowerCase().includes(q)) {
            results.push({
              key: `v:${l.id}:${v.id}`,
              kind: 'فعل',
              title: v.infinitive,
              sub: `${v.fa} · ${l.title}`,
              action: () => {
                setState((p) => ({ ...p, activeLessonId: l.id }));
                setRoute('verbs');
                setSearchOpen(false);
              },
            });
          }
        }
        for (const g of l.grammar || []) {
          if (g.title.toLowerCase().includes(q) || g.explanation.toLowerCase().includes(q)) {
            results.push({
              key: `g:${l.id}:${g.id}`,
              kind: 'گرامر',
              title: g.title,
              sub: l.title,
              action: () => {
                handleOpenGrammar(g, l);
                setSearchOpen(false);
              },
            });
          }
        }
        for (const s of l.stories || []) {
          if (s.title.toLowerCase().includes(q)) {
            results.push({
              key: `s:${l.id}:${s.id}`,
              kind: 'داستان',
              title: s.title,
              sub: l.title,
              action: () => {
                setState((p) => ({ ...p, activeLessonId: l.id }));
                setReadingTabHint('story');
                setRoute('reading');
                setSearchOpen(false);
              },
            });
          }
        }
        for (const c of l.chats || []) {
          if (c.title.toLowerCase().includes(q)) {
            results.push({
              key: `c:${l.id}:${c.id}`,
              kind: 'چت',
              title: c.title,
              sub: l.title,
              action: () => {
                setState((p) => ({ ...p, activeLessonId: l.id }));
                setReadingTabHint('chat');
                setRoute('reading');
                setSearchOpen(false);
              },
            });
          }
        }
        if (results.length >= 20) break;
      }
    }

    for (const m of mergedGlobalMedia) {
      if (m.title.toLowerCase().includes(q)) {
        results.push({
          key: `m:${m.id}`,
          kind: 'رسانه',
          title: m.title,
          sub: `${m.kind} · سطح ${m.level}`,
          action: () => {
            setRoute('media');
            setSearchOpen(false);
          },
        });
      }
    }

    return results.slice(0, 24);
  }, [searchQuery, activeBook, mergedGlobalMedia]);

  const mobileNavItems = PRIMARY_NAV_ITEMS;
  const inBookContext = BOOK_CONTEXT_ROUTES.has(route) && Boolean(activeBook);

  const totalIndexedWordsCount = useMemo(() => {
    const seen = new Set<string>();
    for (const b of state.books) {
      for (const l of b.lessons) {
        for (const w of l.words || []) {
          seen.add(String(w.de || '').trim().toLowerCase());
        }
      }
    }
    const cloudCount = cloudBooks.reduce((s, cb) => s + (cb.wordCount || 0), 0);
    return Math.max(seen.size, cloudCount + seen.size);
  }, [state.books, cloudBooks]);

  return (
    <div className="min-h-dvh bg-[#f8f9fc] dark:bg-[#0b0f1c] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 pt-safe border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#0b0f1c]/90 backdrop-blur-md">
        <div
          className={`h-15 sm:h-16 mx-auto px-3 sm:px-6 flex items-center justify-between gap-2.5 sm:gap-5 lg:gap-8 ${
            route === 'admin' || route === 'wallet'
              ? 'max-w-[1680px]'
              : 'max-w-[1260px] 2xl:max-w-[1440px]'
          }`}
        >
          {/* Zone 1: Brand Wordmark (single text element) */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="font-de font-extrabold text-[17px] sm:text-[19px] text-slate-900 dark:text-white tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
          >
            JD Deutsch
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav className="hidden md:flex items-center md:gap-4 lg:gap-7 text-[13.5px] lg:text-[14px] font-medium">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const active =
                route === item.id || (item.id === 'library' && inBookContext);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'text-indigo-600 dark:text-indigo-400 font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute -bottom-[19px] inset-x-0 h-[2px] bg-indigo-600 dark:bg-indigo-400 rounded-full" />
                  )}
                </button>
              );
            })}
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1 ${
                  route === 'admin'
                    ? 'text-indigo-600 dark:text-indigo-400 font-bold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                مدیریت
                {route === 'admin' && (
                  <span className="absolute -bottom-[19px] inset-x-0 h-[2px] bg-indigo-600 dark:bg-indigo-400 rounded-full" />
                )}
              </button>
            )}
          </nav>

          {/* Zone 3: Primary Action (plus quiet theme & PWA install) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className={`md:hidden w-9 h-9 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  route === 'admin'
                    ? 'bg-indigo-600/15 text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
                aria-label="پنل مدیریت"
              >
                <ShieldCheck className="w-4 h-4" />
              </button>
            )}
            <PWAInstallButton />
            <button
              type="button"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  theme: prev.theme === 'dark' ? 'light' : 'dark',
                }))
              }
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 shrink-0 cursor-pointer transition-colors"
              aria-label="تغییر تم"
            >
              {state.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 sm:gap-2 h-9 px-3 sm:px-4 rounded-xl text-[12.5px] sm:text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {user ? (
                <span className="max-w-[84px] sm:max-w-[120px] truncate">
                  {user.displayName || user.email || 'حساب'}
                </span>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>ورود</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Focused Book Workspace Sub-Header Bar (shown ONLY inside a book) */}
      {inBookContext && activeBook && (
        <div className="border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#101627]">
          <div className="max-w-[1260px] mx-auto px-3 sm:px-6 pt-2.5 sm:pt-3 pb-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => handleNavigate('library')}
                  className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  کتابخانه
                </button>
                <span className="text-slate-300 dark:text-slate-700">/</span>
                <button
                  type="button"
                  onClick={() => setRoute('book')}
                  className="font-de text-[14.5px] sm:text-[15px] font-bold text-slate-900 dark:text-white truncate max-w-[160px] sm:max-w-[260px] cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  {activeBook.name}
                </button>
                <select
                  value={activeLesson?.id || ''}
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, activeLessonId: e.target.value }))
                  }
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-[12.5px] font-medium text-slate-800 dark:text-slate-100 max-w-[155px] sm:max-w-[220px] cursor-pointer"
                  aria-label="انتخاب درس"
                >
                  {activeBook.lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setAnalyzerTarget({
                      sentence: { id: `custom-${Date.now()}`, de: '', fa: '' },
                      sourceLabel: 'تحلیل جمله دلخواه',
                    })
                  }
                  className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12px] font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 whitespace-nowrap cursor-pointer"
                >
                  <SearchCheck className="w-3.5 h-3.5" />
                  تحلیل جمله
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  aria-label="جستجو در کتاب"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">جستجو</span>
                </button>
              </div>
            </div>

            <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0 -mb-px">
              {BOOK_TAB_ITEMS.map((t) => {
                const Icon = t.icon;
                const active = route === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleNavigate(t.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-[13px] whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-indigo-600 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400 font-bold'
                        : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {t.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Spacious Centered Main Content */}
      <main
        className={`flex-1 w-full mx-auto px-3 sm:px-6 py-5 sm:py-8 pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-10 lg:pb-12 ${
          route === 'admin' || route === 'wallet'
            ? 'max-w-[1680px]'
            : 'max-w-[1260px] 2xl:max-w-[1440px]'
        }`}
      >
        {user && isBlocked && !isAdmin && (
          <div className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3.5 flex items-start gap-3 text-rose-700 dark:text-rose-200">
            <Ban className="w-5 h-5 shrink-0 mt-0.5 text-rose-500" />
            <div className="text-[13px] leading-relaxed">
              <p className="font-bold">حساب کاربری شما موقتاً مسدود شده است.</p>
              {blockedReason && (
                <p className="mt-0.5 text-[12.5px] opacity-90">دلیل: {blockedReason}</p>
              )}
              <p className="mt-1 text-[12px] opacity-80">
                برای رفع مشکل و پیگیری حساب خود با پشتیبانی سایت تماس بگیرید.
              </p>
            </div>
          </div>
        )}
        {inModerationMode && moderationTarget && (
          <section className="mb-5 rounded-2xl border border-indigo-500/35 bg-indigo-500/8 dark:bg-[#131b35] p-3.5 sm:p-4 space-y-3 shadow-xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <BookCoverThumb
                  name={moderationTarget.meta.name}
                  level={moderationTarget.meta.level}
                  coverImage={moderationTarget.meta.coverImage}
                  coverColor={moderationTarget.meta.coverColor || '#3b5bdb'}
                  compact
                  className="w-12 h-14 rounded-xl shadow-xs"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10.5px] font-bold">
                      حالت بررسی مدیر
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10.5px] font-bold">
                      <bdi dir="ltr">{moderationTarget.meta.level}</bdi>
                    </span>
                    {moderationTarget.meta.reviewStatus === 'pending' && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10.5px] font-bold">
                        در انتظار تأیید
                      </span>
                    )}
                    {moderationTarget.meta.reviewStatus === 'rejected' && (
                      <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-700 dark:text-rose-300 text-[10.5px] font-bold">
                        رد شده
                      </span>
                    )}
                  </div>
                  <p className="font-de text-[15px] font-extrabold text-slate-900 dark:text-white truncate">
                    <bdi dir="auto">{moderationTarget.meta.name}</bdi>
                  </p>
                  <p className="text-[11.5px] text-slate-600 dark:text-slate-300 truncate">
                    نویسنده: <bdi dir="auto">{moderationTarget.meta.authorName || 'کاربر'}</bdi> · {moderationTarget.book.lessons.length} درس
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleExitModeration}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-[12px] font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1224] text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>بازگشت به پنل مدیریت</span>
                </button>

                <button
                  type="button"
                  disabled={moderationAiBusy}
                  onClick={() => void handleModerationAiReview()}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-[12px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
                >
                  {moderationAiBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>بررسی هوشمند</span>
                </button>

                <button
                  type="button"
                  disabled={moderationBusy}
                  onClick={() => void handleModerationDecision('approved')}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-xl text-[12px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>تأیید و انتشار</span>
                </button>

                <button
                  type="button"
                  disabled={moderationBusy}
                  onClick={() => void handleModerationDecision('rejected')}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-xl text-[12px] font-bold border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>رد</span>
                </button>

                <button
                  type="button"
                  disabled={moderationBusy}
                  onClick={() => setModerationDeleteConfirm(true)}
                  className="inline-flex items-center gap-1 h-9 px-2.5 rounded-xl text-[12px] font-bold border border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer disabled:opacity-50"
                  title="حذف فقط از کتابخانه عمومی"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">حذف از عمومی</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-indigo-500/20">
              <input
                type="text"
                value={moderationTarget.reviewNote}
                onChange={(e) =>
                  setModerationTarget((prev) =>
                    prev ? { ...prev, reviewNote: e.target.value } : null
                  )
                }
                placeholder="یادداشت بررسی (مثلاً دلیل رد یا پیام به نویسنده)..."
                className="flex-1 h-9 px-3 rounded-xl text-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1224] text-slate-900 dark:text-white"
              />
              {moderationTarget.aiReport && (
                <button
                  type="button"
                  onClick={() => setModerationAiOpen((v) => !v)}
                  className="h-9 px-3 inline-flex items-center justify-center gap-1.5 rounded-xl text-[11.5px] font-bold border border-indigo-500/30 bg-white dark:bg-[#0d1224] text-indigo-700 dark:text-indigo-300 cursor-pointer shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    امتیاز هوشمند: {moderationTarget.aiReport.score}/۱۰۰
                  </span>
                  {moderationAiOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>

            {moderationTarget.aiReport && moderationAiOpen && (
              <div className="rounded-xl bg-white dark:bg-[#0d1224] border border-slate-200 dark:border-slate-800 p-3 text-[12px] space-y-2">
                <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                  {moderationTarget.aiReport.summaryFa}
                </p>
                {moderationTarget.aiReport.flags.length > 0 && (
                  <div className="space-y-0.5">
                    <p className="font-bold text-rose-600 dark:text-rose-400">موارد هشدار:</p>
                    <ul className="list-disc pr-5 text-slate-600 dark:text-slate-300 space-y-0.5">
                      {moderationTarget.aiReport.flags.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {moderationTarget.aiReport.recommendations.length > 0 && (
                  <div className="space-y-0.5">
                    <p className="font-bold text-indigo-600 dark:text-indigo-400">پیشنهادها:</p>
                    <ul className="list-disc pr-5 text-slate-600 dark:text-slate-300 space-y-0.5">
                      {moderationTarget.aiReport.recommendations.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {booting && state.books.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-12 text-center text-[14.5px] text-slate-500">
            در حال بارگذاری داده‌های آموزشی...
          </div>
        ) : (
          <>
            {route === 'home' && (
              <HomeView
                books={state.books}
                cloudBooks={cloudBooks}
                totalWordsIndexed={totalIndexedWordsCount}
                isSignedIn={Boolean(user)}
                onNavigate={handleNavigate}
                onSearchDictionary={(q) => {
                  setDictQueryHint(q);
                  handleNavigate('dictionary');
                }}
                onOpenBook={(bookId) => handleOpenBookWorkspace(bookId, undefined, 'book')}
                onOpenCloudBook={handleOpenCloudBook}
                onOpenAuth={() => setAuthModalOpen(true)}
              />
            )}

            {route === 'overview' && (
              <UserDashboardView
                state={state}
                cloudBooks={cloudBooks}
                user={user}
                isAdmin={isAdmin}
                hasActiveSubscription={hasActiveSubscription}
                subscriptionPlanName={subscriptionInfo?.planName}
                subscriptionExpiresAt={subscriptionInfo?.expiresAt}
                totalXp={totalXp}
                dailyStreak={dailyStreak}
                reviewedToday={reviewedToday}
                onNavigate={handleNavigate}
                onOpenBook={(bId, lId, sub) => handleOpenBookWorkspace(bId, lId, sub || 'book')}
                onCreateBook={() => {
                  if (!isAdmin && !hasActiveSubscription) {
                    setSubModal({
                      mode: 'subscription',
                      reason: 'ساخت کتاب شخصی جدید مخصوص مشترکین ویژه JD Deutsch است.',
                    });
                    return;
                  }
                  setLibraryTabHint('mine');
                  setLibraryBookIdHint(null);
                  setLibraryAddBookHint(true);
                  handleNavigate('library');
                }}
                onOpenSubscription={() =>
                  setSubModal({
                    mode: 'subscription',
                    reason: 'مدیریت و ارتقای اشتراک ویژه JD Deutsch',
                  })
                }
                onOpenAuth={() => setAuthModalOpen(true)}
              />
            )}

            {route === 'library' && (
              <LibraryShelfView
                books={state.books}
                cloudBooks={cloudBooks}
                cloudHasMore={cloudHasMore}
                cloudLoading={cloudLoading}
                isAdmin={isAdmin}
                hasActiveSubscription={hasActiveSubscription}
                initialTab={libraryTabHint}
                initialShowAddBook={libraryAddBookHint}
                onClearInitialHints={() => {
                  setLibraryTabHint(undefined);
                  setLibraryBookIdHint(null);
                  setLibraryAddBookHint(false);
                }}
                onOpenLocalBook={(bookId) => handleOpenBookWorkspace(bookId, undefined, 'book')}
                onOpenCloudBook={handleOpenCloudBook}
                onAddBook={handleAddBook}
                onOpenJsonStudio={() => handleNavigate('json')}
                onLoadMoreCloud={() => void handleLoadMoreCloud()}
                onRequireSubscription={(reason) =>
                  setSubModal({ mode: 'subscription', reason })
                }
                onDeletePublicBook={isAdmin ? handleDeletePublicBookFromShelf : undefined}
              />
            )}

            {route === 'dictionary' && (
              <DictionaryView
                books={state.books}
                initialQuery={dictQueryHint}
                onAddWordToBook={handleAddWordToBook}
                onBookmark={(item) => setPendingBookmark(item)}
                onNotify={showToast}
              />
            )}

            {route === 'book' && activeBook && (
              <BookWorkspaceView
                book={activeBook}
                activeLessonId={activeLesson?.id || null}
                cloudBooks={cloudBooks}
                isAdmin={isAdmin}
                userUid={user?.uid || null}
                userDisplayName={user?.displayName || user?.email?.split('@')[0] || 'کاربر'}
                canDeleteBook={inModerationMode ? false : state.books.length > 1}
                onBack={() =>
                  inModerationMode ? handleExitModeration() : handleNavigate('library')
                }
                onEnterLesson={(lessonId, subRoute) => {
                  if (inModerationMode) {
                    setModerationLessonId(lessonId);
                  } else {
                    setState((prev) => ({ ...prev, activeLessonId: lessonId }));
                  }
                  handleNavigate(subRoute);
                }}
                onUpdateBook={handleUpdateBook}
                onDeleteBook={handleDeleteBook}
                onAddLesson={handleAddLesson}
                onRenameLesson={handleRenameLesson}
                onDeleteLesson={handleDeleteLesson}
                onPublishBook={handlePublishBookToCloud}
                onRequireSignIn={() => setAuthModalOpen(true)}
                onNotify={showToast}
              />
            )}

              {route === 'words' && (
                <WordsView
                  book={activeBook}
                  lesson={activeLesson}
                  folders={state.folders}
                  settings={state.settings}
                  onInspectWord={(w, l) => setInspectedWord({ wordId: w.id, lessonId: l.id })}
                  onToggleMark={handleToggleMarkWord}
                  onAddWord={handleAddWord}
                  onBookmark={(item) => setPendingBookmark(item)}
                  onAddItemsToFolder={handleAddItemsToFolder}
                  onCreateFolder={handleCreateFolder}
                  onAnalyze={(sentence, sourceLabel) =>
                    setAnalyzerTarget({ sentence, sourceLabel })
                  }
                  onOpenCompleteLesson={() => setCompleteLessonOpen(true)}
                />
              )}

              {route === 'flashcards' && (
                <FlashcardsView
                  book={activeBook}
                  lesson={activeLesson}
                  folders={state.folders}
                  settings={state.settings}
                  initialMode={flashModeHint}
                  onRateWord={handleRateWord}
                  onAnalyze={(sentence, sourceLabel) =>
                    setAnalyzerTarget({ sentence, sourceLabel })
                  }
                  onCreateFolder={handleCreateFolder}
                  onBookmark={(item) => setPendingBookmark(item)}
                  onToggleMark={handleToggleMarkWord}
                />
              )}

              {route === 'practice' && (
                <PracticeView
                  book={activeBook}
                  lesson={activeLesson}
                  books={state.books}
                  initialTab={practiceTabHint}
                  onClearInitialTab={() => setPracticeTabHint(undefined)}
                  onAwardXp={awardXp}
                  onRateWord={handleRateWord}
                  onSaveStageProgress={(stageId, entry) => {
                    if (user?.emailVerified) {
                      void saveDuolingoStageCloud(stageId, entry).catch(() => {});
                    }
                  }}
                  onSaveBookOrder={(bookOrder) => {
                    if (user?.emailVerified) {
                      void saveDuolingoBookOrderCloud(bookOrder).catch(() => {});
                    }
                  }}
                />
              )}

              {route === 'reading' && (
                <ReadingView
                  book={activeBook}
                  lesson={activeLesson}
                  initialTab={readingTabHint}
                  onAnalyze={(sentence, sourceLabel) =>
                    setAnalyzerTarget({ sentence, sourceLabel })
                  }
                  onOpenWord={(w, l) => setInspectedWord({ wordId: w.id, lessonId: l.id })}
                  onOpenGrammar={handleOpenGrammar}
                  onBookmark={(item) => setPendingBookmark(item)}
                  onToggleSentenceMark={handleToggleSentenceMark}
                  onAddStory={handleAddStory}
                  onAddChat={handleAddChat}
                  onAddDialogue={handleAddDialogue}
                  onAddLetter={handleAddLetter}
                  aiStyle={state.settings?.aiStyle}
                />
              )}

              {route === 'grammar' && (
                <GrammarView
                  book={activeBook}
                  lesson={activeLesson}
                  grammarSeen={state.grammarSeen}
                  focusedGrammarId={focusedGrammarId}
                  onClearFocus={() => setFocusedGrammarId(null)}
                  onToggleSeen={handleToggleGrammarSeen}
                  onAnalyze={(sentence, sourceLabel) =>
                    setAnalyzerTarget({ sentence, sourceLabel })
                  }
                  onOpenWord={(w, l) => setInspectedWord({ wordId: w.id, lessonId: l.id })}
                  onBookmark={(item) => setPendingBookmark(item)}
                  onAddGrammar={handleAddGrammarItems}
                  onDeleteGrammar={handleDeleteGrammarItem}
                  aiStyle={state.settings?.aiStyle}
                />
              )}

              {route === 'verbs' && (
                <VerbsView
                  book={activeBook}
                  lesson={activeLesson}
                  onAnalyze={(sentence, sourceLabel) =>
                    setAnalyzerTarget({ sentence, sourceLabel })
                  }
                  onOpenWord={(w, l) => setInspectedWord({ wordId: w.id, lessonId: l.id })}
                  onBookmark={(item) => setPendingBookmark(item)}
                />
              )}

              {route === 'quiz' && (
                <QuizView
                  book={activeBook}
                  lesson={activeLesson}
                  quizHistory={state.quizHistory}
                  onRecordResult={handleRecordQuiz}
                />
              )}

              {route === 'lesson-media' && (
                <LessonMediaView
                  book={activeBook}
                  lesson={activeLesson}
                  onAddVideo={handleAddLessonVideo}
                  onUpdateVideo={handleUpdateLessonVideo}
                  onDeleteVideo={handleDeleteLessonVideo}
                  onAddAudio={handleAddLessonAudio}
                  onUpdateAudio={handleUpdateLessonAudio}
                  onDeleteAudio={handleDeleteLessonAudio}
                  onAnalyze={(sentence, sourceLabel) =>
                    setAnalyzerTarget({ sentence, sourceLabel })
                  }
                />
              )}

              {route === 'media' && (
                <MediaHubView
                  lesson={activeLesson}
                  globalMedia={mergedGlobalMedia}
                  playlists={state.playlists}
                  onAddGlobalMedia={handleAddGlobalMedia}
                  onUpdateGlobalMedia={handleUpdateGlobalMedia}
                  onDeleteGlobalMedia={handleDeleteGlobalMedia}
                  onCreatePlaylist={handleCreatePlaylist}
                  onDeletePlaylist={handleDeletePlaylist}
                  onAddToPlaylist={handleAddToPlaylist}
                  onRemoveFromPlaylist={handleRemoveFromPlaylist}
                  onReorderPlaylist={handleReorderPlaylist}
                  onAnalyze={(sentence, sourceLabel) =>
                    setAnalyzerTarget({ sentence, sourceLabel })
                  }
                />
              )}

              {route === 'saved' && (
                <SavedFoldersView
                  book={activeBook}
                  lesson={activeLesson}
                  folders={state.folders}
                  onCreateFolder={handleCreateFolder}
                  onUpdateFolder={handleUpdateFolder}
                  onDeleteFolder={handleDeleteFolder}
                  onDuplicateFolder={handleDuplicateFolder}
                  onImportFolder={handleImportFolder}
                  onRemoveItem={handleRemoveBookmark}
                  onRemoveItemsBulk={handleRemoveFolderItemsBulk}
                  onMoveItems={handleMoveFolderItems}
                  onAddItemsToFolder={handleAddItemsToFolder}
                  onPracticeFolder={(fid) =>
                    handleNavigate('flashcards', { flashMode: `folder:${fid}` })
                  }
                  onInspectWord={(w, l) => setInspectedWord({ wordId: w.id, lessonId: l.id })}
                  onAnalyze={(sentence, sourceLabel) =>
                    setAnalyzerTarget({ sentence, sourceLabel })
                  }
                />
              )}

              {route === 'json' && (
                <JsonStudioView
                  state={state}
                  activeBook={activeBook}
                  isAdmin={isAdmin}
                  onImportBook={handleImportBook}
                  onResetDefault={handleResetDefault}
                  onToggleTheme={() =>
                    setState((prev) => ({
                      ...prev,
                      theme: prev.theme === 'dark' ? 'light' : 'dark',
                    }))
                  }
                />
              )}

              {route === 'ai' && (
                <AiTutorView
                  book={activeBook}
                  lesson={activeLesson}
                  settings={state.settings || DEFAULT_SETTINGS}
                  onOpenSettings={() => handleNavigate('settings')}
                  onApplyLessonCompletion={handleApplyLessonCompletion}
                  onAddGrammarItems={handleAddGrammarItems}
                  onAddReadingEntry={handleAddReadingEntry}
                />
              )}

              {route === 'admin' && (
                <AdminView
                  userUid={user?.uid || ''}
                  userDisplayName={user?.displayName || user?.email?.split('@')[0] || 'مدیر'}
                  isAdmin={isAdmin}
                  localBooks={state.books}
                  onNotify={showToast}
                  onCatalogChanged={() => {
                    void refreshCloudCatalog();
                    void refreshSubscription();
                  }}
                  onOpenBookForModeration={handleOpenBookForModeration}
                />
              )}

              {route === 'wallet' && (
                <CreatorWalletView
                  userUid={user?.uid || null}
                  onRequireSignIn={() => setAuthModalOpen(true)}
                  onNotify={showToast}
                />
              )}

              {route === 'settings' && (
                <SettingsView
                  theme={state.theme}
                  settings={state.settings || DEFAULT_SETTINGS}
                  onToggleTheme={(next) => setState((prev) => ({ ...prev, theme: next }))}
                  onUpdateSettings={handleUpdateSettings}
                  onResetSettings={handleResetSettings}
                  onOpenJsonStudio={() => handleNavigate('json')}
                />
              )}
            </>
          )}
      </main>

      {/* Compact Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 pb-safe border-t border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#0b0f1c]/95 backdrop-blur-md">
        <div className="h-16 grid grid-cols-5">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 px-0.5 min-w-0 text-[10px] sm:text-[10.5px] font-semibold cursor-pointer transition-colors ${
                  active
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-[19px] h-[19px] shrink-0" />
                <span className="truncate max-w-full leading-tight">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Account / Google Sign-In Modal */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
          onClick={() => setAuthModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-5 sm:p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-extrabold text-slate-900 dark:text-white">
                {user ? 'حساب کاربری شما' : 'ورود به JD Deutsch'}
              </h2>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {user ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0d1224] border border-slate-200 dark:border-slate-800">
                  <span className="w-11 h-11 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0">
                    {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-bold text-slate-900 dark:text-white truncate">
                      {user.displayName || 'کاربر JD Deutsch'}
                    </p>
                    <p dir="ltr" className="text-[12px] text-slate-500 truncate text-right">
                      {user.email}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-center">
                  <div className="rounded-xl bg-slate-50 dark:bg-[#0d1224] border border-slate-200 dark:border-slate-800 p-3">
                    <p className="font-mono-num text-[20px] font-extrabold text-indigo-600 dark:text-indigo-400">
                      {totalXp}
                    </p>
                    <p className="text-[11.5px] text-slate-500">امتیاز XP</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-[#0d1224] border border-slate-200 dark:border-slate-800 p-3">
                    <p className="font-mono-num text-[20px] font-extrabold text-amber-500">
                      {dailyStreak}
                    </p>
                    <p className="text-[11.5px] text-slate-500">روز متوالی</p>
                  </div>
                </div>
                {/* Subscription status badge */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                      <Crown
                        className={`w-4 h-4 shrink-0 ${
                          isAdmin || hasActiveSubscription ? 'text-amber-500' : 'text-slate-400'
                        }`}
                      />
                      {isAdmin
                        ? 'مدیر کل سایت'
                        : hasActiveSubscription
                        ? 'اشتراک ویژه فعال'
                        : 'کاربر رایگان'}
                    </p>
                    {!isAdmin && hasActiveSubscription && subscriptionInfo?.expiresAt ? (
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                        اعتبار تا {new Date(subscriptionInfo.expiresAt).toLocaleDateString('fa-IR')}
                      </p>
                    ) : !isAdmin ? (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        دسترسی آزاد به کتاب‌های رایگان عمومی
                      </p>
                    ) : null}
                  </div>
                  {!isAdmin && !hasActiveSubscription && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthModalOpen(false);
                        setSubModal({
                          mode: 'subscription',
                          reason: 'با اشتراک ویژه به تمام کتاب‌های رسمی و ساخت کتاب شخصی دسترسی خواهید داشت.',
                        });
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 whitespace-nowrap cursor-pointer shrink-0"
                    >
                      درخواست اشتراک
                    </button>
                  )}
                </div>

                {hasCreatorWallet && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalOpen(false);
                      handleNavigate('wallet');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-[13px] font-bold border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                  >
                    <Wallet className="w-4 h-4" />
                    کیف پول و فروش کتاب‌ها
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalOpen(false);
                      handleNavigate('admin');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    ورود به پنل مدیریت جامع
                  </button>
                )}
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={async () => {
                    await logOut();
                    setAuthModalOpen(false);
                    showToast('با موفقیت خارج شدید.');
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-[13px] font-semibold border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  خروج از حساب
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  با ورود از طریق حساب گوگل، تمام پیشرفت فلش‌کارت‌ها (SRS)، پوشه‌ها، پلی‌لیست‌ها و تاریخچه آزمون‌های شما روی تمام دستگاه‌ها همگام‌سازی می‌شود.
                </p>
                {authError && (
                  <p className="text-[12.5px] text-rose-600 dark:text-rose-400 bg-rose-500/10 rounded-xl px-3 py-2">
                    {authError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={async () => {
                    clearAuthError();
                    const u = await signInGoogle();
                    if (u) {
                      setAuthModalOpen(false);
                      showToast(`خوش آمدید، ${u.displayName || 'دوست عزیز'}!`);
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-[13.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" />
                  {authBusy ? 'در حال ورود...' : 'ورود سریع با حساب Google'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sentence Analyzer Drawer */}
      <SentenceAnalyzerDrawer
        sentence={analyzerTarget?.sentence || null}
        sourceLabel={analyzerTarget?.sourceLabel}
        book={activeBook}
        lesson={activeLesson}
        onClose={() => setAnalyzerTarget(null)}
        onOpenGrammar={handleOpenGrammar}
        onBookmark={(item) => setPendingBookmark(item)}
        onAnalyzeSentence={(s, label) => setAnalyzerTarget({ sentence: s, sourceLabel: label })}
        aiAutoAnalyze={Boolean(state.settings?.aiAutoAnalyzeSentences)}
        onLookupWord={(tok) => {
          const cleaned = cleanToken(tok);
          const hit = findWordAnywhere(cleaned, activeBook, activeLesson);
          if (hit) {
            setAnalyzerTarget(null);
            setInspectedWord({ wordId: hit.word.id, lessonId: hit.lesson.id });
          } else {
            showToast(`«${cleaned}» در لغات این کتاب ثبت نشده است.`);
          }
        }}
      />

      {/* Word Inspector Drawer */}
      <WordInspectorDrawer
        word={liveInspectedWord?.word || null}
        book={activeBook}
        lesson={liveInspectedWord?.lesson || null}
        onClose={() => setInspectedWord(null)}
        onToggleMark={handleToggleMarkWord}
        onDeleteWord={handleDeleteWord}
        onUpdateWord={handleUpdateWord}
        onUpdateWordAudio={(wordId, lessonId, audioUrl) => {
          updateLesson(lessonId, (l) => ({
            ...l,
            words: l.words.map((w) => (w.id === wordId ? { ...w, audioUrl } : w)),
          }));
          showToast(audioUrl ? 'لینک صوتی ذخیره شد.' : 'لینک صوتی حذف شد.');
        }}
        onBookmark={(item) => setPendingBookmark(item)}
        onAnalyze={(sentence, sourceLabel) => setAnalyzerTarget({ sentence, sourceLabel })}
        onOpenWord={(w, l) => setInspectedWord({ wordId: w.id, lessonId: l.id })}
      />

      {/* Admin Moderation Delete Public Catalog Confirmation Modal */}
      {moderationDeleteConfirm && moderationTarget && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
          onClick={() => !moderationBusy && setModerationDeleteConfirm(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <BookCoverThumb
                name={moderationTarget.meta.name}
                level={moderationTarget.meta.level}
                coverImage={moderationTarget.meta.coverImage}
                coverColor={moderationTarget.meta.coverColor || '#3b5bdb'}
                compact
                className="w-14 h-16 rounded-xl"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="text-[15.5px] font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>حذف از کتابخانه عمومی</span>
                </h3>
                <p className="font-de text-[13.5px] font-bold text-slate-800 dark:text-slate-100 truncate">
                  <bdi dir="auto">{moderationTarget.meta.name}</bdi>
                </p>
                <p className="text-[12px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  این کتاب <strong>فقط از کتابخانه عمومی</strong> حذف می‌شود. نسخه شخصی و خصوصی نویسنده در کتابخانه خودش کاملاً سالم باقی می‌ماند.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={moderationBusy}
                onClick={() => setModerationDeleteConfirm(false)}
                className="px-4 py-2 rounded-xl text-[12.5px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={moderationBusy}
                onClick={() => void handleModerationDeletePublic()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
              >
                {moderationBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>بله، از عمومی حذف شود</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Book & Lesson Library Modal */}
      <BookLibraryModal
        open={libraryOpen}
        books={state.books}
        activeBookId={activeBook?.id || null}
        activeLessonId={activeLesson?.id || null}
        onClose={() => setLibraryOpen(false)}
        onSelect={(bId, lId) => {
          setModerationTarget(null);
          setModerationLessonId(null);
          setState((prev) => ({ ...prev, activeBookId: bId, activeLessonId: lId }));
          setRoute('overview');
        }}
        onAddBook={handleAddBook}
        onDeleteBook={handleDeleteBook}
        onAddLesson={handleAddLesson}
        onDeleteLesson={handleDeleteLesson}
        onOpenJsonStudio={() => handleNavigate('json')}
      />

      {/* Folder Picker Modal */}
      {pendingBookmark && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px]"
          onClick={() => setPendingBookmark(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-4 sm:p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-slate-100">
                ذخیره در پوشه
              </h3>
              <button
                type="button"
                onClick={() => setPendingBookmark(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p
              dir="ltr"
              className="font-de text-[14px] text-slate-700 dark:text-slate-300 bg-[#F7F8FA] dark:bg-[#0B0F17] rounded-lg px-3 py-2 text-left truncate"
            >
              {pendingBookmark.de}
            </p>
            <div className="space-y-1.5 max-h-52 overflow-y-auto">
              {state.folders
                .filter((f) => {
                  if (!f.section) return activeFolderSection === 'saved' || f.items.length === 0;
                  if (f.section !== activeFolderSection) return false;
                  if (activeFolderSection === 'words') {
                    if (f.bookId && activeBook?.id && f.bookId !== activeBook.id) return false;
                    if (f.lessonId && activeLesson?.id && f.lessonId !== activeLesson.id) return false;
                  }
                  return true;
                })
                .map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleSaveToFolder(f.id)}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-[#232C3F] hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-[13.5px] font-medium text-slate-800 dark:text-slate-100">
                    <Folder className="w-4 h-4" style={{ color: f.color }} />
                    {f.name}
                  </span>
                  <span className="font-mono-num text-[11.5px] text-slate-400">
                    {f.items.length}
                  </span>
                </button>
              ))}
            </div>

            <form
              onSubmit={handleCreateAndSaveToFolder}
              className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <p className="text-[12px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <FolderPlus className="w-3.5 h-3.5 text-indigo-500" />
                ساخت پوشه جدید و ذخیره در آن
              </p>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <input
                  type="text"
                  value={quickFolderName}
                  onChange={(e) => setQuickFolderName(e.target.value)}
                  placeholder="نام پوشه جدید (مثل لغات سفر)"
                  className="w-full sm:flex-1 min-w-0 h-9 px-3 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/35"
                />
                <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
                  <ColorSwatchPicker
                    value={quickFolderColor}
                    onChange={setQuickFolderColor}
                    colors={QUICK_FOLDER_COLORS}
                    label="رنگ پوشه"
                  />
                  <button
                    type="submit"
                    disabled={!quickFolderName.trim()}
                    className="inline-flex items-center gap-1 h-9 px-3.5 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white whitespace-nowrap shrink-0 disabled:opacity-45 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    ذخیره
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Global Search Modal (Cmd/Ctrl + K) */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-[65] flex items-start justify-center pt-12 sm:pt-20 p-3 sm:p-4 bg-slate-950/55 backdrop-blur-xs"
          onClick={() => setSearchOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-xl max-h-[82dvh] flex flex-col rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <Search className="w-4.5 h-4.5 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی لغت، فعل، گرامر، داستان، چت یا فیلم..."
                className="flex-1 bg-transparent text-[14px] text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {!searchQuery.trim() ? (
                <p className="text-[13px] text-slate-500 text-center py-8">
                  برای جستجوی سریع در کل درس، کتاب و رسانه عبارت مورد نظر را تایپ کنید.
                </p>
              ) : searchResults.length === 0 ? (
                <p className="text-[13px] text-slate-500 text-center py-8">
                  نتیجه‌ای پیدا نشد.
                </p>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={res.key}
                    type="button"
                    onClick={res.action}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-right cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-de text-[14px] font-bold text-slate-900 dark:text-white truncate">
                        {res.title}
                      </p>
                      <p className="text-[12px] text-slate-500 truncate">{res.sub}</p>
                    </div>
                    <span className="text-[11.5px] font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">
                      {res.kind}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subscription & Paid Book Request Modal */}
      <SubscriptionModal
        open={Boolean(subModal)}
        mode={subModal?.mode || 'subscription'}
        reason={subModal?.reason}
        paidBookName={subModal?.paidBook?.name}
        paidBookPrice={subModal?.paidBook?.priceToman}
        paidBookAuthor={subModal?.paidBook?.authorName}
        userUid={user?.uid || null}
        userEmail={user?.email || null}
        userDisplayName={user?.displayName || null}
        onClose={() => setSubModal(null)}
        onRequireSignIn={() => {
          setSubModal(null);
          setAuthModalOpen(true);
        }}
        onNotify={showToast}
      />

      {/* AI Complete Lesson / Book Modal (Lektion 13/2 schema) */}
      <CompleteLessonModal
        open={completeLessonOpen}
        book={activeBook}
        lesson={activeLesson}
        onClose={() => setCompleteLessonOpen(false)}
        onApply={(lessonId, updater) => {
          updateLesson(lessonId, updater);
          // Privately sync created personal book to owner's Firestore account
          if (user?.emailVerified && activeBook?.source === 'created') {
            setTimeout(() => {
              const latest = stateRef.current.books.find((b) => b.id === activeBook.id);
              if (latest) void savePersonalBookCloud(user.uid, latest).catch(() => {});
            }, 300);
          }
        }}
        onNotify={showToast}
      />

      {/* Floating Scroll-to-Top Button (works across all long pages) */}
      <ScrollToTopButton />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 left-1/2 -translate-x-1/2 z-[80] max-w-[calc(100vw-2rem)] px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[13px] font-bold shadow-xl text-center leading-snug break-words">
          {toast}
        </div>
      )}
    </div>
  );
}
