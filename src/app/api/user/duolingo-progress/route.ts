import { NextResponse } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { userDuolingoProgress, userState } from '@/db/schema.ts';
import {
  clampInt,
  clampStr,
  sanitizeId,
  upsertUserFromToken,
  verifyBearerRequest,
} from '@/lib/auth-server.ts';

export const runtime = 'nodejs';

interface StagePayload {
  stageId?: string;
  bookId?: string;
  lessonId?: string;
  stars?: number;
  bestAccuracy?: number;
  completedAt?: number;
}

function normalizeBookOrder(raw: unknown): Array<{ bookId: string; enabled: boolean }> {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Array<{ bookId: string; enabled: boolean }> = [];
  for (const item of raw.slice(0, 200)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as { bookId?: unknown; enabled?: unknown };
    const bookId = clampStr(rec.bookId || '', 128).trim();
    if (!bookId || seen.has(bookId)) continue;
    seen.add(bookId);
    out.push({ bookId, enabled: rec.enabled !== false });
  }
  return out;
}

function parseStageIds(rawStageId: string, fallbackBook?: string, fallbackLesson?: string) {
  const parts = rawStageId.split(':');
  return {
    bookId: clampStr(fallbackBook || parts[0] || '', 128),
    lessonId: clampStr(fallbackLesson || parts[1] || '', 128),
  };
}

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await upsertUserFromToken(decoded);
    const [rows, stateRows] = await Promise.all([
      db
        .select()
        .from(userDuolingoProgress)
        .where(eq(userDuolingoProgress.uid, decoded.uid))
        .limit(5000),
      db
        .select({ duolingoBookOrder: userState.duolingoBookOrder })
        .from(userState)
        .where(eq(userState.uid, decoded.uid))
        .limit(1),
    ]);

    const items: Record<string, { stars: number; bestAccuracy: number; completedAt: number }> = {};
    for (const r of rows) {
      items[r.stageId] = {
        stars: clampInt(r.stars, 0, 3),
        bestAccuracy: clampInt(r.bestAccuracy, 0, 100),
        completedAt: Number(r.completedAt || r.updatedAt.getTime()),
      };
    }

    return NextResponse.json({
      items,
      bookOrder: Array.isArray(stateRows[0]?.duolingoBookOrder)
        ? stateRows[0].duolingoBookOrder
        : [],
    });
  } catch (error) {
    console.error('GET /api/user/duolingo-progress error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !decoded.email_verified) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await upsertUserFromToken(decoded);
    const body = (await req.json()) as StagePayload & {
      stages?: Record<string, StagePayload>;
    };

    const now = new Date();
    const toUpsert: Array<{
      uid: string;
      stageId: string;
      bookId: string;
      lessonId: string;
      stars: number;
      bestAccuracy: number;
      completedAt: number;
      updatedAt: Date;
    }> = [];

    if (body.stages && typeof body.stages === 'object') {
      for (const [key, val] of Object.entries(body.stages).slice(0, 500)) {
        if (!val || typeof val !== 'object') continue;
        const stageId = clampStr(key.trim(), 220);
        if (!stageId) continue;
        const ids = parseStageIds(stageId, val.bookId, val.lessonId);
        toUpsert.push({
          uid: decoded.uid,
          stageId,
          bookId: ids.bookId,
          lessonId: ids.lessonId,
          stars: clampInt(val.stars ?? 1, 1, 3),
          bestAccuracy: clampInt(val.bestAccuracy ?? 0, 0, 100),
          completedAt: Math.max(0, Math.floor(Number(val.completedAt) || now.getTime())),
          updatedAt: now,
        });
      }
    } else if (body.stageId) {
      const stageId = clampStr(body.stageId.trim(), 220);
      if (!stageId) {
        return NextResponse.json({ error: 'Invalid stageId' }, { status: 400 });
      }
      const ids = parseStageIds(stageId, body.bookId, body.lessonId);
      toUpsert.push({
        uid: decoded.uid,
        stageId,
        bookId: ids.bookId,
        lessonId: ids.lessonId,
        stars: clampInt(body.stars ?? 1, 1, 3),
        bestAccuracy: clampInt(body.bestAccuracy ?? 0, 0, 100),
        completedAt: Math.max(0, Math.floor(Number(body.completedAt) || now.getTime())),
        updatedAt: now,
      });
    } else {
      return NextResponse.json({ error: 'Missing stageId or stages payload.' }, { status: 400 });
    }

    for (const rec of toUpsert) {
      const safeBook = rec.bookId ? sanitizeId(rec.bookId, 'b') : '';
      const safeLesson = rec.lessonId ? sanitizeId(rec.lessonId, 'l') : '';
      await db
        .insert(userDuolingoProgress)
        .values({ ...rec, bookId: safeBook, lessonId: safeLesson })
        .onConflictDoUpdate({
          target: [userDuolingoProgress.uid, userDuolingoProgress.stageId],
          set: {
            stars: sql`GREATEST(${userDuolingoProgress.stars}, EXCLUDED.stars)`,
            bestAccuracy: sql`GREATEST(${userDuolingoProgress.bestAccuracy}, EXCLUDED.best_accuracy)`,
            completedAt: sql`GREATEST(${userDuolingoProgress.completedAt}, EXCLUDED.completed_at)`,
            updatedAt: now,
          },
        });
    }

    return NextResponse.json({ ok: true, count: toUpsert.length });
  } catch (error) {
    console.error('POST /api/user/duolingo-progress error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !decoded.email_verified) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await upsertUserFromToken(decoded);
    const body = (await req.json()) as { bookOrder?: unknown };
    const bookOrder = normalizeBookOrder(body.bookOrder);
    const now = new Date();

    await db
      .insert(userState)
      .values({
        uid: decoded.uid,
        duolingoBookOrder: bookOrder,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: userState.uid,
        set: {
          duolingoBookOrder: bookOrder,
          updatedAt: now,
        },
      });

    return NextResponse.json({ ok: true, bookOrder });
  } catch (error) {
    console.error('PUT /api/user/duolingo-progress error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}
