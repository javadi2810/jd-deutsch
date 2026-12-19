import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { subscriptionRequests, subscriptions } from '@/db/schema.ts';
import { clampStr, isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';

export const runtime = 'nodejs';

function mapReq(row: typeof subscriptionRequests.$inferSelect) {
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    displayName: row.displayName,
    planName: row.planName,
    message: row.message || undefined,
    status: row.status === 'approved' || row.status === 'rejected' ? row.status : 'pending',
    adminNote: row.adminNote || undefined,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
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
    if (scope === 'all') {
      if (!(await isTokenAdmin(decoded))) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const rows = await db
        .select()
        .from(subscriptionRequests)
        .orderBy(desc(subscriptionRequests.createdAt))
        .limit(200);
      return NextResponse.json({ items: rows.map(mapReq) });
    }

    const rows = await db
      .select()
      .from(subscriptionRequests)
      .where(eq(subscriptionRequests.uid, decoded.uid))
      .orderBy(desc(subscriptionRequests.createdAt))
      .limit(25);
    return NextResponse.json({ items: rows.map(mapReq) });
  } catch (error) {
    console.error('GET /api/subscriptions/requests error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !decoded.email_verified) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      displayName?: string;
      planName?: string;
      message?: string;
    };

    const reqId = sanitizeId(
      `subreq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
    );
    const now = new Date();
    const record = {
      id: reqId,
      uid: decoded.uid,
      email: clampStr((decoded.email || '').trim(), 200),
      displayName: clampStr((body.displayName || decoded.name || 'کاربر').trim(), 120),
      planName: clampStr((body.planName || 'اشتراک ۱ ماهه').trim(), 80),
      message: clampStr((body.message || '').trim(), 600),
      status: 'pending',
      adminNote: '',
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(subscriptionRequests).values(record);
    return NextResponse.json({ item: mapReq(record) });
  } catch (error) {
    console.error('POST /api/subscriptions/requests error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      id?: string;
      decision?: 'approved' | 'rejected';
      durationDays?: number;
      adminNote?: string;
    };

    const safeReqId = sanitizeId(body.id || '', 'subreq');
    const decision = body.decision === 'approved' ? 'approved' : 'rejected';
    const note = clampStr(body.adminNote || '', 400);
    const now = new Date();

    const [existing] = await db
      .select()
      .from(subscriptionRequests)
      .where(eq(subscriptionRequests.id, safeReqId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    await db.transaction(async (tx) => {
      await tx
        .update(subscriptionRequests)
        .set({ status: decision, adminNote: note, updatedAt: now })
        .where(eq(subscriptionRequests.id, safeReqId));

      if (decision === 'approved') {
        const days = Math.max(1, Math.floor(Number(body.durationDays) || 30));
        const expiresAt = Date.now() + days * 24 * 60 * 60 * 1000;
        await tx
          .insert(subscriptions)
          .values({
            uid: existing.uid,
            email: existing.email,
            displayName: existing.displayName,
            status: 'active',
            planName: existing.planName,
            expiresAt,
            note: note || `تأیید درخواست ${existing.id}`,
            updatedBy: decoded.uid,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: subscriptions.uid,
            set: {
              email: existing.email,
              displayName: existing.displayName,
              status: 'active',
              planName: existing.planName,
              expiresAt,
              note: note || `تأیید درخواست ${existing.id}`,
              updatedBy: decoded.uid,
              updatedAt: now,
            },
          });
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('PATCH /api/subscriptions/requests error:', error);
    return NextResponse.json({ error: 'Database update failed.' }, { status: 500 });
  }
}
