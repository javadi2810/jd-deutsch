import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { userSrs } from '@/db/schema.ts';
import {
  clampInt,
  sanitizeId,
  upsertUserFromToken,
  verifyBearerRequest,
} from '@/lib/auth-server.ts';

export const runtime = 'nodejs';

const VALID_STATUS = new Set(['new', 'learning', 'bad', 'medium', 'good', 'mastered']);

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
      heart: Boolean(word.heart),
      star: Boolean(word.star),
      fire: Boolean(word.fire),
      updatedAt: now,
    };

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
