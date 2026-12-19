import React, { useEffect, useMemo, useState, useCallback } from 'react';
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
} from 'lucide-react';
import type {
  ActiveRoute,
  AppState,
  BookData,
  ChatItem,
  GrammarItem,
  LessonData,
  QuizHistoryEntry,
  SavedBookmarkItem,
  SentenceObj,
  StoryItem,
  UserSettings,
  WordItem,
} from './types';
import {
  DEFAULT_SETTINGS,
  applySrsRating,
  fetchDefaultBook,
  loadInitialState,
  persistState,
} from './lib/storage';
import { cleanToken, findWordAnywhere } from './lib/analyzer';
import { setPreferredGermanVoice, uid } from './lib/audio';
import { OverviewView } from './components/OverviewView';
import { LibraryView } from './components/LibraryView';
import { WordsView } from './components/WordsView';
import { VerbsView } from './components/VerbsView';
import { GrammarView } from './components/GrammarView';
import { ReadingView } from './components/ReadingView';
import { FlashcardsView } from './components/FlashcardsView';
import { QuizView } from './components/QuizView';
import { SavedFoldersView } from './components/SavedFoldersView';
import { JsonStudioView } from './components/JsonStudioView';
import { SettingsView } from './components/SettingsView';
import { SentenceAnalyzerDrawer } from './components/SentenceAnalyzerDrawer';
import { WordInspectorDrawer } from './components/WordInspectorDrawer';
import { BookLibraryModal } from './components/BookLibraryModal';

const NAV_ITEMS: Array<{
  id: ActiveRoute;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'داشبورد', shortLabel: 'خانه', icon: LayoutGrid },
  { id: 'library', label: 'کتابخانه و درس‌ها', shortLabel: 'کتابخانه', icon: Library },
  { id: 'words', label: 'لغات درس', shortLabel: 'لغات', icon: Languages },
  { id: 'flashcards', label: 'فلش‌کارت SRS', shortLabel: 'کارت', icon: Layers },
  { id: 'reading', label: 'متون و چت‌ها', shortLabel: 'متون', icon: BookOpen },
  { id: 'grammar', label: 'گرامر', shortLabel: 'گرامر', icon: GraduationCap },
  { id: 'verbs', label: 'افعال و صرف', shortLabel: 'افعال', icon: Sparkles },
  { id: 'quiz', label: 'آزمون و تمرین', shortLabel: 'آزمون', icon: ClipboardCheck },
  { id: 'saved', label: 'پوشه‌ها و رسانه', shortLabel: 'ذخیره', icon: Bookmark },
  { id: 'json', label: 'استودیوی JSON', shortLabel: 'JSON', icon: FileJson },
  { id: 'settings', label: 'تنظیمات', shortLabel: 'تنظیمات', icon: Settings },
];

const QUICK_FOLDER_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#0ea5e9'];

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [booting, setBooting] = useState(false);

  const [route, setRoute] = useState<ActiveRoute>('overview');
  const [readingTabHint, setReadingTabHint] = useState<string | undefined>(undefined);
  const [flashModeHint, setFlashModeHint] = useState<string | undefined>(undefined);
  const [focusedGrammarId, setFocusedGrammarId] = useState<string | null>(null);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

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
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Apply dark mode class + live settings attributes + TTS voice
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', state.theme === 'dark');
    root.dataset.accent = state.settings?.accentColor || 'indigo';
    root.dataset.deSize = state.settings?.deFontSize || 'normal';
    root.dataset.faSize = state.settings?.faFontSize || 'normal';
    setPreferredGermanVoice(state.settings?.voiceName || '');
  }, [state.theme, state.settings]);

  // Persist to localStorage
  useEffect(() => {
    persistState(state);
  }, [state]);

  // Auto-load default Menschen-A1.2.json if no books exist
  useEffect(() => {
    if (state.books.length > 0) return;
    let alive = true;
    setBooting(true);
    fetchDefaultBook()
      .then((book) => {
        if (!alive || !book) return;
        const firstReal =
          book.lessons.find((l) => !l.isSample) || book.lessons[0] || null;
        setState((prev) => {
          if (prev.books.length > 0) return prev;
          return {
            ...prev,
            books: [book],
            activeBookId: book.id,
            activeLessonId: firstReal?.id || null,
          };
        });
      })
      .finally(() => {
        if (alive) setBooting(false);
      });
    return () => {
      alive = false;
    };
  }, [state.books.length]);

  // Global Cmd/Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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

  const dueCount = useMemo(() => {
    if (!activeLesson) return 0;
    const now = Date.now();
    return (activeLesson.words || []).filter(
      (w) => !w.srs?.nextReview || w.srs.nextReview <= now
    ).length;
  }, [activeLesson]);

  // Keep inspected word synced with latest state (so marks/edits reflect live)
  const liveInspectedWord = useMemo(() => {
    if (!inspectedWord || !activeBook) return null;
    const l = activeBook.lessons.find((x) => x.id === inspectedWord.lessonId);
    const w = l?.words.find((x) => x.id === inspectedWord.wordId);
    return w && l ? { word: w, lesson: l } : null;
  }, [inspectedWord, activeBook]);

  // Update helper for active book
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
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleMarkWord = (
    wordId: string,
    lessonId: string,
    mark: 'heart' | 'star' | 'fire'
  ) => {
    updateLesson(lessonId, (l) => ({
      ...l,
      words: l.words.map((w) => (w.id === wordId ? { ...w, [mark]: !w[mark] } : w)),
    }));
  };

  const handleRateWord = (
    wordId: string,
    lessonId: string,
    rating: 'bad' | 'medium' | 'good'
  ) => {
    updateLesson(lessonId, (l) => ({
      ...l,
      words: l.words.map((w) => (w.id === wordId ? applySrsRating(w, rating) : w)),
    }));
  };

  const handleAddWord = (partial: Omit<WordItem, 'id' | 'srs' | 'status'>) => {
    if (!activeLesson) return;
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
    updateLesson(activeLesson.id, (l) => ({
      ...l,
      words: [word, ...l.words],
    }));
    showToast(`لغت «${word.de}» اضافه شد.`);
  };

  const handleDeleteWord = (wordId: string, lessonId: string) => {
    updateLesson(lessonId, (l) => ({
      ...l,
      words: l.words.filter((w) => w.id !== wordId),
    }));
    showToast('لغت حذف شد.');
  };

  const handleUpdateWord = (
    wordId: string,
    lessonId: string,
    patch: Partial<WordItem>
  ) => {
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
    updateLesson(activeLesson.id, (l) => ({
      ...l,
      stories: [story, ...l.stories],
    }));
    showToast('داستان جدید ذخیره شد.');
  };

  const handleAddChat = (chat: ChatItem) => {
    if (!activeLesson) return;
    updateLesson(activeLesson.id, (l) => ({
      ...l,
      chats: [chat, ...l.chats],
    }));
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
    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((f) => {
        if (f.id !== folderId) return f;
        if (f.items.some((x) => x.key === key)) return f;
        return { ...f, items: [{ ...pendingBookmark, key }, ...f.items] };
      }),
    }));
    setPendingBookmark(null);
    showToast('در پوشه ذخیره شد.');
  };

  const handleCreateFolder = (name: string, color: string) => {
    const newId = uid();
    setState((prev) => ({
      ...prev,
      folders: [...prev.folders, { id: newId, name, color, items: [] }],
    }));
    showToast(`پوشه «${name}» ساخته شد.`);
    return newId;
  };

  const handleCreateAndSaveToFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickFolderName.trim();
    if (!trimmed || !pendingBookmark) return;
    const newId = uid();
    const key = `${pendingBookmark.type}:${pendingBookmark.refId || pendingBookmark.de}`;
    setState((prev) => ({
      ...prev,
      folders: [
        ...prev.folders,
        {
          id: newId,
          name: trimmed,
          color: quickFolderColor,
          items: [{ ...pendingBookmark, key }],
        },
      ],
    }));
    setQuickFolderName('');
    setPendingBookmark(null);
    showToast(`پوشه «${trimmed}» ساخته شد و ذخیره گردید.`);
  };

  const handleUpdateFolder = (folderId: string, name: string, color: string) => {
    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((f) =>
        f.id !== folderId ? f : { ...f, name, color }
      ),
    }));
    showToast('نام و رنگ پوشه به‌روزرسانی شد.');
  };

  const handleDeleteFolder = (folderId: string) => {
    setState((prev) => ({
      ...prev,
      folders: prev.folders.filter((f) => f.id !== folderId),
    }));
    showToast('پوشه حذف شد.');
  };

  const handleRemoveBookmark = (folderId: string, key: string) => {
    setState((prev) => ({
      ...prev,
      folders: prev.folders.map((f) =>
        f.id !== folderId ? f : { ...f, items: f.items.filter((x) => x.key !== key) }
      ),
    }));
  };

  const handleUpdateSettings = (patch: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...DEFAULT_SETTINGS, ...prev.settings, ...patch },
    }));
  };

  const handleResetSettings = () => {
    setState((prev) => ({
      ...prev,
      settings: { ...DEFAULT_SETTINGS },
    }));
    showToast('تنظیمات به حالت پیش‌فرض بازگشت.');
  };

  const handleRecordQuiz = (entry: QuizHistoryEntry) => {
    setState((prev) => ({
      ...prev,
      quizHistory: [entry, ...prev.quizHistory].slice(0, 60),
    }));
  };

  const handleAddBook = (name: string, level: string, description: string) => {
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
    const newBook: BookData = {
      id: uid(),
      name,
      level,
      description: description || undefined,
      lessons: [newLesson],
    };
    setState((prev) => ({
      ...prev,
      books: [...prev.books, newBook],
      activeBookId: newBook.id,
      activeLessonId: newLesson.id,
    }));
    showToast(`کتاب «${name}» ایجاد شد.`);
  };

  const handleDeleteBook = (bookId: string) => {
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
        b.id !== bookId ? b : { ...b, lessons: [...b.lessons, lesson] }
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
        const nextLessons = b.lessons.filter((l) => l.id !== lessonId);
        return { ...b, lessons: nextLessons };
      }),
      activeLessonId:
        prev.activeLessonId === lessonId
          ? prev.books.find((b) => b.id === bookId)?.lessons.find((l) => l.id !== lessonId)?.id || null
          : prev.activeLessonId,
    }));
  };

  const handleImportBook = (book: BookData, mode: 'new' | 'merge') => {
    if (mode === 'merge' && activeBook) {
      setState((prev) => ({
        ...prev,
        books: prev.books.map((b) =>
          b.id !== activeBook.id ? b : { ...b, lessons: [...b.lessons, ...book.lessons] }
        ),
        activeLessonId: book.lessons[0]?.id || prev.activeLessonId,
      }));
      showToast(`${book.lessons.length} درس ادغام شد.`);
    } else {
      const fresh: BookData = { ...book, id: uid() };
      setState((prev) => ({
        ...prev,
        books: [...prev.books, fresh],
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
    if (!q || !activeBook) return [];
    const results: Array<{
      key: string;
      kind: string;
      title: string;
      sub: string;
      action: () => void;
    }> = [];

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
      if (results.length >= 24) break;
    }
    return results.slice(0, 24);
  }, [searchQuery, activeBook]);

  const mobileNavItems = NAV_ITEMS.slice(0, 5);

  const navBadges: Partial<Record<ActiveRoute, number>> = {
    library: state.books.length,
    words: activeLesson?.words?.length || 0,
    flashcards: dueCount,
    reading:
      (activeLesson?.stories?.length || 0) +
      (activeLesson?.dialogues?.length || 0) +
      (activeLesson?.chats?.length || 0) +
      (activeLesson?.letters?.length || 0),
    grammar: activeLesson?.grammar?.length || 0,
    verbs: activeLesson?.verbs?.length || 0,
    quiz:
      (activeLesson?.exercises?.length || 0) +
      (activeLesson?.quiz?.questions?.length || 0),
    saved: state.folders.reduce((acc, f) => acc + f.items.length, 0),
  };

  return (
    <div className="min-h-screen bg-[#f4f5fa] dark:bg-[#0c1021] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Sleek Glass Header */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#10162b]/85 backdrop-blur-md">
        <div className="h-full max-w-[1460px] mx-auto px-4 flex items-center justify-between gap-3">
          {/* Brand + Lesson Trigger */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => handleNavigate('overview')}
              className="flex items-center gap-2.5 shrink-0 whitespace-nowrap cursor-pointer"
            >
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-de font-extrabold text-[13.5px] flex items-center justify-center shadow-md shadow-indigo-900/35">
                JD
              </span>
              <div className="hidden sm:block text-right leading-tight">
                <p className="font-de font-extrabold text-[15px] text-slate-900 dark:text-white">
                  JD Deutsch
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  استودیوی یادگیری آلمانی
                </p>
              </div>
            </button>

            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>

            <button
              type="button"
              onClick={() => setLibraryOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-semibold border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161e36] text-slate-800 dark:text-slate-100 hover:border-indigo-400/50 min-w-0 max-w-[200px] sm:max-w-[280px] whitespace-nowrap cursor-pointer transition-colors"
              title="تغییر کتاب یا درس"
            >
              <span className="font-de truncate">
                {activeLesson ? activeLesson.title : booting ? 'در حال بارگذاری...' : 'انتخاب درس'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 h-9.5 px-3 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161e36] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-indigo-400/40 whitespace-nowrap cursor-pointer transition-colors"
              aria-label="جستجوی سریع"
            >
              <Search className="w-4 h-4" />
              <span className="hidden md:inline">جستجو</span>
              <kbd className="hidden md:inline font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-500">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              className={`w-9.5 h-9.5 rounded-xl flex items-center justify-center border shrink-0 cursor-pointer transition-colors ${
                route === 'settings'
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161e36] text-slate-600 dark:text-slate-300 hover:text-indigo-500'
              }`}
              aria-label="تنظیمات"
              title="تنظیمات و شخصی‌سازی"
            >
              <Settings className="w-4 h-4" />
            </button>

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

            <button
              type="button"
              onClick={() => handleNavigate('flashcards', { flashMode: 'due' })}
              className="inline-flex items-center gap-1.5 h-9.5 px-4 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-950/35 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">مرور SRS</span>
              <span className="font-mono-num text-[11px] bg-white/20 px-1.5 py-0.5 rounded-md">
                {dueCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 max-w-[1460px] w-full mx-auto flex">
        {/* Desktop RTL Sidebar Rail */}
        <aside className="hidden lg:flex flex-col w-64 shrink-0 border-l border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-[#10162b]/70 backdrop-blur-sm p-3.5 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto">
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              const badge = navBadges[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white font-bold shadow-md shadow-indigo-950/30'
                      : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4.5 h-4.5 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {typeof badge === 'number' && badge > 0 && (
                    <span
                      className={`font-mono-num text-[11px] px-1.5 py-0.5 rounded-md ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {activeBook && activeLesson && (
            <button
              type="button"
              onClick={() => setLibraryOpen(true)}
              className="mt-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131a30] hover:border-indigo-400/40 p-3.5 text-right transition-colors cursor-pointer space-y-1"
            >
              <p className="font-de text-[13px] font-bold text-slate-900 dark:text-white truncate">
                {activeBook.name}
              </p>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                سطح {activeBook.level} · {activeBook.lessons.length} درس فعال
              </p>
            </button>
          )}
        </aside>

        {/* Active View Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 pb-24 lg:pb-10">
          {/* Mobile horizontal secondary tabs */}
          <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-3 mb-2 -mx-1 px-1">
            {NAV_ITEMS.slice(5).map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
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
                  onNavigate={handleNavigate}
                  onOpenLibrary={() => setLibraryOpen(true)}
                  onAnalyze={(sentence, sourceLabel) =>
                    setAnalyzerTarget({ sentence, sourceLabel })
                  }
                />
              )}

              {route === 'library' && (
                <LibraryView
                  books={state.books}
                  activeBookId={activeBook?.id || null}
                  activeLessonId={activeLesson?.id || null}
                  onSelectLesson={(bId, lId) => {
                    setState((prev) => ({ ...prev, activeBookId: bId, activeLessonId: lId }));
                    setRoute('overview');
                  }}
                  onAddBook={handleAddBook}
                  onDeleteBook={handleDeleteBook}
                  onAddLesson={handleAddLesson}
                  onDeleteLesson={handleDeleteLesson}
                  onOpenJsonStudio={() => handleNavigate('json')}
                />
              )}

              {route === 'words' && (
                <WordsView
                  book={activeBook}
                  lesson={activeLesson}
                  settings={state.settings}
                  onInspectWord={(w, l) => setInspectedWord({ wordId: w.id, lessonId: l.id })}
                  onToggleMark={handleToggleMarkWord}
                  onAddWord={handleAddWord}
                  onBookmark={(item) => setPendingBookmark(item)}
                  onAnalyze={(sentence, sourceLabel) =>
                    setAnalyzerTarget({ sentence, sourceLabel })
                  }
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

              {route === 'saved' && (
                <SavedFoldersView
                  lesson={activeLesson}
                  folders={state.folders}
                  onCreateFolder={handleCreateFolder}
                  onUpdateFolder={handleUpdateFolder}
                  onDeleteFolder={handleDeleteFolder}
                  onRemoveItem={handleRemoveBookmark}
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

      {/* Sentence Analyzer Drawer */}
      <SentenceAnalyzerDrawer
        sentence={analyzerTarget?.sentence || null}
        sourceLabel={analyzerTarget?.sourceLabel}
        book={activeBook}
        lesson={activeLesson}
        onClose={() => setAnalyzerTarget(null)}
        onOpenGrammar={handleOpenGrammar}
        onBookmark={(item) => setPendingBookmark(item)}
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
        onAnalyze={(sentence, sourceLabel) =>
          setAnalyzerTarget({ sentence, sourceLabel })
        }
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
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p dir="ltr" className="font-de text-[14px] text-slate-700 dark:text-slate-300 bg-[#F7F8FA] dark:bg-[#0B0F17] rounded-lg px-3 py-2 text-left truncate">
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

            {/* Inline Create New Folder & Save */}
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
                  <FolderPlus className="w-3.5 h-3.5" />
                  ساخت و ذخیره
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center pt-16 p-4 bg-slate-950/45 backdrop-blur-[2px]"
          onClick={() => setSearchOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#131926] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 dark:border-[#232C3F]">
              <Search className="w-4.5 h-4.5 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو در لغات، افعال، گرامر، داستان‌ها و چت‌ها..."
                className="flex-1 bg-transparent text-[14px] text-slate-900 dark:text-slate-100 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-[#232C3F]/70">
              {!searchQuery.trim() ? (
                <p className="p-6 text-center text-[13px] text-slate-500">
                  عبارت آلمانی یا فارسی مورد نظر را تایپ کنید.
                </p>
              ) : searchResults.length === 0 ? (
                <p className="p-6 text-center text-[13px] text-slate-500">
                  نتیجه‌ای پیدا نشد.
                </p>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={res.key}
                    type="button"
                    onClick={res.action}
                    className="w-full px-4 py-3 text-right hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-de text-[14px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {res.title}
                      </p>
                      <p className="text-[12px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {res.sub}
                      </p>
                    </div>
                    <span className="text-[11.5px] font-medium text-[#2B4C7E] dark:text-[#6BA3FF] shrink-0">
                      {res.kind}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[70] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[13px] font-medium shadow-lg whitespace-nowrap">
          <Check className="w-4 h-4 text-emerald-400 dark:text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
