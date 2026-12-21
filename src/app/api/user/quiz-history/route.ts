import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { userQuizHistory } from '@/db/schema.ts';
import {
  clampInt,
  clampStr,
  sanitizeId,
  upsertUserFromToken,
  verifyBearerRequest,
} from '@/lib/auth-server.ts';
import { isSupabaseRestConfigured, sbInsert } from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !decoded.email_verified) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await upsertUserFromToken(decoded);
    const body = (await req.json()) as {
      id?: string;
      bookId?: string;
      lessonId?: string;
      mode?: string;
      correct?: number;
      total?: number;
      pct?: number;
      date?: number;
    };
    const safeId = sanitizeId(body.id || '', 'quiz');
    const now = new Date();
    const record = {
      uid: decoded.uid,
      id: safeId,
      bookId: clampStr(body.bookId || '', 128),
      lessonId: clampStr(body.lessonId || '', 128),
      mode: clampStr(body.mode || 'quiz', 60),
      correct: clampInt(body.correct, 0, 1000),
      total: clampInt(body.total, 0, 1000),
      pct: clampInt(body.pct, 0, 100),
      dateMs: Math.max(0, Math.floor(Number(body.date) || Date.now())),
      createdAt: now,
    };

    if (isSupabaseRestConfigured()) {
      await sbInsert(
        'user_quiz_history',
        {
          uid: record.uid,
          id: record.id,
          book_id: record.bookId,
          lesson_id: record.lessonId,
          mode: record.mode,
          correct: record.correct,
          total: record.total,
          pct: record.pct,
          date_ms: record.dateMs,
          created_at: now.toISOString(),
        },
        { ignoreDuplicates: true, onConflict: 'uid,id' }
      );
      return NextResponse.json({ ok: true, id: safeId });
    }

    await db
      .insert(userQuizHistory)
      .values(record)
      .onConflictDoNothing({ target: [userQuizHistory.uid, userQuizHistory.id] });

    return NextResponse.json({ ok: true, id: safeId });
  } catch (error) {
    console.error('POST /api/user/quiz-history error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}
