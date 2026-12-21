import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import {
  userDuolingoProgress,
  userFolders,
  userPlaylists,
  userQuizHistory,
  userSrs,
  userState,
} from '@/db/schema.ts';
import {
  clampInt,
  clampStr,
  upsertUserFromToken,
  verifyBearerRequest,
} from '@/lib/auth-server.ts';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await upsertUserFromToken(decoded);
    const uid = decoded.uid;

    const [stateRows, folderRows, playlistRows, quizRows, srsRows, duoRows] = await Promise.all([
      db.select().from(userState).where(eq(userState.uid, uid)).limit(1),
      db.select().from(userFolders).where(eq(userFolders.uid, uid)).limit(100),
      db.select().from(userPlaylists).where(eq(userPlaylists.uid, uid)).limit(50),
      db
        .select()
        .from(userQuizHistory)
        .where(eq(userQuizHistory.uid, uid))
        .orderBy(desc(userQuizHistory.dateMs))
        .limit(60),
      db.select().from(userSrs).where(eq(userSrs.uid, uid)).limit(5000),
      db.select().from(userDuolingoProgress).where(eq(userDuolingoProgress.uid, uid)).limit(5000),
    ]);

    const s = stateRows[0];
    const srsMap: Record<string, unknown> = {};
    for (const x of srsRows) {
      srsMap[`${x.bookId}:${x.lessonId}:${x.wordId}`] = {
        ownerUid: uid,
        bookId: x.bookId,
        lessonId: x.lessonId,
        wordId: x.wordId,
        status: x.status,
        box: x.box,
        nextReview: Number(x.nextReview || 0),
        correctCount: x.correctCount,
        wrongCount: x.wrongCount,
        streak: x.streak,
        easeFactor: Number(x.easeFactor ?? 2.5),
        intervalDays: Number(x.intervalDays ?? 0),
        lapses: Number(x.lapses ?? 0),
        repetitions: Number(x.repetitions ?? 0),
        lastRating: x.lastRating || undefined,
        lastReview: Number(x.lastReview || 0) || undefined,
        lastSource: x.lastSource || undefined,
        practiceCount: Number(x.practiceCount ?? 0),
        lastPracticeAt: Number(x.lastPracticeAt || 0) || undefined,
        heart: Boolean(x.heart),
        star: Boolean(x.star),
        fire: Boolean(x.fire),
      };
    }

    const duolingoProgress: Record<string, { stars: number; bestAccuracy: number; completedAt: number }> = {};
    for (const d of duoRows) {
      duolingoProgress[d.stageId] = {
        stars: clampInt(d.stars, 0, 3),
        bestAccuracy: clampInt(d.bestAccuracy, 0, 100),
        completedAt: Number(d.completedAt || d.updatedAt.getTime()),
      };
    }

    return NextResponse.json({
      state: s
        ? {
            activeBookId: s.activeBookId || undefined,
            activeLessonId: s.activeLessonId || undefined,
            theme: s.theme === 'light' ? 'light' : 'dark',
            dailyStreak: s.dailyStreak,
            totalXp: s.totalXp,
            reviewedToday: s.reviewedToday,
            lastStudyDate: s.lastStudyDate || undefined,
            settings: s.settings || {},
            grammarSeen: s.grammarSeen || {},
            duolingoBookOrder: Array.isArray(s.duolingoBookOrder) ? s.duolingoBookOrder : [],
          }
        : null,
      folders: folderRows.map((f) => ({
        id: f.id,
        name: f.name,
        color: f.color,
        section: f.section || undefined,
        bookId: f.bookId || undefined,
        lessonId: f.lessonId || undefined,
        items: Array.isArray(f.items) ? f.items : [],
      })),
      playlists: playlistRows.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description || undefined,
        color: p.color,
        items: Array.isArray(p.items) ? p.items : [],
        createdAt: p.createdAt.getTime(),
      })),
      quizHistory: quizRows.map((q) => ({
        id: q.id,
        date: Number(q.dateMs || q.createdAt.getTime()),
        bookId: q.bookId,
        lessonId: q.lessonId,
        mode: q.mode,
        correct: q.correct,
        total: q.total,
        pct: q.pct,
      })),
      srsMap,
      duolingoProgress,
    });
  } catch (error) {
    console.error('GET /api/user/sync error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !decoded.email_verified) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await upsertUserFromToken(decoded);
    const body = (await req.json()) as {
      activeBookId?: string;
      activeLessonId?: string;
      theme?: string;
      dailyStreak?: number;
      totalXp?: number;
      reviewedToday?: number;
      lastStudyDate?: string;
      settings?: Record<string, unknown>;
      grammarSeen?: Record<string, boolean>;
      duolingoBookOrder?: Array<{ bookId: string; enabled: boolean }>;
    };

    const safeBookOrder = Array.isArray(body.duolingoBookOrder)
      ? body.duolingoBookOrder
          .slice(0, 200)
          .filter((x) => x && typeof x.bookId === 'string')
          .map((x) => ({ bookId: clampStr(x.bookId, 128), enabled: x.enabled !== false }))
      : undefined;

    const now = new Date();
    const record = {
      uid: decoded.uid,
      activeBookId: clampStr(body.activeBookId || '', 128),
      activeLessonId: clampStr(body.activeLessonId || '', 128),
      theme: body.theme === 'light' ? 'light' : 'dark',
      dailyStreak: clampInt(body.dailyStreak, 0, 100000),
      totalXp: clampInt(body.totalXp, 0, 100000000),
      reviewedToday: clampInt(body.reviewedToday, 0, 50000),
      lastStudyDate: clampStr(body.lastStudyDate || '', 20),
      settings: body.settings && typeof body.settings === 'object' ? body.settings : {},
      grammarSeen:
        body.grammarSeen && typeof body.grammarSeen === 'object' ? body.grammarSeen : {},
      ...(safeBookOrder !== undefined ? { duolingoBookOrder: safeBookOrder } : {}),
      updatedAt: now,
    };

    await db
      .insert(userState)
      .values(record)
      .onConflictDoUpdate({
        target: userState.uid,
        set: {
          activeBookId: record.activeBookId,
          activeLessonId: record.activeLessonId,
          theme: record.theme,
          dailyStreak: record.dailyStreak,
          totalXp: record.totalXp,
          reviewedToday: record.reviewedToday,
          lastStudyDate: record.lastStudyDate,
          settings: record.settings,
          grammarSeen: record.grammarSeen,
          ...(safeBookOrder !== undefined ? { duolingoBookOrder: safeBookOrder } : {}),
          updatedAt: now,
        },
      });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('PUT /api/user/sync error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}
