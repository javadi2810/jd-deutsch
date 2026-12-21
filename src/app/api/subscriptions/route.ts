import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { subscriptions } from '@/db/schema.ts';
import { clampStr, isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import {
  isSupabaseRestConfigured,
  sbInsert,
  sbSelect,
  sbSelectOne,
  toMillis,
} from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

function mapSub(row: typeof subscriptions.$inferSelect) {
  return {
    uid: row.uid,
    email: row.email || undefined,
    displayName: row.displayName || undefined,
    status: row.status === 'active' || row.status === 'revoked' ? row.status : 'expired',
    planName: row.planName || 'اشتراک ویژه',
    expiresAt: Number(row.expiresAt || 0),
    note: row.note || undefined,
    updatedBy: row.updatedBy || '',
    updatedAt: row.updatedAt.getTime(),
  };
}

function mapSbSub(row: Record<string, unknown>) {
  return {
    uid: String(row.uid || ''),
    email: row.email ? String(row.email) : undefined,
    displayName: row.display_name ? String(row.display_name) : undefined,
    status: row.status === 'active' || row.status === 'revoked' ? row.status : 'expired',
    planName: String(row.plan_name || 'اشتراک ویژه'),
    expiresAt: Number(row.expires_at || 0),
    note: row.note ? String(row.note) : undefined,
    updatedBy: String(row.updated_by || ''),
    updatedAt: toMillis(row.updated_at),
  };
}

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(req.url);
  const scope = url.searchParams.get('scope') || 'me';

  try {
    if (isSupabaseRestConfigured()) {
      if (scope === 'all') {
        if (!(await isTokenAdmin(decoded))) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
        const rows = await sbSelect<Record<string, unknown>>('subscriptions', {
          select: '*',
          limit: '200',
        });
        return NextResponse.json({ items: rows.map(mapSbSub) });
      }
      const row = await sbSelectOne<Record<string, unknown>>('subscriptions', {
        select: '*',
        uid: `eq.${decoded.uid}`,
      });
      return NextResponse.json({ item: row ? mapSbSub(row) : null });
    }

    if (scope === 'all') {
      if (!(await isTokenAdmin(decoded))) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const rows = await db.select().from(subscriptions).limit(200);
      return NextResponse.json({ items: rows.map(mapSub) });
    }

    const [row] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.uid, decoded.uid))
      .limit(1);
    return NextResponse.json({ item: row ? mapSub(row) : null });
  } catch (error) {
    console.error('GET /api/subscriptions error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      uid?: string;
      email?: string;
      displayName?: string;
      status?: string;
      planName?: string;
      expiresAt?: number;
      note?: string;
    };

    const safeUid = sanitizeId(body.uid || '', 'user');
    const status =
      body.status === 'active' || body.status === 'revoked' ? body.status : 'expired';
    const now = new Date();
    const record = {
      uid: safeUid,
      email: clampStr(body.email || '', 200),
      displayName: clampStr(body.displayName || '', 120),
      status,
      planName: clampStr((body.planName || 'اشتراک ویژه').trim(), 80),
      expiresAt: Math.max(0, Math.floor(Number(body.expiresAt) || 0)),
      note: clampStr(body.note || '', 400),
      updatedBy: decoded.uid,
      updatedAt: now,
    };

    if (isSupabaseRestConfigured()) {
      await sbInsert(
        'subscriptions',
        {
          uid: record.uid,
          email: record.email,
          display_name: record.displayName,
          status: record.status,
          plan_name: record.planName,
          expires_at: record.expiresAt,
          note: record.note,
          updated_by: record.updatedBy,
          updated_at: now.toISOString(),
        },
        { upsert: true, onConflict: 'uid' }
      );
      return NextResponse.json({ ok: true });
    }

    await db
      .insert(subscriptions)
      .values(record)
      .onConflictDoUpdate({
        target: subscriptions.uid,
        set: {
          email: record.email,
          displayName: record.displayName,
          status: record.status,
          planName: record.planName,
          expiresAt: record.expiresAt,
          note: record.note,
          updatedBy: record.updatedBy,
          updatedAt: now,
        },
      });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('POST /api/subscriptions error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}
