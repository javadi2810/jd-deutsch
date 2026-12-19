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
} from 'lucide-react';
import type {
  ActiveRoute,
  AppState,
  BookAccessTier,
  BookData,
  ChatItem,
  GlobalMediaItem,
  GrammarItem,
  LessonData,
  MediaPlaylistItem,
  QuizHistoryEntry,
  SavedBookmarkItem,
  SentenceObj,
  StoryItem,
  UserSettings,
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
  deleteUserFolderCloud,
  deleteUserPlaylistCloud,
  deletePersonalBookCloud,
  fetchCatalogBookWithLessons,
  listCatalogBooks,
  listCatalogMedia,
  loadPersonalBooksCloud,
  loadUserCloudBundle,
  publishBookToCatalog,
  savePersonalBookCloud,
  saveUserCloudState,
  saveUserFolderCloud,
  saveUserPlaylistCloud,
  saveUserQuizCloud,
  saveWordSrsCloud,
  type CatalogBookMeta,
} from '@/lib/cloudCatalog';
import { useFirebaseAuth } from './FirebaseProvider';
import { OverviewView } from './OverviewView';
import { LibraryView } from './LibraryView';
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
import { SettingsView } from './SettingsView';
import { SentenceAnalyzerDrawer } from './SentenceAnalyzerDrawer';
import { WordInspectorDrawer } from './WordInspectorDrawer';
import { BookLibraryModal } from './BookLibraryModal';
import { SubscriptionModal } from './SubscriptionModal';
import { AiTutorView } from './AiTutorView';
import { CompleteLessonModal } from './CompleteLessonModal';
import { PWAInstallButton } from './PWAInstallButton';

const BASE_NAV_ITEMS: Array<{
  id: ActiveRoute;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'داشبورد', shortLabel: 'خانه', icon: LayoutGrid },
  { id: 'library', label: 'کتابخانه و درس‌ها', shortLabel: 'کتابخانه', icon: Library },
  { id: 'words', label: 'لغات درس', shortLabel: 'لغات', icon: Languages },
  { id: 'flashcards', label: 'فلش‌کارت SRS', shortLabel: 'کارت', icon: Layers },
  { id: 'practice', label: 'آزمایشگاه تمرین', shortLabel: 'تمرین', icon: Zap },
  { id: 'reading', label: 'متون و چت‌ها', shortLabel: 'متون', icon: BookOpen },
  { id: 'grammar', label: 'گرامر', shortLabel: 'گرامر', icon: GraduationCap },
  { id: 'verbs', label: 'افعال و صرف', shortLabel: 'افعال', icon: Sparkles },
  { id: 'quiz', label: 'آزمون و تمرین', shortLabel: 'آزمون', icon: ClipboardCheck },
  { id: 'media', label: 'فیلم، سریال و صوت', shortLabel: 'رسانه', icon: Film },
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

  const [route, setRoute] = useState<ActiveRoute>('overview');
  const [navHistory, setNavHistory] = useState<ActiveRoute[]>([]);
  const [readingTabHint, setReadingTabHint] = useState<string | undefined>(undefined);
  const [flashModeHint, setFlashModeHint] = useState<string | undefined>(undefined);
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

  const activeBook = useMemo<BookData | null>(() => {
    return (
      state.books.find((b) => b.id === state.activeBookId) ||
      state.books[0] ||
      null
    );
  }, [state.books, state.activeBookId]);

  const activeLesson = useMemo<LessonData | null>(() => {
    if (!activeBook) return null;
    return (
      activeBook.lessons.find((l) => l.id === state.activeLessonId) ||
      activeBook.lessons[0] ||
      null
    );
  }, [activeBook, state.activeLessonId]);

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
    options?: { readingTab?: string; flashMode?: string }
  ) => {
    if (options?.readingTab !== undefined) setReadingTabHint(options.readingTab);
    if (options?.flashMode !== undefined) setFlashModeHint(options.flashMode);
    if (next !== route) {
      setNavHistory((prev) => [...prev.slice(-15), route]);
      setRoute(next);
    }
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoBack = () => {
    if (navHistory.length > 0) {
      const prevRoute = navHistory[navHistory.length - 1];
      setNavHistory((prev) => prev.slice(0, -1));
      setRoute(prevRoute);
    } else {
      setRoute('overview');
    }
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCloudBook = async (meta: CatalogBookMeta) => {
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
    setRoute('overview');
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
    rating: 'bad' | 'medium' | 'good'
  ) => {
    const current = stateRef.current;
    const bId = current.activeBookId || current.books[0]?.id || '';
    const book = current.books.find((b) => b.id === bId);
    const lesson = book?.lessons.find((l) => l.id === lessonId);
    const target = lesson?.words.find((w) => w.id === wordId);
    const updatedWord: WordItem | null = target ? applySrsRating(target, rating) : null;

    updateLesson(lessonId, (l) => ({
      ...l,
      words: l.words.map((w) => (w.id === wordId ? applySrsRating(w, rating) : w)),
    }));
    awardXp(rating === 'good' ? 15 : rating === 'medium' ? 10 : 5, true);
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

  const handleCreateFolder = (name: string, color: string) => {
    const newFolder = { id: uid(), name: name.trim() || 'پوشه جدید', color, items: [] };
    setState((prev) => ({ ...prev, folders: [...prev.folders, newFolder] }));
    if (user?.emailVerified) {
      void saveUserFolderCloud(user.uid, newFolder).catch(() => {});
    }
    showToast(`پوشه «${newFolder.name}» ساخته شد.`);
    return newFolder.id;
  };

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
    extra?: { category?: string; author?: string; coverColor?: string }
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
    opts: { category: string; accessTier: BookAccessTier; priceToman: number; isOfficial: boolean }
  ) => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('برای انتشار کتاب در مارکت‌پلیس ابتدا وارد حساب خود شوید.');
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
    try {
      const meta = await publishBookToCatalog(book, user.uid, {
        category: opts.category || book.category || 'کتاب درسی',
        authorName: user.displayName || user.email?.split('@')[0] || 'کاربر JD Deutsch',
        accessTier: opts.accessTier,
        priceToman: opts.accessTier === 'paid' ? Math.max(0, Math.round(opts.priceToman || 0)) : 0,
        isOfficial: isAdmin ? Boolean(opts.isOfficial) : false,
        isPublished: true,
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
      showToast(`کتاب «${book.name}» با موفقیت در کاتالوگ عمومی منتشر شد.`);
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

  const mobileNavItems = [
    navItems[0],
    navItems[1],
    navItems[3],
    navItems.find((i) => i.id === 'media') || navItems[4],
    navItems.find((i) => i.id === 'settings') || navItems[navItems.length - 1],
  ];

  const navBadges: Partial<Record<ActiveRoute, number>> = {
    library: state.books.length + cloudBooks.length,
    words: activeLesson?.words?.length || 0,
    flashcards: dueCount,
    reading:
      (activeLesson?.stories?.length || 0) +
      (activeLesson?.dialogues?.length || 0) +
      (activeLesson?.chats?.length || 0) +
      (activeLesson?.letters?.length || 0),
    grammar: activeLesson?.grammar?.length || 0,
    verbs: activeLesson?.verbs?.length || 0,
    quiz: (activeLesson?.exercises?.length || 0) + (activeLesson?.quiz?.questions?.length || 0),
    media: mergedGlobalMedia.length,
    saved: state.folders.reduce((acc, f) => acc + f.items.length, 0),
  };

  return (
    <div className="min-h-screen bg-[#f4f5fa] dark:bg-[#0c1021] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Clean Top Bar */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#10162b]/90 backdrop-blur-md">
        <div className="h-full max-w-[1460px] mx-auto px-2.5 sm:px-4 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand wordmark + Lesson picker */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => handleNavigate('overview')}
              className="flex items-center gap-2.5 shrink-0 whitespace-nowrap cursor-pointer"
            >
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-de font-extrabold text-[13.5px] flex items-center justify-center shadow-md shadow-indigo-900/30">
                JD
              </span>
              <span className="hidden sm:inline font-de font-extrabold text-[16px] text-slate-900 dark:text-white tracking-tight">
                JD Deutsch
              </span>
            </button>

            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>

            <button
              type="button"
              onClick={() => setLibraryOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-semibold border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161e36] text-slate-800 dark:text-slate-100 hover:border-indigo-400/50 min-w-0 max-w-[180px] sm:max-w-[260px] whitespace-nowrap cursor-pointer transition-colors"
              title="تغییر کتاب یا درس"
            >
              <span className="font-de truncate">
                {activeLesson ? activeLesson.title : booting ? 'بارگذاری...' : 'انتخاب درس'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setAnalyzerTarget({
                  sentence: { id: `custom-${Date.now()}`, de: '', fa: '' },
                  sourceLabel: 'تحلیل جمله دلخواه',
                })
              }
              className="hidden sm:inline-flex items-center gap-1.5 h-9.5 px-3 rounded-xl text-[12.5px] font-semibold border border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20 whitespace-nowrap cursor-pointer transition-colors"
              title="تحلیل هوشمند جمله آلمانی"
            >
              <SearchCheck className="w-4 h-4" />
              <span className="hidden lg:inline">تحلیل جمله</span>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 h-9.5 px-3 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161e36] text-slate-600 dark:text-slate-300 hover:border-indigo-400/40 whitespace-nowrap cursor-pointer transition-colors"
              aria-label="جستجوی سریع"
            >
              <Search className="w-4 h-4" />
              <span className="hidden md:inline">جستجو</span>
              <kbd className="hidden md:inline font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-500">
                ⌘K
              </kbd>
            </button>

            <PWAInstallButton />

            <button
              type="button"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  theme: prev.theme === 'dark' ? 'light' : 'dark',
                }))
              }
              className="w-9.5 h-9.5 rounded-xl flex items-center justify-center border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161e36] text-slate-600 dark:text-slate-300 hover:text-amber-400 shrink-0 cursor-pointer transition-colors"
              aria-label="تغییر تم"
            >
              {state.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Auth Button */}
            {user ? (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-2 h-9.5 px-3 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161e36] text-slate-800 dark:text-slate-100 hover:border-indigo-400/50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {user.displayName || 'حساب کاربری'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 h-9.5 px-3.5 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>ورود</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 max-w-[1460px] w-full mx-auto flex">
        {/* Desktop RTL Sidebar */}
        <aside className="hidden lg:flex flex-col w-64 shrink-0 border-l border-slate-200/80 dark:border-slate-800/80 bg-white/75 dark:bg-[#10162b]/75 backdrop-blur-sm p-3.5 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto gap-3">
          {/* Compact XP & Streak card */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-[#131a30] px-3.5 py-3 flex items-center justify-between text-[12px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-400 tabular-nums">
              <Flame className="w-4 h-4" />
              {dailyStreak} روز
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-indigo-600 dark:text-indigo-400 font-mono-num">
              <Trophy className="w-4 h-4" />
              {totalXp} XP
            </span>
          </div>

          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              const badge = navBadges[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white font-bold shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof badge === 'number' && badge > 0 && (
                    <span
                      className={`font-mono-num text-[11px] px-1.5 py-0.5 rounded-md ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Cloud sync footer hint */}
          <div className="mt-auto pt-2 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2">
            {activeBook && activeLesson && (
              <button
                type="button"
                onClick={() => setLibraryOpen(true)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131a30] hover:border-indigo-400/40 p-3 text-right transition-colors cursor-pointer space-y-0.5"
              >
                <p className="font-de text-[13px] font-bold text-slate-900 dark:text-white truncate">
                  {activeBook.name}
                </p>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                  سطح {activeBook.level} · {activeBook.lessons.length} درس
                </p>
              </button>
            )}
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 px-1">
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              {user ? (cloudSynced ? 'همگام‌سازی ابری فعال' : 'در حال اتصال به ابر...') : 'حالت مهمان (ذخیره محلی)'}
            </p>
          </div>
        </aside>

        {/* Active View Content */}
        <main className="flex-1 min-w-0 px-2 py-2.5 sm:p-5 lg:p-6 pb-20 lg:pb-10">
          {/* Clear Back Navigation Bar whenever user leaves dashboard */}
          {route !== 'overview' && (() => {
            const prevRoute = navHistory.length > 0 ? navHistory[navHistory.length - 1] : 'overview';
            const prevLabel =
              navItems.find((i) => i.id === prevRoute)?.label || 'داشبورد';
            const currentLabel =
              navItems.find((i) => i.id === route)?.label || '';
            return (
              <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3.5 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#131a30]/90">
                <button
                  type="button"
                  onClick={handleGoBack}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12px] sm:text-[12.5px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-indigo-600 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  بازگشت به «{prevLabel}»
                </button>
                <span className="text-[11.5px] sm:text-[12px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {currentLabel}
                </span>
              </div>
            );
          })()}

          {/* Mobile horizontal secondary tabs */}
          <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-2 mb-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-indigo-500 bg-indigo-600 text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.shortLabel}
                </button>
              );
            })}
          </div>

          {booting && state.books.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-12 text-center text-[14.5px] text-slate-500">
              در حال بارگذاری داده‌های آموزشی...
            </div>
          ) : (
            <>
              {route === 'overview' && (
                <OverviewView
                  state={state}
                  book={activeBook}
                  lesson={activeLesson}
                  user={user}
                  isAdmin={isAdmin}
                  totalXp={totalXp}
                  dailyStreak={dailyStreak}
                  reviewedToday={reviewedToday}
                  cloudBooksCount={cloudBooks.length}
                  onNavigate={handleNavigate}
                  onOpenLibrary={() => setLibraryOpen(true)}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  onOpenBookInLibrary={(bId) => {
                    setLibraryTabHint('all');
                    setLibraryBookIdHint(bId);
                    handleNavigate('library');
                  }}
                  onCreateBookQuick={() => {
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
                  onOpenFolders={() => handleNavigate('saved')}
                  onOpenCloudLibrary={() => {
                    setLibraryTabHint('cloud');
                    setLibraryBookIdHint(null);
                    handleNavigate('library');
                  }}
                  onOpenCustomAnalyzer={() =>
                    setAnalyzerTarget({
                      sentence: { id: `custom-${Date.now()}`, de: '', fa: '' },
                      sourceLabel: 'تحلیل جمله دلخواه',
                    })
                  }
                  onAnalyze={(sentence, sourceLabel) =>
                    setAnalyzerTarget({ sentence, sourceLabel })
                  }
                />
              )}

              {route === 'library' && (
                <LibraryView
                  books={state.books}
                  folders={state.folders}
                  cloudBooks={cloudBooks}
                  cloudHasMore={cloudHasMore}
                  cloudLoading={cloudLoading}
                  activeBookId={activeBook?.id || null}
                  activeLessonId={activeLesson?.id || null}
                  isAdmin={isAdmin}
                  hasActiveSubscription={hasActiveSubscription}
                  userUid={user?.uid || null}
                  userDisplayName={user?.displayName || user?.email?.split('@')[0] || 'کاربر'}
                  initialTab={libraryTabHint}
                  initialBookId={libraryBookIdHint}
                  initialShowAddBook={libraryAddBookHint}
                  onClearInitialHints={() => {
                    setLibraryTabHint(undefined);
                    setLibraryBookIdHint(null);
                    setLibraryAddBookHint(false);
                  }}
                  onSelectLesson={(bId, lId, routeHint) => {
                    setState((prev) => ({ ...prev, activeBookId: bId, activeLessonId: lId }));
                    setNavHistory((prev) => [...prev.slice(-15), route]);
                    setRoute(routeHint || 'overview');
                  }}
                  onAddBook={handleAddBook}
                  onUpdateBook={handleUpdateBook}
                  onDeleteBook={handleDeleteBook}
                  onAddLesson={handleAddLesson}
                  onRenameLesson={handleRenameLesson}
                  onDeleteLesson={handleDeleteLesson}
                  onOpenJsonStudio={() => handleNavigate('json')}
                  onLoadMoreCloud={() => void handleLoadMoreCloud()}
                  onOpenCloudBook={handleOpenCloudBook}
                  onPublishBook={handlePublishBookToCloud}
                  onRequireSubscription={(reason) =>
                    setSubModal({ mode: 'subscription', reason })
                  }
                  onRequirePaidBook={(meta) =>
                    setSubModal({
                      mode: 'paid',
                      paidBook: meta,
                      reason: `کتاب «${meta.name}» یک کتاب فروشی است. درخواست خود را ثبت کنید تا هماهنگی خرید انجام شود.`,
                    })
                  }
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
                <PracticeView book={activeBook} lesson={activeLesson} />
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
                  onRemoveItem={handleRemoveBookmark}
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
      </div>

      {/* Compact Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#10162b]/95 backdrop-blur-md grid grid-cols-5">
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold whitespace-nowrap cursor-pointer ${
                active
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4.5 h-4.5" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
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
            className="w-full max-w-sm rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-6 space-y-5 shadow-2xl"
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
                    ورود به پنل مدیریت کاتالوگ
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

      {/* Book & Lesson Library Modal */}
      <BookLibraryModal
        open={libraryOpen}
        books={state.books}
        activeBookId={activeBook?.id || null}
        activeLessonId={activeLesson?.id || null}
        onClose={() => setLibraryOpen(false)}
        onSelect={(bId, lId) => {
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
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] p-5 space-y-4 shadow-2xl"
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
              {state.folders.map((f) => (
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
              <input
                type="text"
                value={quickFolderName}
                onChange={(e) => setQuickFolderName(e.target.value)}
                placeholder="نام پوشه جدید (مثل لغات سفر)"
                className="w-full px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/35"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {QUICK_FOLDER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setQuickFolderColor(c)}
                      className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                        quickFolderColor === c
                          ? 'border-slate-900 dark:border-white scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label="رنگ پوشه"
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={!quickFolderName.trim()}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-45 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  ساخت و ذخیره
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Global Search Modal (Cmd/Ctrl + K) */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-[65] flex items-start justify-center pt-20 p-4 bg-slate-950/55 backdrop-blur-xs"
          onClick={() => setSearchOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] overflow-hidden shadow-2xl"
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

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[80] px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[13px] font-bold shadow-xl whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
}
