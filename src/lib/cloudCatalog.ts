'use client';

import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import type {
  AdminUserSummary,
  BookAccessTier,
  BookData,
  BookReview,
  CustomFolder,
  GlobalMediaItem,
  LessonData,
  MediaPlaylist,
  QuizHistoryEntry,
  SubscriptionRequest,
  UserSettings,
  UserSubscription,
  WordItem,
  WordStatus,
} from '@/types';

const VALID_BOOK_LEVELS = new Set([
  'A1.1',
  'A1.2',
  'A2.1',
  'A2.2',
  'B1.1',
  'B1.2',
  'B2',
  'C1',
  'C2',
  'Other',
]);

const VALID_MEDIA_LEVELS = new Set([
  'A1.1',
  'A1.2',
  'A2.1',
  'A2.2',
  'B1.1',
  'B1.2',
  'B2',
  'C1',
  'C2',
  'All',
]);

const VALID_WORD_STATUS = new Set<WordStatus>([
  'new',
  'learning',
  'bad',
  'medium',
  'good',
  'mastered',
]);

export function toSafeId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
  if (cleaned.length >= 1) return cleaned;
  return `${fallbackPrefix}_${Date.now().toString(36)}`;
}

function clampStr(val: unknown, max: number): string {
  return String(val ?? '').slice(0, max);
}

function clampInt(val: unknown, min: number, max: number): number {
  const n = Math.floor(Number(val) || 0);
  return Math.max(min, Math.min(max, n));
}

function normalizeBookLevel(level: string): string {
  const l = String(level || '').trim();
  return VALID_BOOK_LEVELS.has(l) ? l : 'Other';
}

function normalizeMediaLevel(level: string): string {
  const l = String(level || '').trim();
  return VALID_MEDIA_LEVELS.has(l) ? l : 'All';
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
  lastDoc: QueryDocumentSnapshot | null;
  hasMore: boolean;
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
  heart?: boolean;
  star?: boolean;
  fire?: boolean;
}

// ---------- GLOBAL BOOK CATALOG (PAGINATED FOR 1000+ BOOKS) ----------

export async function listCatalogBooks(opts: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot | null;
  level?: string;
  includeUnpublished?: boolean;
}): Promise<CatalogPage<CatalogBookMeta>> {
  const pageSize = Math.min(50, Math.max(1, opts.pageSize ?? 20));
  const constraints: QueryConstraint[] = [];
  if (!opts.includeUnpublished) {
    constraints.push(where('isPublished', '==', true));
  }
  if (opts.level && opts.level !== 'all') {
    constraints.push(where('level', '==', normalizeBookLevel(opts.level)));
  }
  constraints.push(orderBy('name', 'asc'));
  constraints.push(orderBy(documentId(), 'asc'));
  if (opts.cursor) {
    constraints.push(startAfter(opts.cursor));
  }
  constraints.push(limit(pageSize + 1));

  try {
    const snap = await getDocs(query(collection(db, 'catalogBooks'), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items: CatalogBookMeta[] = docs.map((d) => {
      const data = d.data();
      const rawTier = String(data.accessTier || 'free');
      const accessTier: BookAccessTier =
        rawTier === 'subscription' || rawTier === 'paid' ? rawTier : 'free';
      return {
        id: d.id,
        name: String(data.name || d.id),
        level: String(data.level || 'Other'),
        category: String(data.category || 'عمومی'),
        description: data.description ? String(data.description) : undefined,
        coverImage: data.coverImage ? String(data.coverImage) : undefined,
        coverColor: data.coverColor ? String(data.coverColor) : '#4f46e5',
        lessonCount: Number(data.lessonCount || 0),
        wordCount: Number(data.wordCount || 0),
        isPublished: Boolean(data.isPublished),
        authorUid: String(data.authorUid || ''),
        authorName: data.authorName ? String(data.authorName) : undefined,
        accessTier,
        priceToman: Math.max(0, Math.floor(Number(data.priceToman || 0))),
        isOfficial: Boolean(data.isOfficial),
      };
    });
    return { items, lastDoc: docs[docs.length - 1] || null, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'catalogBooks');
  }
}

export async function fetchCatalogBookWithLessons(
  bookMeta: CatalogBookMeta
): Promise<BookData> {
  const path = `catalogBooks/${bookMeta.id}/lessons`;
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('orderIndex', 'asc'), limit(100))
    );
    const lessons: LessonData[] = snap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        title: String(x.title || d.id),
        isSample: Boolean(x.isSample),
        metadata: (x.metadata as Record<string, unknown>) || undefined,
        words: Array.isArray(x.words) ? (x.words as WordItem[]) : [],
        stories: Array.isArray(x.stories) ? (x.stories as LessonData['stories']) : [],
        dialogues: Array.isArray(x.dialogues) ? (x.dialogues as LessonData['dialogues']) : [],
        chats: Array.isArray(x.chats) ? (x.chats as LessonData['chats']) : [],
        letters: Array.isArray(x.letters) ? (x.letters as LessonData['letters']) : [],
        grammar: Array.isArray(x.grammar) ? (x.grammar as LessonData['grammar']) : [],
        verbs: Array.isArray(x.verbs) ? (x.verbs as LessonData['verbs']) : [],
        exercises: Array.isArray(x.exercises) ? (x.exercises as LessonData['exercises']) : [],
        quiz: (x.quiz as LessonData['quiz']) || null,
        genderTest: (x.genderTest as Record<string, unknown>) || null,
        conjugationTest: (x.conjugationTest as Record<string, unknown>) || null,
        videos: Array.isArray(x.videos) ? (x.videos as LessonData['videos']) : [],
        audioCollections: Array.isArray(x.audioCollections)
          ? (x.audioCollections as LessonData['audioCollections'])
          : [],
      };
    });
    return {
      id: bookMeta.id,
      name: bookMeta.name,
      level: bookMeta.level,
      category: bookMeta.category,
      author: bookMeta.authorName,
      source: 'downloaded',
      cloudBookId: bookMeta.id,
      accessTier: bookMeta.accessTier,
      priceToman: bookMeta.priceToman,
      isOfficial: bookMeta.isOfficial,
      description: bookMeta.description,
      coverImage: bookMeta.coverImage,
      coverColor: bookMeta.coverColor,
      lessons,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishBookToCatalog(
  book: BookData,
  authorUid: string,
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
  const safeBookId = toSafeId(book.cloudBookId || book.id, 'book');
  const safeAuthor = toSafeId(authorUid, 'user');
  const totalWords = book.lessons.reduce((s, l) => s + (l.words?.length || 0), 0);
  const accessTier: BookAccessTier =
    opts.accessTier === 'subscription' || opts.accessTier === 'paid' ? opts.accessTier : 'free';
  const priceToman = accessTier === 'paid' ? clampInt(opts.priceToman ?? 0, 0, 500000000) : 0;
  const bookPayload = {
    id: safeBookId,
    name: clampStr(book.name.trim() || 'کتاب آلمانی', 160),
    level: normalizeBookLevel(book.level),
    category: clampStr((opts.category || book.category || 'کتاب درسی').trim() || 'عمومی', 80),
    description: clampStr(opts.description ?? book.description ?? '', 800),
    coverImage: clampStr(book.coverImage || '', 500),
    coverColor: clampStr(book.coverColor || '#4f46e5', 32),
    lessonCount: clampInt(book.lessons.length, 0, 10000),
    wordCount: clampInt(totalWords, 0, 500000),
    isPublished: opts.isPublished ?? true,
    authorUid: safeAuthor,
    authorName: clampStr((opts.authorName || book.author || 'کاربر JD Deutsch').trim(), 120),
    accessTier,
    priceToman,
    isOfficial: Boolean(opts.isOfficial),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const bookRef = doc(db, 'catalogBooks', safeBookId);
  try {
    const existing = await getDoc(bookRef);
    if (existing.exists()) {
      await updateDoc(bookRef, {
        name: bookPayload.name,
        level: bookPayload.level,
        category: bookPayload.category,
        description: bookPayload.description,
        coverImage: bookPayload.coverImage,
        coverColor: bookPayload.coverColor,
        lessonCount: bookPayload.lessonCount,
        wordCount: bookPayload.wordCount,
        isPublished: bookPayload.isPublished,
        authorName: bookPayload.authorName,
        accessTier: bookPayload.accessTier,
        priceToman: bookPayload.priceToman,
        isOfficial: bookPayload.isOfficial,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(bookRef, bookPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `catalogBooks/${safeBookId}`);
  }

  // Write each lesson into its subcollection (prevents 1MB doc limit & keeps ALL JSON fields)
  for (let i = 0; i < book.lessons.length; i++) {
    const l = book.lessons[i];
    const safeLessonId = toSafeId(l.id || `lesson_${i + 1}`, `lesson_${i + 1}`);
    const lessonPath = `catalogBooks/${safeBookId}/lessons/${safeLessonId}`;
    const trimmedWords = (l.words || []).slice(0, 1000);
    const lessonRef = doc(db, 'catalogBooks', safeBookId, 'lessons', safeLessonId);
    const lessonPayload = {
      id: safeLessonId,
      bookId: safeBookId,
      title: clampStr(l.title || `Lesson ${i + 1}`, 160),
      orderIndex: clampInt(i, 0, 5000),
      isSample: Boolean(l.isSample),
      metadata: l.metadata ? JSON.parse(JSON.stringify(l.metadata)) : null,
      wordCount: clampInt(trimmedWords.length, 0, 10000),
      words: JSON.parse(JSON.stringify(trimmedWords)),
      stories: JSON.parse(JSON.stringify((l.stories || []).slice(0, 100))),
      dialogues: JSON.parse(JSON.stringify((l.dialogues || []).slice(0, 100))),
      chats: JSON.parse(JSON.stringify((l.chats || []).slice(0, 100))),
      letters: JSON.parse(JSON.stringify((l.letters || []).slice(0, 100))),
      grammar: JSON.parse(JSON.stringify((l.grammar || []).slice(0, 100))),
      verbs: JSON.parse(JSON.stringify((l.verbs || []).slice(0, 300))),
      exercises: JSON.parse(JSON.stringify((l.exercises || []).slice(0, 300))),
      quiz: l.quiz ? JSON.parse(JSON.stringify(l.quiz)) : null,
      genderTest: l.genderTest ? JSON.parse(JSON.stringify(l.genderTest)) : null,
      conjugationTest: l.conjugationTest ? JSON.parse(JSON.stringify(l.conjugationTest)) : null,
      videos: JSON.parse(JSON.stringify((l.videos || []).slice(0, 50))),
      audioCollections: JSON.parse(JSON.stringify((l.audioCollections || []).slice(0, 50))),
      authorUid: safeAuthor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      const existingLesson = await getDoc(lessonRef);
      if (existingLesson.exists()) {
        await updateDoc(lessonRef, {
          title: lessonPayload.title,
          orderIndex: lessonPayload.orderIndex,
          isSample: lessonPayload.isSample,
          metadata: lessonPayload.metadata,
          wordCount: lessonPayload.wordCount,
          words: lessonPayload.words,
          stories: lessonPayload.stories,
          dialogues: lessonPayload.dialogues,
          chats: lessonPayload.chats,
          letters: lessonPayload.letters,
          grammar: lessonPayload.grammar,
          verbs: lessonPayload.verbs,
          exercises: lessonPayload.exercises,
          quiz: lessonPayload.quiz,
          genderTest: lessonPayload.genderTest,
          conjugationTest: lessonPayload.conjugationTest,
          videos: lessonPayload.videos,
          audioCollections: lessonPayload.audioCollections,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(lessonRef, lessonPayload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, lessonPath);
    }
  }

  return {
    id: safeBookId,
    name: bookPayload.name,
    level: bookPayload.level,
    category: bookPayload.category,
    description: bookPayload.description || undefined,
    coverImage: bookPayload.coverImage || undefined,
    coverColor: bookPayload.coverColor,
    lessonCount: bookPayload.lessonCount,
    wordCount: bookPayload.wordCount,
    isPublished: bookPayload.isPublished,
    authorUid: safeAuthor,
    authorName: bookPayload.authorName,
    accessTier: bookPayload.accessTier,
    priceToman: bookPayload.priceToman,
    isOfficial: bookPayload.isOfficial,
  };
}

export async function updateCatalogBookAccess(
  bookId: string,
  accessTier: BookAccessTier,
  priceToman = 0,
  isOfficial?: boolean
): Promise<void> {
  const safeId = toSafeId(bookId);
  const payload: Record<string, unknown> = {
    accessTier,
    priceToman: accessTier === 'paid' ? clampInt(priceToman, 0, 500000000) : 0,
    updatedAt: serverTimestamp(),
  };
  if (typeof isOfficial === 'boolean') {
    payload.isOfficial = isOfficial;
  }
  try {
    await updateDoc(doc(db, 'catalogBooks', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `catalogBooks/${safeId}`);
  }
}

export async function toggleCatalogBookPublished(
  bookId: string,
  isPublished: boolean
): Promise<void> {
  const safeId = toSafeId(bookId);
  try {
    await updateDoc(doc(db, 'catalogBooks', safeId), {
      isPublished,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `catalogBooks/${safeId}`);
  }
}

export async function deleteCatalogBook(bookId: string): Promise<void> {
  const safeId = toSafeId(bookId);
  try {
    await deleteDoc(doc(db, 'catalogBooks', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `catalogBooks/${safeId}`);
  }
}

// ---------- BOOK REVIEWS & STAR RATINGS ----------

export async function listBookReviews(bookId: string): Promise<BookReview[]> {
  const safeBookId = toSafeId(bookId);
  const path = `catalogBooks/${safeBookId}/reviews`;
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(100))
    );
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        bookId: String(x.bookId || safeBookId),
        authorUid: String(x.authorUid || ''),
        authorName: String(x.authorName || 'کاربر'),
        rating: clampInt(x.rating, 1, 5),
        comment: String(x.comment || ''),
        createdAt: x.createdAt?.toMillis?.() || Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addBookReview(
  bookId: string,
  authorUid: string,
  authorName: string,
  rating: number,
  comment: string
): Promise<BookReview> {
  const safeBookId = toSafeId(bookId);
  const safeAuthor = toSafeId(authorUid, 'user');
  const reviewId = toSafeId(`rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const cleanComment = clampStr(comment.trim(), 1000);
  const cleanName = clampStr(authorName.trim() || 'کاربر JD Deutsch', 120);
  const cleanRating = clampInt(rating, 1, 5);
  const path = `catalogBooks/${safeBookId}/reviews/${reviewId}`;
  try {
    await setDoc(doc(db, 'catalogBooks', safeBookId, 'reviews', reviewId), {
      id: reviewId,
      bookId: safeBookId,
      authorUid: safeAuthor,
      authorName: cleanName,
      rating: cleanRating,
      comment: cleanComment,
      createdAt: serverTimestamp(),
    });
    return {
      id: reviewId,
      bookId: safeBookId,
      authorUid: safeAuthor,
      authorName: cleanName,
      rating: cleanRating,
      comment: cleanComment,
      createdAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteBookReview(bookId: string, reviewId: string): Promise<void> {
  const safeBookId = toSafeId(bookId);
  const safeReviewId = toSafeId(reviewId);
  try {
    await deleteDoc(doc(db, 'catalogBooks', safeBookId, 'reviews', safeReviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `catalogBooks/${safeBookId}/reviews/${safeReviewId}`);
  }
}

// ---------- SUBSCRIPTIONS & REQUESTS ----------

export async function getUserSubscription(uid: string): Promise<UserSubscription | null> {
  const safeUid = toSafeId(uid);
  try {
    const snap = await getDoc(doc(db, 'subscriptions', safeUid));
    if (!snap.exists()) return null;
    const x = snap.data();
    return {
      uid: String(x.uid || safeUid),
      email: x.email ? String(x.email) : undefined,
      displayName: x.displayName ? String(x.displayName) : undefined,
      status: (x.status === 'active' || x.status === 'revoked' ? x.status : 'expired'),
      planName: String(x.planName || 'اشتراک ویژه'),
      expiresAt: Number(x.expiresAt || 0),
      note: x.note ? String(x.note) : undefined,
      updatedBy: String(x.updatedBy || ''),
      updatedAt: x.updatedAt?.toMillis?.() || Date.now(),
    };
  } catch {
    return null;
  }
}

export async function listAllSubscriptions(): Promise<UserSubscription[]> {
  try {
    const snap = await getDocs(query(collection(db, 'subscriptions'), limit(200)));
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        uid: d.id,
        email: x.email ? String(x.email) : undefined,
        displayName: x.displayName ? String(x.displayName) : undefined,
        status: (x.status === 'active' || x.status === 'revoked' ? x.status : 'expired'),
        planName: String(x.planName || 'اشتراک ویژه'),
        expiresAt: Number(x.expiresAt || 0),
        note: x.note ? String(x.note) : undefined,
        updatedBy: String(x.updatedBy || ''),
        updatedAt: x.updatedAt?.toMillis?.() || Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subscriptions');
  }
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
  const safeUid = toSafeId(params.uid);
  const safeAdmin = toSafeId(params.adminUid, 'admin');
  const ref = doc(db, 'subscriptions', safeUid);
  const payload = {
    uid: safeUid,
    email: clampStr(params.email || '', 200),
    displayName: clampStr(params.displayName || '', 120),
    status: params.status,
    planName: clampStr(params.planName.trim() || 'اشتراک ویژه', 80),
    expiresAt: Math.max(0, Math.floor(params.expiresAt || 0)),
    note: clampStr(params.note || '', 400),
    updatedBy: safeAdmin,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `subscriptions/${safeUid}`);
  }
}

export async function submitSubscriptionRequest(params: {
  uid: string;
  email: string;
  displayName: string;
  planName: string;
  message?: string;
}): Promise<SubscriptionRequest> {
  const safeUid = toSafeId(params.uid);
  const reqId = toSafeId(`subreq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const cleanEmail = clampStr(params.email.trim(), 200);
  const cleanName = clampStr(params.displayName.trim() || 'کاربر', 120);
  const cleanPlan = clampStr(params.planName.trim() || 'اشتراک ۱ ماهه', 80);
  const cleanMessage = clampStr(params.message?.trim() || '', 600);
  try {
    await setDoc(doc(db, 'subscriptionRequests', reqId), {
      id: reqId,
      uid: safeUid,
      email: cleanEmail,
      displayName: cleanName,
      planName: cleanPlan,
      message: cleanMessage,
      status: 'pending',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: reqId,
      uid: safeUid,
      email: cleanEmail,
      displayName: cleanName,
      planName: cleanPlan,
      message: cleanMessage,
      status: 'pending',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `subscriptionRequests/${reqId}`);
  }
}

export async function listSubscriptionRequests(): Promise<SubscriptionRequest[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'subscriptionRequests'), orderBy('createdAt', 'desc'), limit(200))
    );
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        uid: String(x.uid || ''),
        email: String(x.email || ''),
        displayName: String(x.displayName || 'کاربر'),
        planName: String(x.planName || 'اشتراک ویژه'),
        message: x.message ? String(x.message) : undefined,
        status: (x.status === 'approved' || x.status === 'rejected' ? x.status : 'pending'),
        adminNote: x.adminNote ? String(x.adminNote) : undefined,
        createdAt: x.createdAt?.toMillis?.() || Date.now(),
        updatedAt: x.updatedAt?.toMillis?.() || Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subscriptionRequests');
  }
}

export async function resolveSubscriptionRequest(params: {
  req: SubscriptionRequest;
  decision: 'approved' | 'rejected';
  durationDays?: number;
  adminUid: string;
  adminNote?: string;
}): Promise<void> {
  const safeReqId = toSafeId(params.req.id);
  try {
    await updateDoc(doc(db, 'subscriptionRequests', safeReqId), {
      status: params.decision,
      adminNote: clampStr(params.adminNote || '', 400),
      updatedAt: serverTimestamp(),
    });
    if (params.decision === 'approved') {
      const days = Math.max(1, params.durationDays ?? 30);
      await setUserSubscription({
        uid: params.req.uid,
        email: params.req.email,
        displayName: params.req.displayName,
        status: 'active',
        planName: params.req.planName,
        expiresAt: Date.now() + days * 24 * 60 * 60 * 1000,
        note: params.adminNote || `تأیید درخواست ${params.req.id}`,
        adminUid: params.adminUid,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `subscriptionRequests/${safeReqId}`);
  }
}

export async function listUsersForAdmin(): Promise<AdminUserSummary[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        uid: d.id,
        email: String(x.email || ''),
        displayName: String(x.displayName || 'کاربر'),
        photoURL: x.photoURL ? String(x.photoURL) : undefined,
        role: String(x.role || 'learner'),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

// ---------- GLOBAL MEDIA CATALOG (FILMS, SERIES, AUDIO, PODCASTS) ----------

export async function listCatalogMedia(opts: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot | null;
  kind?: 'video' | 'series' | 'audio' | 'podcast';
  includeUnpublished?: boolean;
}): Promise<CatalogPage<GlobalMediaItem>> {
  const pageSize = Math.min(50, Math.max(1, opts.pageSize ?? 24));
  const constraints: QueryConstraint[] = [];
  if (!opts.includeUnpublished) {
    constraints.push(where('isPublished', '==', true));
  }
  if (opts.kind) {
    constraints.push(where('kind', '==', opts.kind));
  }
  constraints.push(orderBy('title', 'asc'));
  constraints.push(orderBy(documentId(), 'asc'));
  if (opts.cursor) {
    constraints.push(startAfter(opts.cursor));
  }
  constraints.push(limit(pageSize + 1));

  try {
    const snap = await getDocs(query(collection(db, 'catalogMedia'), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items: GlobalMediaItem[] = docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        kind: (x.kind || 'video') as GlobalMediaItem['kind'],
        title: String(x.title || d.id),
        level: String(x.level || 'All'),
        description: x.description ? String(x.description) : undefined,
        url: x.url ? String(x.url) : undefined,
        poster: x.poster ? String(x.poster) : undefined,
        coverColor: x.coverColor ? String(x.coverColor) : '#4f46e5',
        artist: x.artist ? String(x.artist) : undefined,
        duration: x.duration ? String(x.duration) : undefined,
        tags: Array.isArray(x.tags) ? (x.tags as string[]) : undefined,
        episodes: Array.isArray(x.episodes) ? (x.episodes as GlobalMediaItem['episodes']) : undefined,
        subtitles: Array.isArray(x.subtitles) ? (x.subtitles as GlobalMediaItem['subtitles']) : undefined,
        createdAt: x.createdAt?.toMillis?.() || Date.now(),
      };
    });
    return { items, lastDoc: docs[docs.length - 1] || null, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'catalogMedia');
  }
}

export async function publishMediaToCatalog(
  item: GlobalMediaItem,
  authorUid: string,
  isPublished = true
): Promise<void> {
  const safeId = toSafeId(item.id, 'media');
  const safeAuthor = toSafeId(authorUid, 'user');
  const ref = doc(db, 'catalogMedia', safeId);
  const basePayload = {
    id: safeId,
    kind: item.kind,
    title: clampStr(item.title.trim() || 'رسانه آلمانی', 160),
    level: normalizeMediaLevel(item.level),
    description: clampStr(item.description || '', 800),
    url: clampStr(item.url || '', 600),
    poster: clampStr(item.poster || '', 600),
    coverColor: clampStr(item.coverColor || '#4f46e5', 32),
    artist: clampStr(item.artist || '', 120),
    duration: clampStr(item.duration || '', 40),
    tags: (item.tags || []).slice(0, 20).map((t) => clampStr(t, 40)),
    episodes: JSON.parse(JSON.stringify((item.episodes || []).slice(0, 300))),
    subtitles: JSON.parse(JSON.stringify((item.subtitles || []).slice(0, 500))),
    isPublished,
    authorUid: safeAuthor,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        kind: basePayload.kind,
        title: basePayload.title,
        level: basePayload.level,
        description: basePayload.description,
        url: basePayload.url,
        poster: basePayload.poster,
        coverColor: basePayload.coverColor,
        artist: basePayload.artist,
        duration: basePayload.duration,
        tags: basePayload.tags,
        episodes: basePayload.episodes,
        subtitles: basePayload.subtitles,
        isPublished: basePayload.isPublished,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, basePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `catalogMedia/${safeId}`);
  }
}

export async function deleteCatalogMedia(mediaId: string): Promise<void> {
  const safeId = toSafeId(mediaId);
  try {
    await deleteDoc(doc(db, 'catalogMedia', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `catalogMedia/${safeId}`);
  }
}

export async function fetchAdminStats(): Promise<{
  books: number;
  media: number;
  users: number;
}> {
  try {
    const [bCount, mCount, uCount] = await Promise.all([
      getCountFromServer(collection(db, 'catalogBooks')),
      getCountFromServer(collection(db, 'catalogMedia')),
      getCountFromServer(collection(db, 'users')),
    ]);
    return {
      books: bCount.data().count,
      media: mCount.data().count,
      users: uCount.data().count,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'adminStats');
  }
}

// ---------- PER-USER CLOUD SYNC ----------

export async function loadUserCloudBundle(uid: string): Promise<{
  state: UserCloudState | null;
  folders: CustomFolder[];
  playlists: MediaPlaylist[];
  quizHistory: QuizHistoryEntry[];
  srsMap: Record<string, WordSrsRecord>;
}> {
  const safeUid = toSafeId(uid);
  try {
    const [stateSnap, foldersSnap, playlistsSnap, quizSnap, srsSnap] = await Promise.all([
      getDoc(doc(db, 'users', safeUid, 'state', 'main')),
      getDocs(query(collection(db, 'users', safeUid, 'folders'), limit(50))),
      getDocs(query(collection(db, 'users', safeUid, 'playlists'), limit(50))),
      getDocs(query(collection(db, 'users', safeUid, 'quizHistory'), limit(60))),
      getDocs(query(collection(db, 'users', safeUid, 'srs'), limit(500))),
    ]);

    const stateData = stateSnap.exists() ? (stateSnap.data() as UserCloudState) : null;
    const folders: CustomFolder[] = foldersSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        name: String(x.name || 'پوشه'),
        color: String(x.color || '#6366f1'),
        items: Array.isArray(x.items) ? x.items : [],
      };
    });
    const playlists: MediaPlaylist[] = playlistsSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        name: String(x.name || 'پلی‌لیست'),
        description: x.description ? String(x.description) : undefined,
        color: String(x.color || '#4f46e5'),
        items: Array.isArray(x.items) ? x.items : [],
        createdAt: x.createdAt?.toMillis?.() || Date.now(),
      };
    });
    const quizHistory: QuizHistoryEntry[] = quizSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          date: Number(x.date || Date.now()),
          bookId: String(x.bookId || ''),
          lessonId: String(x.lessonId || ''),
          mode: String(x.mode || 'quiz'),
          correct: Number(x.correct || 0),
          total: Number(x.total || 0),
          pct: Number(x.pct || 0),
        };
      })
      .sort((a, b) => b.date - a.date);

    const srsMap: Record<string, WordSrsRecord> = {};
    for (const d of srsSnap.docs) {
      const x = d.data();
      const rec: WordSrsRecord = {
        ownerUid: safeUid,
        bookId: String(x.bookId || ''),
        lessonId: String(x.lessonId || ''),
        wordId: String(x.wordId || ''),
        status: (VALID_WORD_STATUS.has(x.status) ? x.status : 'new') as WordStatus,
        box: clampInt(x.box, 1, 5),
        nextReview: Number(x.nextReview || 0),
        correctCount: clampInt(x.correctCount, 0, 100000),
        wrongCount: clampInt(x.wrongCount, 0, 100000),
        streak: clampInt(x.streak, 0, 100000),
        heart: Boolean(x.heart),
        star: Boolean(x.star),
        fire: Boolean(x.fire),
      };
      srsMap[`${rec.bookId}:${rec.lessonId}:${rec.wordId}`] = rec;
    }

    return { state: stateData, folders, playlists, quizHistory, srsMap };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${safeUid}`);
  }
}

export async function saveUserCloudState(
  uid: string,
  payload: UserCloudState
): Promise<void> {
  const safeUid = toSafeId(uid);
  const path = `users/${safeUid}/state/main`;
  const ref = doc(db, 'users', safeUid, 'state', 'main');
  const data = {
    ownerUid: safeUid,
    activeBookId: clampStr(payload.activeBookId || '', 128),
    activeLessonId: clampStr(payload.activeLessonId || '', 128),
    theme: payload.theme === 'light' ? 'light' : 'dark',
    dailyStreak: clampInt(payload.dailyStreak, 0, 100000),
    totalXp: clampInt(payload.totalXp, 0, 100000000),
    reviewedToday: clampInt(payload.reviewedToday, 0, 50000),
    lastStudyDate: clampStr(payload.lastStudyDate || '', 20),
    settings: payload.settings ? JSON.parse(JSON.stringify(payload.settings)) : {},
    grammarSeen: payload.grammarSeen ? JSON.parse(JSON.stringify(payload.grammarSeen)) : {},
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        activeBookId: data.activeBookId,
        activeLessonId: data.activeLessonId,
        theme: data.theme,
        dailyStreak: data.dailyStreak,
        totalXp: data.totalXp,
        reviewedToday: data.reviewedToday,
        lastStudyDate: data.lastStudyDate,
        settings: data.settings,
        grammarSeen: data.grammarSeen,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, data);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserFolderCloud(uid: string, folder: CustomFolder): Promise<void> {
  const safeUid = toSafeId(uid);
  const safeId = toSafeId(folder.id, 'folder');
  const ref = doc(db, 'users', safeUid, 'folders', safeId);
  const payload = {
    id: safeId,
    ownerUid: safeUid,
    name: clampStr(folder.name.trim() || 'پوشه', 100),
    color: clampStr(folder.color || '#6366f1', 32),
    items: JSON.parse(JSON.stringify((folder.items || []).slice(0, 500))),
    updatedAt: serverTimestamp(),
  };
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        name: payload.name,
        color: payload.color,
        items: payload.items,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}/folders/${safeId}`);
  }
}

export async function deleteUserFolderCloud(uid: string, folderId: string): Promise<void> {
  const safeUid = toSafeId(uid);
  const safeId = toSafeId(folderId);
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'folders', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${safeUid}/folders/${safeId}`);
  }
}

export async function saveUserPlaylistCloud(uid: string, pl: MediaPlaylist): Promise<void> {
  const safeUid = toSafeId(uid);
  const safeId = toSafeId(pl.id, 'pl');
  const ref = doc(db, 'users', safeUid, 'playlists', safeId);
  const payload = {
    id: safeId,
    ownerUid: safeUid,
    name: clampStr(pl.name.trim() || 'پلی‌لیست', 100),
    description: clampStr(pl.description || '', 300),
    color: clampStr(pl.color || '#4f46e5', 32),
    items: JSON.parse(JSON.stringify((pl.items || []).slice(0, 500))),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        name: payload.name,
        description: payload.description,
        color: payload.color,
        items: payload.items,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}/playlists/${safeId}`);
  }
}

export async function deleteUserPlaylistCloud(uid: string, playlistId: string): Promise<void> {
  const safeUid = toSafeId(uid);
  const safeId = toSafeId(playlistId);
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'playlists', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${safeUid}/playlists/${safeId}`);
  }
}

export async function saveUserQuizCloud(uid: string, entry: QuizHistoryEntry): Promise<void> {
  const safeUid = toSafeId(uid);
  const safeId = toSafeId(entry.id, 'quiz');
  try {
    await setDoc(doc(db, 'users', safeUid, 'quizHistory', safeId), {
      id: safeId,
      ownerUid: safeUid,
      bookId: clampStr(entry.bookId, 128),
      lessonId: clampStr(entry.lessonId, 128),
      mode: clampStr(entry.mode || 'quiz', 60),
      correct: clampInt(entry.correct, 0, 1000),
      total: clampInt(entry.total, 0, 1000),
      pct: clampInt(entry.pct, 0, 100),
      date: Math.max(0, Math.floor(entry.date || Date.now())),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${safeUid}/quizHistory/${safeId}`);
  }
}

export async function saveWordSrsCloud(
  uid: string,
  bookId: string,
  lessonId: string,
  word: WordItem
): Promise<void> {
  const safeUid = toSafeId(uid);
  const safeBook = toSafeId(bookId, 'b');
  const safeLesson = toSafeId(lessonId, 'l');
  const safeWord = toSafeId(word.id, 'w');
  const wordKey = toSafeId(`${safeBook}_${safeLesson}_${safeWord}`, 'srs');
  const ref = doc(db, 'users', safeUid, 'srs', wordKey);
  const status: WordStatus = VALID_WORD_STATUS.has(word.status) ? word.status : 'new';
  const payload = {
    ownerUid: safeUid,
    bookId: safeBook,
    lessonId: safeLesson,
    wordId: safeWord,
    status,
    box: clampInt(word.srs?.box ?? 1, 1, 5),
    nextReview: Math.max(0, Math.floor(word.srs?.nextReview ?? 0)),
    correctCount: clampInt(word.srs?.correctCount ?? 0, 0, 100000),
    wrongCount: clampInt(word.srs?.wrongCount ?? 0, 0, 100000),
    streak: clampInt(word.srs?.streak ?? 0, 0, 100000),
    heart: Boolean(word.heart),
    star: Boolean(word.star),
    fire: Boolean(word.fire),
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        status: payload.status,
        box: payload.box,
        nextReview: payload.nextReview,
        correctCount: payload.correctCount,
        wrongCount: payload.wrongCount,
        streak: payload.streak,
        heart: payload.heart,
        star: payload.star,
        fire: payload.fire,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}/srs/${wordKey}`);
  }
}

// ---------- USER'S OWN SUBSCRIPTION REQUESTS (WITH ADMIN REPLY) ----------

export async function listMySubscriptionRequests(uid: string): Promise<SubscriptionRequest[]> {
  const safeUid = toSafeId(uid);
  try {
    const snap = await getDocs(
      query(collection(db, 'subscriptionRequests'), where('uid', '==', safeUid), limit(25))
    );
    return snap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          uid: String(x.uid || safeUid),
          email: String(x.email || ''),
          displayName: String(x.displayName || 'کاربر'),
          planName: String(x.planName || 'اشتراک ویژه'),
          message: x.message ? String(x.message) : undefined,
          status: (x.status === 'approved' || x.status === 'rejected' ? x.status : 'pending') as
            | 'pending'
            | 'approved'
            | 'rejected',
          adminNote: x.adminNote ? String(x.adminNote) : undefined,
          createdAt: x.createdAt?.toMillis?.() || Date.now(),
          updatedAt: x.updatedAt?.toMillis?.() || Date.now(),
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

// ---------- STRICTLY PRIVATE PERSONAL BOOKS (OWNER-ONLY) ----------

export async function savePersonalBookCloud(uid: string, book: BookData): Promise<void> {
  const safeUid = toSafeId(uid);
  const safeBookId = toSafeId(book.id, 'pbook');
  const totalWords = (book.lessons || []).reduce((sum, l) => sum + (l.words?.length || 0), 0);
  const bookRef = doc(db, 'users', safeUid, 'personalBooks', safeBookId);
  const bookPayload: Record<string, unknown> = {
    id: safeBookId,
    ownerUid: safeUid,
    name: clampStr(book.name || 'کتاب جدید', 160),
    level: VALID_BOOK_LEVELS.has(book.level) ? book.level : 'Other',
    category: clampStr(book.category || 'کتاب درسی', 80),
    lessonCount: clampInt(book.lessons?.length || 0, 0, 10000),
    wordCount: clampInt(totalWords, 0, 500000),
    updatedAt: serverTimestamp(),
  };
  if (book.description) bookPayload.description = clampStr(book.description, 800);
  if (book.coverColor) bookPayload.coverColor = clampStr(book.coverColor, 32);
  if (book.coverImage) bookPayload.coverImage = clampStr(book.coverImage, 500);
  if (book.author) bookPayload.author = clampStr(book.author, 120);

  try {
    await setDoc(bookRef, bookPayload);
    for (let i = 0; i < (book.lessons || []).length; i++) {
      const lesson = book.lessons[i];
      const safeLessonId = toSafeId(lesson.id, `l${i + 1}`);
      const lessonRef = doc(db, 'users', safeUid, 'personalBooks', safeBookId, 'lessons', safeLessonId);
      const lessonPayload: Record<string, unknown> = {
        id: safeLessonId,
        ownerUid: safeUid,
        bookId: safeBookId,
        title: clampStr(lesson.title || `Lektion ${i + 1}`, 160),
        orderIndex: clampInt(i, 0, 5000),
        isSample: Boolean(lesson.isSample),
        words: (lesson.words || []).slice(0, 1000),
        stories: (lesson.stories || []).slice(0, 100),
        dialogues: (lesson.dialogues || []).slice(0, 100),
        chats: (lesson.chats || []).slice(0, 100),
        letters: (lesson.letters || []).slice(0, 100),
        grammar: (lesson.grammar || []).slice(0, 100),
        verbs: (lesson.verbs || []).slice(0, 300),
        exercises: (lesson.exercises || []).slice(0, 300),
        videos: (lesson.videos || []).slice(0, 50),
        audioCollections: (lesson.audioCollections || []).slice(0, 50),
        updatedAt: serverTimestamp(),
      };
      if (lesson.metadata) lessonPayload.metadata = lesson.metadata;
      if (lesson.quiz) lessonPayload.quiz = lesson.quiz;
      if (lesson.genderTest) lessonPayload.genderTest = lesson.genderTest;
      if (lesson.conjugationTest) lessonPayload.conjugationTest = lesson.conjugationTest;
      const stripUndefined = (val: unknown): unknown => {
        if (Array.isArray(val)) return val.map(stripUndefined);
        if (val && typeof val === 'object' && Object.getPrototypeOf(val) === Object.prototype) {
          const out: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
            if (v !== undefined) out[k] = stripUndefined(v);
          }
          return out;
        }
        return val;
      };
      const cleaned = stripUndefined(lessonPayload) as Record<string, unknown>;
      cleaned.updatedAt = serverTimestamp();
      await setDoc(lessonRef, cleaned);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}/personalBooks/${safeBookId}`);
  }
}

export async function loadPersonalBooksCloud(uid: string): Promise<BookData[]> {
  const safeUid = toSafeId(uid);
  try {
    const booksSnap = await getDocs(
      query(collection(db, 'users', safeUid, 'personalBooks'), limit(100))
    );
    const out: BookData[] = [];
    for (const bd of booksSnap.docs) {
      const x = bd.data();
      const lessonsSnap = await getDocs(
        query(
          collection(db, 'users', safeUid, 'personalBooks', bd.id, 'lessons'),
          orderBy('orderIndex', 'asc'),
          limit(200)
        )
      );
      const lessons: LessonData[] = lessonsSnap.docs.map((ld) => {
        const l = ld.data();
        return {
          id: ld.id,
          title: String(l.title || ld.id),
          isSample: Boolean(l.isSample),
          metadata: (l.metadata as Record<string, unknown> | undefined) || undefined,
          words: Array.isArray(l.words) ? (l.words as LessonData['words']) : [],
          stories: Array.isArray(l.stories) ? (l.stories as LessonData['stories']) : [],
          dialogues: Array.isArray(l.dialogues) ? (l.dialogues as LessonData['dialogues']) : [],
          chats: Array.isArray(l.chats) ? (l.chats as LessonData['chats']) : [],
          letters: Array.isArray(l.letters) ? (l.letters as LessonData['letters']) : [],
          grammar: Array.isArray(l.grammar) ? (l.grammar as LessonData['grammar']) : [],
          verbs: Array.isArray(l.verbs) ? (l.verbs as LessonData['verbs']) : [],
          exercises: Array.isArray(l.exercises) ? (l.exercises as LessonData['exercises']) : [],
          quiz: (l.quiz as LessonData['quiz']) || undefined,
          genderTest: (l.genderTest as LessonData['genderTest']) || undefined,
          conjugationTest: (l.conjugationTest as LessonData['conjugationTest']) || undefined,
          videos: Array.isArray(l.videos) ? (l.videos as LessonData['videos']) : [],
          audioCollections: Array.isArray(l.audioCollections)
            ? (l.audioCollections as LessonData['audioCollections'])
            : [],
        };
      });
      out.push({
        id: bd.id,
        name: String(x.name || 'کتاب شخصی'),
        level: String(x.level || 'Other'),
        category: String(x.category || 'کتاب درسی'),
        description: x.description ? String(x.description) : undefined,
        coverColor: x.coverColor ? String(x.coverColor) : '#4f46e5',
        coverImage: x.coverImage ? String(x.coverImage) : undefined,
        author: x.author ? String(x.author) : undefined,
        source: 'created',
        updatedAt: x.updatedAt?.toMillis?.() || Date.now(),
        createdAt: x.updatedAt?.toMillis?.() || Date.now(),
        lessons,
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function deletePersonalBookCloud(uid: string, bookId: string): Promise<void> {
  const safeUid = toSafeId(uid);
  const safeBookId = toSafeId(bookId, 'pbook');
  try {
    const lessonsSnap = await getDocs(
      query(collection(db, 'users', safeUid, 'personalBooks', safeBookId, 'lessons'), limit(200))
    );
    for (const ld of lessonsSnap.docs) {
      await deleteDoc(doc(db, 'users', safeUid, 'personalBooks', safeBookId, 'lessons', ld.id));
    }
    await deleteDoc(doc(db, 'users', safeUid, 'personalBooks', safeBookId));
  } catch {
    // non-fatal cleanup
  }
}

