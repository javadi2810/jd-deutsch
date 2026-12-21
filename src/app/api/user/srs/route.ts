import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { userSrs } from '@/db/schema.ts';
import {
  clampInt,
  sanitizeId,
  upsertUserFromToken,
  verifyBearerRequest,
} from '@/lib/auth-server.ts';
import { isSupabaseRestConfigured, sbInsert } from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

const VALID_STATUS = new Set(['new', 'learning', 'bad', 'medium', 'good', 'mastered']);
const VALID_RATINGS = new Set(['', 'bad', 'medium', 'good', 'easy']);
const VALID_SOURCES = new Set(['', 'flashcard', 'duolingo', 'review']);

function clampFloat(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Number(n.toFixed(2))));
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !decoded.email_verified) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await upsertUserFromToken(decoded);
    const body = (await req.json()) as {
      bookId?: string;
      lessonId?: string;
      word?: {
        id?: string;
        status?: string;
        srs?: {
          box?: number;
          nextReview?: number;
          correctCount?: number;
          wrongCount?: number;
          streak?: number;
          easeFactor?: number;
          intervalDays?: number;
          lapses?: number;
          repetitions?: number;
          lastRating?: string;
          lastReview?: number;
          lastSource?: string;
          practiceCount?: number;
          lastPracticeAt?: number;
        };
        heart?: boolean;
        star?: boolean;
        fire?: boolean;
      };
    };

    const word = body.word;
    if (!word) {
      return NextResponse.json({ error: 'Missing word payload.' }, { status: 400 });
    }

    const safeBook = sanitizeId(body.bookId || '', 'b');
    const safeLesson = sanitizeId(body.lessonId || '', 'l');
    const safeWord = sanitizeId(word.id || '', 'w');
    const wordKey = sanitizeId(`${safeBook}_${safeLesson}_${safeWord}`, 'srs');
    const status = VALID_STATUS.has(String(word.status)) ? String(word.status) : 'new';
    const lastRatingRaw = String(word.srs?.lastRating || '');
    const lastRating = VALID_RATINGS.has(lastRatingRaw) ? lastRatingRaw : '';
    const lastSourceRaw = String(word.srs?.lastSource || '');
    const lastSource = VALID_SOURCES.has(lastSourceRaw) ? lastSourceRaw : '';
    const now = new Date();

    const record = {
      uid: decoded.uid,
      wordKey,
      bookId: safeBook,
      lessonId: safeLesson,
      wordId: safeWord,
      status,
      box: clampInt(word.srs?.box ?? 1, 1, 5),
      nextReview: Math.max(0, Math.floor(Number(word.srs?.nextReview) || 0)),
      correctCount: clampInt(word.srs?.correctCount ?? 0, 0, 100000),
      wrongCount: clampInt(word.srs?.wrongCount ?? 0, 0, 100000),
      streak: clampInt(word.srs?.streak ?? 0, 0, 100000),
      easeFactor: clampFloat(word.srs?.easeFactor, 1.3, 3.5, 2.5),
      intervalDays: clampFloat(word.srs?.intervalDays, 0, 3650, 0),
      lapses: clampInt(word.srs?.lapses ?? 0, 0, 100000),
      repetitions: clampInt(word.srs?.repetitions ?? 0, 0, 100000),
      lastRating,
      lastReview: Math.max(0, Math.floor(Number(word.srs?.lastReview) || 0)),
      lastSource,
      practiceCount: clampInt(word.srs?.practiceCount ?? 0, 0, 100000),
      lastPracticeAt: Math.max(0, Math.floor(Number(word.srs?.lastPracticeAt) || 0)),
      heart: Boolean(word.heart),
      star: Boolean(word.star),
      fire: Boolean(word.fire),
      updatedAt: now,
    };

    if (isSupabaseRestConfigured()) {
      await sbInsert(
        'user_srs',
        {
          uid: record.uid,
          word_key: record.wordKey,
          book_id: record.bookId,
          lesson_id: record.lessonId,
          word_id: record.wordId,
          status: record.status,
          box: record.box,
          next_review: record.nextReview,
          correct_count: record.correctCount,
          wrong_count: record.wrongCount,
          streak: record.streak,
          ease_factor: record.easeFactor,
          interval_days: record.intervalDays,
          lapses: record.lapses,
          repetitions: record.repetitions,
          last_rating: record.lastRating,
          last_review: record.lastReview,
          last_source: record.lastSource,
          practice_count: record.practiceCount,
          last_practice_at: record.lastPracticeAt,
          heart: record.heart,
          star: record.star,
          fire: record.fire,
          updated_at: now.toISOString(),
        },
        { upsert: true, onConflict: 'uid,word_key' }
      );
      return NextResponse.json({ ok: true });
    }

    await db
      .insert(userSrs)
      .values(record)
      .onConflictDoUpdate({
        target: [userSrs.uid, userSrs.wordKey],
        set: {
          status: record.status,
          box: record.box,
          nextReview: record.nextReview,
          correctCount: record.correctCount,
          wrongCount: record.wrongCount,
          streak: record.streak,
          easeFactor: record.easeFactor,
          intervalDays: record.intervalDays,
          lapses: record.lapses,
          repetitions: record.repetitions,
          lastRating: record.lastRating,
          lastReview: record.lastReview,
          lastSource: record.lastSource,
          practiceCount: record.practiceCount,
          lastPracticeAt: record.lastPracticeAt,
          heart: record.heart,
          star: record.star,
          fire: record.fire,
          updatedAt: now,
        },
      });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('POST /api/user/srs error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}
