'use client';

import { authFetch } from './firebase';
import type {
  AdminUserSummary,
  BookAccessTier,
  BookData,
  BookReview,
  CustomFolder,
  GlobalMediaItem,
  MediaPlaylist,
  QuizHistoryEntry,
  SrsSource,
  SubscriptionRequest,
  UserSettings,
  UserSubscription,
  WordItem,
  WordStatus,
} from '@/types';

export function toSafeId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
  if (cleaned.length >= 1) return cleaned;
  return `${fallbackPrefix}_${Date.now().toString(36)}`;
}

export interface CatalogBookMeta {
  id: string;
  name: string;
  level: string;
  category: string;
  description?: string;
  coverImage?: string;
  coverColor?: string;
  lessonCount: number;
  wordCount: number;
  isPublished: boolean;
  authorUid: string;
  authorName?: string;
  accessTier: BookAccessTier;
  priceToman: number;
  isOfficial: boolean;
}

export interface CatalogPage<T> {
  items: T[];
  lastDoc: string | null;
  hasMore: boolean;
}

export interface DuolingoStageCloudEntry {
  stars: number;
  bestAccuracy: number;
  completedAt: number;
}

export interface DuolingoBookOrderItem {
  bookId: string;
  enabled: boolean;
}

export interface UserCloudState {
  activeBookId?: string;
  activeLessonId?: string;
  theme: 'light' | 'dark';
  dailyStreak: number;
  totalXp: number;
  reviewedToday: number;
  lastStudyDate?: string;
  settings?: Partial<UserSettings>;
  grammarSeen?: Record<string, boolean>;
  duolingoBookOrder?: DuolingoBookOrderItem[];
}

export interface WordSrsRecord {
  ownerUid: string;
  bookId: string;
  lessonId: string;
  wordId: string;
  status: WordStatus;
  box: number;
  nextReview: number;
  correctCount: number;
  wrongCount: number;
  streak: number;
  easeFactor?: number;
  intervalDays?: number;
  lapses?: number;
  repetitions?: number;
  lastRating?: string;
  lastReview?: number;
  lastSource?: SrsSource;
  practiceCount?: number;
  lastPracticeAt?: number;
  heart?: boolean;
  star?: boolean;
  fire?: boolean;
}

async function readJsonOrThrow<T>(res: Response, fallbackMsg: string): Promise<T> {
  if (!res.ok) {
    let message = fallbackMsg;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

// ---------- GLOBAL BOOK CATALOG ----------

export async function listCatalogBooks(opts: {
  pageSize?: number;
  cursor?: string | null;
  level?: string;
  includeUnpublished?: boolean;
}): Promise<CatalogPage<CatalogBookMeta>> {
  const params = new URLSearchParams();
  params.set('limit', String(Math.min(50, Math.max(1, opts.pageSize ?? 20))));
  if (opts.cursor) params.set('cursor', opts.cursor);
  if (opts.level && opts.level !== 'all') params.set('level', opts.level);
  if (opts.includeUnpublished) params.set('includeUnpublished', '1');

  const res = opts.includeUnpublished
    ? await authFetch(`/api/catalog/books?${params.toString()}`)
    : await fetch(`/api/catalog/books?${params.toString()}`);

  return readJsonOrThrow<CatalogPage<CatalogBookMeta>>(res, 'خطا در دریافت لیست کتاب‌ها');
}

export async function fetchCatalogBookWithLessons(
  bookMeta: CatalogBookMeta
): Promise<BookData> {
  const res = await authFetch(`/api/catalog/books/${encodeURIComponent(bookMeta.id)}`);
  const data = await readJsonOrThrow<{ book: BookData }>(res, 'خطا در دریافت کتاب');
  return data.book;
}

export async function publishBookToCatalog(
  book: BookData,
  _authorUid: string,
  opts: {
    category?: string;
    isPublished?: boolean;
    authorName?: string;
    accessTier?: BookAccessTier;
    priceToman?: number;
    isOfficial?: boolean;
    description?: string;
  } = {}
): Promise<CatalogBookMeta> {
  const res = await authFetch('/api/catalog/books', {
    method: 'POST',
    body: JSON.stringify({ book, opts }),
  });
  return readJsonOrThrow<CatalogBookMeta>(res, 'خطا در انتشار کتاب');
}

export async function updateCatalogBookAccess(
  bookId: string,
  accessTier: BookAccessTier,
  priceToman = 0,
  isOfficial?: boolean
): Promise<void> {
  const res = await authFetch(`/api/catalog/books/${encodeURIComponent(bookId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ accessTier, priceToman, isOfficial }),
  });
  await readJsonOrThrow(res, 'خطا در ویرایش دسترسی کتاب');
}

export async function toggleCatalogBookPublished(
  bookId: string,
  isPublished: boolean
): Promise<void> {
  const res = await authFetch(`/api/catalog/books/${encodeURIComponent(bookId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ isPublished }),
  });
  await readJsonOrThrow(res, 'خطا در تغییر وضعیت انتشار کتاب');
}

export async function deleteCatalogBook(bookId: string): Promise<void> {
  const res = await authFetch(`/api/catalog/books/${encodeURIComponent(bookId)}`, {
    method: 'DELETE',
  });
  await readJsonOrThrow(res, 'خطا در حذف کتاب');
}

// ---------- BOOK REVIEWS & STAR RATINGS ----------

export async function listBookReviews(bookId: string): Promise<BookReview[]> {
  const res = await fetch(`/api/catalog/books/${encodeURIComponent(bookId)}/reviews`);
  const data = await readJsonOrThrow<{ items: BookReview[] }>(res, 'خطا در دریافت دیدگاه‌ها');
  return data.items;
}

export async function addBookReview(
  bookId: string,
  _authorUid: string,
  authorName: string,
  rating: number,
  comment: string
): Promise<BookReview> {
  const res = await authFetch(`/api/catalog/books/${encodeURIComponent(bookId)}/reviews`, {
    method: 'POST',
    body: JSON.stringify({ authorName, rating, comment }),
  });
  return readJsonOrThrow<BookReview>(res, 'خطا در ثبت دیدگاه');
}

export async function deleteBookReview(bookId: string, reviewId: string): Promise<void> {
  const res = await authFetch(
    `/api/catalog/books/${encodeURIComponent(bookId)}/reviews/${encodeURIComponent(reviewId)}`,
    { method: 'DELETE' }
  );
  await readJsonOrThrow(res, 'خطا در حذف دیدگاه');
}

// ---------- SUBSCRIPTIONS & REQUESTS ----------

export async function getUserSubscription(_uid: string): Promise<UserSubscription | null> {
  try {
    const res = await authFetch('/api/subscriptions?scope=me');
    if (!res.ok) return null;
    const data = (await res.json()) as { item: UserSubscription | null };
    return data.item;
  } catch {
    return null;
  }
}

export async function listAllSubscriptions(): Promise<UserSubscription[]> {
  const res = await authFetch('/api/subscriptions?scope=all');
  const data = await readJsonOrThrow<{ items: UserSubscription[] }>(
    res,
    'خطا در دریافت اشتراک‌ها'
  );
  return data.items;
}

export async function setUserSubscription(params: {
  uid: string;
  email?: string;
  displayName?: string;
  status: 'active' | 'expired' | 'revoked';
  planName: string;
  expiresAt: number;
  note?: string;
  adminUid: string;
}): Promise<void> {
  const res = await authFetch('/api/subscriptions', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  await readJsonOrThrow(res, 'خطا در ذخیره اشتراک');
}

export async function submitSubscriptionRequest(params: {
  uid: string;
  email: string;
  displayName: string;
  planName: string;
  message?: string;
}): Promise<SubscriptionRequest> {
  const res = await authFetch('/api/subscriptions/requests', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  const data = await readJsonOrThrow<{ item: SubscriptionRequest }>(
    res,
    'خطا در ارسال درخواست اشتراک'
  );
  return data.item;
}

export async function listSubscriptionRequests(): Promise<SubscriptionRequest[]> {
  const res = await authFetch('/api/subscriptions/requests?scope=all');
  const data = await readJsonOrThrow<{ items: SubscriptionRequest[] }>(
    res,
    'خطا در دریافت درخواست‌ها'
  );
  return data.items;
}

export async function resolveSubscriptionRequest(params: {
  req: SubscriptionRequest;
  decision: 'approved' | 'rejected';
  durationDays?: number;
  adminUid: string;
  adminNote?: string;
}): Promise<void> {
  const res = await authFetch('/api/subscriptions/requests', {
    method: 'PATCH',
    body: JSON.stringify({
      id: params.req.id,
      decision: params.decision,
      durationDays: params.durationDays,
      adminNote: params.adminNote,
    }),
  });
  await readJsonOrThrow(res, 'خطا در بررسی درخواست اشتراک');
}

export async function listMySubscriptionRequests(_uid: string): Promise<SubscriptionRequest[]> {
  try {
    const res = await authFetch('/api/subscriptions/requests?scope=me');
    if (!res.ok) return [];
    const data = (await res.json()) as { items: SubscriptionRequest[] };
    return data.items;
  } catch {
    return [];
  }
}

export async function listUsersForAdmin(): Promise<AdminUserSummary[]> {
  const res = await authFetch('/api/admin/overview');
  const data = await readJsonOrThrow<{ users: AdminUserSummary[] }>(
    res,
    'خطا در دریافت کاربران'
  );
  return data.users;
}

// ---------- GLOBAL MEDIA CATALOG ----------

export async function listCatalogMedia(opts: {
  pageSize?: number;
  cursor?: string | null;
  kind?: 'video' | 'series' | 'audio' | 'podcast';
  includeUnpublished?: boolean;
}): Promise<CatalogPage<GlobalMediaItem>> {
  const params = new URLSearchParams();
  params.set('limit', String(Math.min(50, Math.max(1, opts.pageSize ?? 24))));
  if (opts.cursor) params.set('cursor', opts.cursor);
  if (opts.kind) params.set('kind', opts.kind);
  if (opts.includeUnpublished) params.set('includeUnpublished', '1');

  const res = opts.includeUnpublished
    ? await authFetch(`/api/catalog/media?${params.toString()}`)
    : await fetch(`/api/catalog/media?${params.toString()}`);

  return readJsonOrThrow<CatalogPage<GlobalMediaItem>>(res, 'خطا در دریافت رسانه‌ها');
}

export async function publishMediaToCatalog(
  item: GlobalMediaItem,
  _authorUid: string,
  isPublished = true
): Promise<void> {
  const res = await authFetch('/api/catalog/media', {
    method: 'POST',
    body: JSON.stringify({ item, isPublished }),
  });
  await readJsonOrThrow(res, 'خطا در ذخیره رسانه');
}

export async function deleteCatalogMedia(mediaId: string): Promise<void> {
  const res = await authFetch(`/api/catalog/media/${encodeURIComponent(mediaId)}`, {
    method: 'DELETE',
  });
  await readJsonOrThrow(res, 'خطا در حذف رسانه');
}

export async function fetchAdminStats(): Promise<{
  books: number;
  media: number;
  users: number;
}> {
  const res = await authFetch('/api/admin/overview');
  const data = await readJsonOrThrow<{
    stats: { books: number; media: number; users: number };
  }>(res, 'خطا در دریافت آمار');
  return data.stats;
}

// ---------- PER-USER CLOUD SYNC ----------

export async function loadUserCloudBundle(_uid: string): Promise<{
  state: UserCloudState | null;
  folders: CustomFolder[];
  playlists: MediaPlaylist[];
  quizHistory: QuizHistoryEntry[];
  srsMap: Record<string, WordSrsRecord>;
  duolingoProgress?: Record<string, DuolingoStageCloudEntry>;
}> {
  const res = await authFetch('/api/user/sync');
  return readJsonOrThrow(res, 'خطا در همگام‌سازی اطلاعات کاربر');
}

export async function saveUserCloudState(
  _uid: string,
  payload: UserCloudState
): Promise<void> {
  const res = await authFetch('/api/user/sync', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  await readJsonOrThrow(res, 'خطا در ذخیره وضعیت کاربر');
}

export async function saveUserFolderCloud(_uid: string, folder: CustomFolder): Promise<void> {
  const res = await authFetch('/api/user/folders', {
    method: 'POST',
    body: JSON.stringify(folder),
  });
  await readJsonOrThrow(res, 'خطا در ذخیره پوشه');
}

export async function deleteUserFolderCloud(_uid: string, folderId: string): Promise<void> {
  const res = await authFetch(`/api/user/folders?id=${encodeURIComponent(folderId)}`, {
    method: 'DELETE',
  });
  await readJsonOrThrow(res, 'خطا در حذف پوشه');
}

export async function saveUserPlaylistCloud(_uid: string, pl: MediaPlaylist): Promise<void> {
  const res = await authFetch('/api/user/playlists', {
    method: 'POST',
    body: JSON.stringify(pl),
  });
  await readJsonOrThrow(res, 'خطا در ذخیره پلی‌لیست');
}

export async function deleteUserPlaylistCloud(_uid: string, playlistId: string): Promise<void> {
  const res = await authFetch(`/api/user/playlists?id=${encodeURIComponent(playlistId)}`, {
    method: 'DELETE',
  });
  await readJsonOrThrow(res, 'خطا در حذف پلی‌لیست');
}

export async function saveUserQuizCloud(_uid: string, entry: QuizHistoryEntry): Promise<void> {
  const res = await authFetch('/api/user/quiz-history', {
    method: 'POST',
    body: JSON.stringify(entry),
  });
  await readJsonOrThrow(res, 'خطا در ذخیره نتیجه آزمون');
}

export async function saveWordSrsCloud(
  _uid: string,
  bookId: string,
  lessonId: string,
  word: WordItem
): Promise<void> {
  const res = await authFetch('/api/user/srs', {
    method: 'POST',
    body: JSON.stringify({ bookId, lessonId, word }),
  });
  await readJsonOrThrow(res, 'خطا در ذخیره پیشرفت لغت');
}

export async function saveDuolingoStageCloud(
  stageId: string,
  entry: DuolingoStageCloudEntry & { bookId?: string; lessonId?: string }
): Promise<void> {
  const res = await authFetch('/api/user/duolingo-progress', {
    method: 'POST',
    body: JSON.stringify({ stageId, ...entry }),
  });
  await readJsonOrThrow(res, 'خطا در ذخیره پیشرفت تمرین');
}

export async function saveDuolingoProgressBatchCloud(
  stages: Record<string, DuolingoStageCloudEntry>
): Promise<void> {
  const res = await authFetch('/api/user/duolingo-progress', {
    method: 'POST',
    body: JSON.stringify({ stages }),
  });
  await readJsonOrThrow(res, 'خطا در همگام‌سازی پیشرفت تمرین');
}

export async function saveDuolingoBookOrderCloud(
  bookOrder: DuolingoBookOrderItem[]
): Promise<void> {
  const res = await authFetch('/api/user/duolingo-progress', {
    method: 'PUT',
    body: JSON.stringify({ bookOrder }),
  });
  await readJsonOrThrow(res, 'خطا در ذخیره ترتیب کتاب‌ها');
}

// ---------- STRICTLY PRIVATE PERSONAL BOOKS ----------

export async function savePersonalBookCloud(_uid: string, book: BookData): Promise<void> {
  const res = await authFetch('/api/user/personal-books', {
    method: 'POST',
    body: JSON.stringify({ book }),
  });
  await readJsonOrThrow(res, 'خطا در ذخیره کتاب شخصی');
}

export async function loadPersonalBooksCloud(_uid: string): Promise<BookData[]> {
  try {
    const res = await authFetch('/api/user/personal-books');
    if (!res.ok) return [];
    const data = (await res.json()) as { items: BookData[] };
    return data.items;
  } catch {
    return [];
  }
}

export async function deletePersonalBookCloud(_uid: string, bookId: string): Promise<void> {
  try {
    await authFetch(`/api/user/personal-books?id=${encodeURIComponent(bookId)}`, {
      method: 'DELETE',
    });
  } catch {
    // non-fatal cleanup
  }
}

export async function saveWordToSharedDictionary(
  word: Partial<WordItem>,
  level?: string
): Promise<void> {
  try {
    await authFetch('/api/dictionary', {
      method: 'POST',
      body: JSON.stringify({ word, level }),
    });
  } catch {
    // non-fatal background dictionary contribution
  }
}
