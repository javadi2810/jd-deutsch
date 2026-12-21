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
import {
  isSupabaseRestConfigured,
  sbInsert,
  sbSelect,
  sbSelectOne,
  toMillis,
} from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await upsertUserFromToken(decoded);
    const uid = decoded.uid;

    if (isSupabaseRestConfigured()) {
      const [s, folderRows, playlistRows, quizRows, srsRows, duoRows] = await Promise.all([
        sbSelectOne<Record<string, unknown>>('user_state', {
          select: '*',
          uid: `eq.${uid}`,
        }),
        sbSelect<Record<string, unknown>>('user_folders', {
          select: '*',
          uid: `eq.${uid}`,
          limit: '100',
        }),
        sbSelect<Record<string, unknown>>('user_playlists', {
          select: '*',
          uid: `eq.${uid}`,
          limit: '50',
        }),
        sbSelect<Record<string, unknown>>('user_quiz_history', {
          select: '*',
          uid: `eq.${uid}`,
          order: 'date_ms.desc',
          limit: '60',
        }),
        sbSelect<Record<string, unknown>>('user_srs', {
          select: '*',
          uid: `eq.${uid}`,
          limit: '5000',
        }),
        sbSelect<Record<string, unknown>>('user_duolingo_progress', {
          select: '*',
          uid: `eq.${uid}`,
          limit: '5000',
        }),
      ]);

      const srsMap: Record<string, unknown> = {};
      for (const x of srsRows) {
        const bId = String(x.book_id || '');
        const lId = String(x.lesson_id || '');
        const wId = String(x.word_id || '');
        srsMap[`${bId}:${lId}:${wId}`] = {
          ownerUid: uid,
          bookId: bId,
          lessonId: lId,
          wordId: wId,
          status: String(x.status || 'new'),
          box: Number(x.box || 1),
          nextReview: Number(x.next_review || 0),
          correctCount: Number(x.correct_count || 0),
          wrongCount: Number(x.wrong_count || 0),
          streak: Number(x.streak || 0),
          easeFactor: Number(x.ease_factor ?? 2.5),
          intervalDays: Number(x.interval_days ?? 0),
          lapses: Number(x.lapses ?? 0),
          repetitions: Number(x.repetitions ?? 0),
          lastRating: x.last_rating ? String(x.last_rating) : undefined,
          lastReview: Number(x.last_review || 0) || undefined,
          lastSource: x.last_source ? String(x.last_source) : undefined,
          practiceCount: Number(x.practice_count ?? 0),
          lastPracticeAt: Number(x.last_practice_at || 0) || undefined,
          heart: Boolean(x.heart),
          star: Boolean(x.star),
          fire: Boolean(x.fire),
        };
      }

      const duolingoProgress: Record<
        string,
        { stars: number; bestAccuracy: number; completedAt: number }
      > = {};
      for (const d of duoRows) {
        duolingoProgress[String(d.stage_id || '')] = {
          stars: clampInt(d.stars, 0, 3),
          bestAccuracy: clampInt(d.best_accuracy, 0, 100),
          completedAt: Number(d.completed_at || toMillis(d.updated_at)),
        };
      }

      return NextResponse.json({
        state: s
          ? {
              activeBookId: s.active_book_id ? String(s.active_book_id) : undefined,
              activeLessonId: s.active_lesson_id ? String(s.active_lesson_id) : undefined,
              theme: s.theme === 'light' ? 'light' : 'dark',
              dailyStreak: Number(s.daily_streak || 0),
              totalXp: Number(s.total_xp || 0),
              reviewedToday: Number(s.reviewed_today || 0),
              lastStudyDate: s.last_study_date ? String(s.last_study_date) : undefined,
              settings: (s.settings && typeof s.settings === 'object' ? s.settings : {}) as Record<
                string,
                unknown
              >,
              grammarSeen: (s.grammar_seen && typeof s.grammar_seen === 'object'
                ? s.grammar_seen
                : {}) as Record<string, boolean>,
              duolingoBookOrder: Array.isArray(s.duolingo_book_order) ? s.duolingo_book_order : [],
            }
          : null,
        folders: folderRows.map((f) => ({
          id: String(f.id || ''),
          name: String(f.name || 'پوشه'),
          color: String(f.color || '#6366f1'),
          section: f.section ? String(f.section) : undefined,
          bookId: f.book_id ? String(f.book_id) : undefined,
          lessonId: f.lesson_id ? String(f.lesson_id) : undefined,
          items: Array.isArray(f.items) ? f.items : [],
        })),
        playlists: playlistRows.map((p) => ({
          id: String(p.id || ''),
          name: String(p.name || 'پلی‌لیست'),
          description: p.description ? String(p.description) : undefined,
          color: String(p.color || '#4f46e5'),
          items: Array.isArray(p.items) ? p.items : [],
          createdAt: toMillis(p.created_at),
        })),
        quizHistory: quizRows.map((q) => ({
          id: String(q.id || ''),
          date: Number(q.date_ms || toMillis(q.created_at)),
          bookId: String(q.book_id || ''),
          lessonId: String(q.lesson_id || ''),
          mode: String(q.mode || 'quiz'),
          correct: Number(q.correct || 0),
          total: Number(q.total || 0),
          pct: Number(q.pct || 0),
        })),
        srsMap,
        duolingoProgress,
      });
    }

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

    if (isSupabaseRestConfigured()) {
      const payload: Record<string, unknown> = {
        uid: record.uid,
        active_book_id: record.activeBookId,
        active_lesson_id: record.activeLessonId,
        theme: record.theme,
        daily_streak: record.dailyStreak,
        total_xp: record.totalXp,
        reviewed_today: record.reviewedToday,
        last_study_date: record.lastStudyDate,
        settings: record.settings,
        grammar_seen: record.grammarSeen,
        updated_at: now.toISOString(),
      };
      if (safeBookOrder !== undefined) {
        payload.duolingo_book_order = safeBookOrder;
      }
      await sbInsert('user_state', payload, { upsert: true, onConflict: 'uid' });
      return NextResponse.json({ ok: true });
    }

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
