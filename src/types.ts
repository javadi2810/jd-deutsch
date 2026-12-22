export interface WordByWordItem {
  word: string;
  lemma?: string | null;
  role?: string;
  fa: string;
  type?: string;
  pos?: string | null;
  article?: string | null;
  gender?: string | null;
  plural?: string | null;
  case?: string | null;
  form?: string | null;
  tense?: string | null;
  separablePrefix?: string | null;
  note?: string | null;
}

export interface SentenceStructure {
  type?: string;
  subject?: string;
  verb?: string;
  verbPosition?: string;
  object?: string;
  modifiers?: string;
  wordOrder?: string;
  clauses?: Array<{ label: string; text: string; rule: string }>;
}

export interface VerbAnalysisItem {
  infinitive: string;
  conjugated: string;
  meaningFa?: string;
  tense?: string;
  mood?: string;
  person?: string;
  isSeparable?: boolean;
  prefix?: string | null;
  auxiliary?: string | null;
  positionRule?: string;
}

export interface CaseBreakdownItem {
  phrase: string;
  caseName: string;
  reason: string;
}

export interface GrammarPointDetail {
  title: string;
  whatIsIt?: string;
  howItWorksHere?: string;
  explanation: string;
  formula?: string;
  miniExample?: SimilarExampleItem;
  rule?: string;
  level?: string;
}

export interface ContractionItem {
  combined: string;
  parts: string;
  why: string;
}

export interface SimilarExampleItem {
  de: string;
  fa: string;
}

export interface RichSentenceAnalysis {
  wordByWord?: WordByWordItem[];
  structure?: string | SentenceStructure | null;
  grammarPoints?: string[];
  grammarDetails?: GrammarPointDetail[];
  contractions?: ContractionItem[];
  stepByStepWalkthrough?: string[];
  verbAnalysis?: VerbAnalysisItem[];
  caseBreakdown?: CaseBreakdownItem[];
  naturalFa?: string | null;
  literalFa?: string | null;
  sentenceType?: string | null;
  commonMistakes?: string[];
  similarExamples?: SimilarExampleItem[];
  summaryFa?: string | null;
  grammarLevel?: string | null;
  lessonIntroduced?: string | null;
  isAiAnalyzed?: boolean;
}

export interface SentenceObj extends RichSentenceAnalysis {
  id: string;
  de: string;
  fa: string;
  audio?: string;
  speaker?: string;
  sender?: string;
  time?: number;
  type?: string;
  heart?: boolean;
  star?: boolean;
  fire?: boolean;
}

export type SrsRating = 'bad' | 'medium' | 'good' | 'easy';
export type SrsSource = 'flashcard' | 'duolingo' | 'review';

export interface SrsState {
  box: number;
  nextReview: number;
  correctCount: number;
  wrongCount: number;
  streak: number;
  easeFactor?: number;
  intervalDays?: number;
  lapses?: number;
  lastRating?: string;
  lastReview?: number;
  repetitions?: number;
  lastSource?: SrsSource;
  practiceCount?: number;
  lastPracticeAt?: number;
}

export type WordStatus = 'new' | 'learning' | 'bad' | 'medium' | 'good' | 'mastered';

export interface WordItem {
  id: string;
  de: string;
  art: string;
  plural: string;
  fa: string;
  ipa?: string;
  image?: string;
  audioUrl?: string;
  category?: string;
  tags?: string[];
  difficulty?: string;
  ex?: string;
  exMean?: string;
  exAudio?: string;
  exAnalysis?: RichSentenceAnalysis | null;
  note?: string;
  notes?: string[];
  collocations?: string[];
  synonyms?: string[];
  related?: string[];
  forms?: Record<string, string>;
  contextExamples?: SentenceObj[];
  extraExamples?: SentenceObj[];
  commonMistakes?: string[];
  speak?: string;
  status: WordStatus;
  srs: SrsState;
  heart?: boolean;
  star?: boolean;
  fire?: boolean;
  videos?: Array<{ title?: string; url?: string }>;
  audios?: Array<{ title?: string; url?: string }>;
}

export interface StoryItem {
  id: string;
  title: string;
  type: 'story' | 'letter-formal' | 'letter-informal' | 'dialogue';
  audio?: string;
  coverImage?: string;
  coverColor?: string;
  wordIds?: string[];
  grammarIds?: string[];
  sentences: SentenceObj[];
}

export interface DialogueItem {
  id: string;
  title: string;
  type: string;
  audio?: string;
  coverImage?: string;
  coverColor?: string;
  wordIds?: string[];
  grammarIds?: string[];
  lines: SentenceObj[];
}

export interface ChatItem {
  id: string;
  title: string;
  type: string;
  description?: string;
  audio?: string;
  coverImage?: string;
  coverColor?: string;
  wordIds?: string[];
  grammarIds?: string[];
  lines: SentenceObj[];
}

export interface LetterItem {
  id: string;
  title: string;
  type: 'letter-formal' | 'letter-informal';
  topic?: string;
  audio?: string;
  coverImage?: string;
  coverColor?: string;
  wordIds?: string[];
  grammarIds?: string[];
  de: string;
  fa: string;
  sentences?: SentenceObj[];
}

export interface GrammarItem {
  id: string;
  title: string;
  priority?: number;
  explanation: string;
  rules: string[];
  examples: SentenceObj[];
  commonMistakes?: string[];
}

export interface VerbItem {
  id: string;
  infinitive: string;
  fa: string;
  type?: string;
  isSeparable?: boolean;
  present?: Record<string, string>;
  past?: Record<string, string>;
  perfect?: string;
  note?: string;
  examples: SentenceObj[];
}

export interface ExerciseItem {
  id: string;
  type: string;
  grammarId?: string;
  question: string;
  options?: string[];
  answer: string;
  explanation?: string;
}

export interface QuizObj {
  id?: string;
  title?: string;
  passScore?: number;
  questions: ExerciseItem[];
}

export interface MediaEpisode {
  id: string;
  title: string;
  description?: string;
  type?: string;
  url?: string;
  audioUrl?: string;
  poster?: string;
  coverImage?: string;
  coverColor?: string;
  duration?: string;
  artist?: string;
  dialogues?: SentenceObj[];
}

export interface VideoCollection {
  id: string;
  title: string;
  description?: string;
  isCollection?: boolean;
  url?: string;
  poster?: string;
  coverImage?: string;
  coverColor?: string;
  episodes?: MediaEpisode[];
  dialogues?: SentenceObj[];
}

export interface AudioCollection {
  id: string;
  title: string;
  description?: string;
  coverImage?: string;
  coverColor?: string;
  episodes: MediaEpisode[];
}

export interface LessonData {
  id: string;
  title: string;
  isSample?: boolean;
  metadata?: Record<string, unknown>;
  words: WordItem[];
  stories: StoryItem[];
  dialogues: DialogueItem[];
  chats: ChatItem[];
  letters: LetterItem[];
  grammar: GrammarItem[];
  verbs: VerbItem[];
  exercises: ExerciseItem[];
  quiz?: QuizObj | null;
  genderTest?: Record<string, unknown> | null;
  conjugationTest?: Record<string, unknown> | null;
  videos?: VideoCollection[];
  audioCollections?: AudioCollection[];
}

export type BookSource = 'default' | 'created' | 'downloaded' | 'imported';
export type BookAccessTier = 'free' | 'subscription' | 'paid';

export interface BookData {
  id: string;
  name: string;
  level: string;
  category?: string;
  author?: string;
  source?: BookSource;
  cloudBookId?: string;
  accessTier?: BookAccessTier;
  priceToman?: number;
  isOfficial?: boolean;
  tags?: string[];
  description?: string;
  coverImage?: string;
  coverColor?: string;
  createdAt?: number;
  updatedAt?: number;
  lessons: LessonData[];
}

export interface BookReview {
  id: string;
  bookId: string;
  authorUid: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: number;
}

export interface UserSubscription {
  uid: string;
  email?: string;
  displayName?: string;
  status: 'active' | 'expired' | 'revoked';
  planName: string;
  startedAt?: number;
  durationDays?: number;
  priceToman?: number;
  expiresAt: number;
  note?: string;
  updatedBy: string;
  updatedAt: number;
}

export interface SubscriptionRequest {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  planName: string;
  message?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AdminUserSummary {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: string;
  isBlocked?: boolean;
  blockedReason?: string;
  phone?: string;
  adminNote?: string;
  createdAt?: number;
  updatedAt?: number;
}

export type BookReviewStatus = 'approved' | 'pending' | 'rejected';

export interface BookAiReviewReport {
  verdict: 'safe' | 'warning' | 'reject';
  score: number;
  summaryFa: string;
  flags: string[];
  recommendations: string[];
  checkedAt: number;
  model?: string;
}

export interface PlatformSettings {
  commissionPercent: number;
  subscriptionPrice30d?: number;
  subscriptionPrice90d?: number;
  subscriptionPrice365d?: number;
  baleHandle: string;
  paymentCardInfo: string;
  paymentInstructions: string;
  termsText: string;
  updatedAt?: number;
}

export interface BookSaleRecord {
  id: string;
  saleKind: 'book' | 'subscription';
  bookId: string;
  bookName: string;
  authorUid: string;
  authorName: string;
  buyerUid: string;
  buyerEmail: string;
  buyerName: string;
  grossAmount: number;
  commissionPercent: number;
  commissionAmount: number;
  authorNetAmount: number;
  saleSource: 'manual_bale' | 'admin';
  settlementStatus: 'pending' | 'settled';
  payoutId?: string;
  receiptImage?: string;
  note?: string;
  soldAt: number;
  createdAt: number;
}

export interface AuthorWallet {
  uid: string;
  displayName: string;
  email: string;
  pendingBalance: number;
  totalEarned: number;
  totalPaidOut: number;
  cardNumber: string;
  shabaNumber: string;
  bankOwnerName: string;
  updatedAt: number;
}

export interface PayoutRequest {
  id: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  amount: number;
  cardNumber: string;
  shabaNumber: string;
  bankOwnerName: string;
  status: 'pending' | 'paid' | 'rejected';
  receiptImage?: string;
  authorNote?: string;
  adminNote?: string;
  requestedAt: number;
  processedAt?: number;
  processedBy?: string;
}

export interface WalletTransaction {
  id: string;
  authorUid: string;
  type: 'sale_credit' | 'payout' | 'adjustment';
  amount: number;
  balanceAfter: number;
  refId?: string;
  description: string;
  receiptImage?: string;
  createdBy?: string;
  createdAt: number;
}

export type ExpenseCategory = 'server' | 'domain' | 'ai' | 'marketing' | 'payout_fee' | 'other';

export interface PlatformExpense {
  id: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  note?: string;
  receiptImage?: string;
  spentAt: number;
  createdBy?: string;
  createdAt: number;
}

export interface MonthlyFinancePoint {
  monthKey: string;
  label: string;
  grossBookSales: number;
  commissionRevenue: number;
  subscriptionRevenue: number;
  platformRevenue: number;
  expenses: number;
  netProfit: number;
  authorNetEarned: number;
  salesCount: number;
}

export interface AuthorRevenueSummary {
  authorUid: string;
  authorName: string;
  salesCount: number;
  grossTotal: number;
  commissionTotal: number;
  netEarned: number;
  pendingSettlement: number;
  settledTotal: number;
  monthly: Array<{ monthKey: string; label: string; netEarned: number; salesCount: number }>;
}

export interface AdminFinanceSummary {
  totals: {
    grossBookSales: number;
    commissionRevenue: number;
    directBookRevenue?: number;
    subscriptionRevenue: number;
    platformRevenue: number;
    totalExpenses: number;
    netProfit: number;
    authorPayables: number;
    totalPaidToAuthors: number;
    totalSalesCount: number;
  };
  monthly: MonthlyFinancePoint[];
  perAuthor: AuthorRevenueSummary[];
  expenses: PlatformExpense[];
}

export interface AdminUserDossier {
  user: AdminUserSummary;
  subscription: UserSubscription | null;
  personalBooks: Array<{
    id: string;
    name: string;
    level: string;
    coverImage?: string;
    coverColor?: string;
    lessonCount: number;
    wordCount: number;
    updatedAt: number;
  }>;
  publishedBooks: Array<{
    id: string;
    name: string;
    level: string;
    coverImage?: string;
    coverColor?: string;
    accessTier: BookAccessTier;
    priceToman: number;
    isPublished: boolean;
    reviewStatus: BookReviewStatus;
    salesCount: number;
  }>;
  wallet: AuthorWallet | null;
  stats: {
    quizCount: number;
    srsCount: number;
    personalBookCount: number;
    publishedBookCount: number;
  };
}

export interface SavedBookmarkItem {
  key: string;
  type: 'word' | 'sentence' | 'example';
  refId?: string;
  bookId: string;
  lessonId: string;
  lessonTitle?: string;
  source?: string;
  de: string;
  fa: string;
  art?: string;
  plural?: string;
  ex?: string;
  exMean?: string;
}

export type FolderScopeSection = 'words' | 'reading' | 'flashcards' | 'saved' | 'dictionary';

export interface CustomFolder {
  id: string;
  name: string;
  color: string;
  items: SavedBookmarkItem[];
  section?: FolderScopeSection;
  bookId?: string;
  lessonId?: string;
}

export interface QuizHistoryEntry {
  id: string;
  date: number;
  bookId: string;
  lessonId: string;
  mode: string;
  correct: number;
  total: number;
  pct: number;
}

export interface GlobalMediaItem {
  id: string;
  kind: 'video' | 'series' | 'audio' | 'podcast';
  title: string;
  level: string;
  description?: string;
  url?: string;
  poster?: string;
  coverColor?: string;
  artist?: string;
  duration?: string;
  tags?: string[];
  favorite?: boolean;
  fire?: boolean;
  episodes?: MediaEpisode[];
  subtitles?: SentenceObj[];
  createdAt: number;
}

export interface MediaPlaylistItem {
  id: string;
  kind: 'video' | 'audio';
  refId: string;
  title: string;
  url?: string;
  poster?: string;
  duration?: string;
  artist?: string;
  description?: string;
}

export interface MediaPlaylist {
  id: string;
  name: string;
  description?: string;
  color: string;
  items: MediaPlaylistItem[];
  createdAt: number;
}

export interface UserProfile {
  id: string;
  name: string;
  role: 'admin' | 'learner';
  avatarColor: string;
  initials: string;
  email?: string;
  createdAt: number;
  lastActiveAt: number;
}

export type AccentColor = 'indigo' | 'sky' | 'emerald' | 'violet' | 'rose';
export type DeFontSize = 'normal' | 'large' | 'xlarge';
export type FaFontSize = 'normal' | 'large';

export interface UserSettings {
  accentColor: AccentColor;
  deFontSize: DeFontSize;
  faFontSize: FaFontSize;
  showPlural: boolean;
  showIpa: boolean;
  showTranslationByDefault: boolean;
  autoPlayFlashcard: boolean;
  speechRate: number;
  voiceName: string;
  readPersianInAutoPlay: boolean;
  defaultRepeat: 1 | 2;
  defaultDelayMs: number;
  dailyGoal: number;
  defaultCardDirection: 'de-fa' | 'fa-de' | 'mixed';
  aiStyle?: 'beginner' | 'balanced' | 'advanced';
  aiAutoAnalyzeSentences?: boolean;
  aiExampleCount?: 2 | 4;
}

export interface AppState {
  books: BookData[];
  activeBookId: string | null;
  activeLessonId: string | null;
  folders: CustomFolder[];
  grammarSeen: Record<string, boolean>;
  quizHistory: QuizHistoryEntry[];
  theme: 'light' | 'dark';
  settings: UserSettings;
  globalMedia: GlobalMediaItem[];
  playlists: MediaPlaylist[];
  profiles: UserProfile[];
  activeProfileId: string;
}

export interface DictionaryEntry {
  wordKey: string;
  de: string;
  art: string;
  plural: string;
  fa: string;
  ipa?: string;
  category?: string;
  difficulty?: string;
  source: 'ai' | 'catalog' | 'user' | 'local';
  usageCount: number;
  data: Partial<WordItem>;
  updatedAt?: string | number;
}

export type ActiveRoute =
  | 'home'
  | 'overview'
  | 'library'
  | 'dictionary'
  | 'book'
  | 'words'
  | 'flashcards'
  | 'practice'
  | 'reading'
  | 'grammar'
  | 'verbs'
  | 'quiz'
  | 'lesson-media'
  | 'media'
  | 'saved'
  | 'json'
  | 'ai'
  | 'admin'
  | 'wallet'
  | 'settings';
