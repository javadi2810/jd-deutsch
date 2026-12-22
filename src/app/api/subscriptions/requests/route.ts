import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { bookSales, subscriptionRequests, subscriptions } from '@/db/schema.ts';
import { clampStr, isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import { generateSafeId, getPlatformSettingsServer } from '@/lib/platform-server.ts';
import {
  DAY_MS,
  buildSubscriptionPlanName,
  estimateSubscriptionPrice,
} from '@/lib/subscriptionMath.ts';
import {
  isSupabaseRestConfigured,
  sbInsert,
  sbSelect,
  sbSelectOne,
  sbUpdate,
  toMillis,
} from '@/lib/supabase-rest.ts';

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

function mapSbReq(row: Record<string, unknown>) {
  return {
    id: String(row.id || ''),
    uid: String(row.uid || ''),
    email: String(row.email || ''),
    displayName: String(row.display_name || 'کاربر'),
    planName: String(row.plan_name || 'اشتراک ویژه'),
    message: row.message ? String(row.message) : undefined,
    status: row.status === 'approved' || row.status === 'rejected' ? row.status : 'pending',
    adminNote: row.admin_note ? String(row.admin_note) : undefined,
    createdAt: toMillis(row.created_at),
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
        const rows = await sbSelect<Record<string, unknown>>('subscription_requests', {
          select: '*',
          order: 'created_at.desc',
          limit: '200',
        });
        return NextResponse.json({ items: rows.map(mapSbReq) });
      }
      const rows = await sbSelect<Record<string, unknown>>('subscription_requests', {
        select: '*',
        uid: `eq.${decoded.uid}`,
        order: 'created_at.desc',
        limit: '25',
      });
      return NextResponse.json({ items: rows.map(mapSbReq) });
    }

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

    if (isSupabaseRestConfigured()) {
      await sbInsert('subscription_requests', {
        id: record.id,
        uid: record.uid,
        email: record.email,
        display_name: record.displayName,
        plan_name: record.planName,
        message: record.message,
        status: record.status,
        admin_note: record.adminNote,
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      });
      return NextResponse.json({ item: mapReq(record) });
    }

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
      paidAmount?: number | null;
      recordRevenue?: boolean;
      adminNote?: string;
    };

    const safeReqId = sanitizeId(body.id || '', 'subreq');
    const decision = body.decision === 'approved' ? 'approved' : 'rejected';
    const note = clampStr(body.adminNote || '', 400);
    const now = new Date();
    const nowMs = now.getTime();
    const days = Math.max(1, Math.min(3650, Math.round(Number(body.durationDays) || 30)));
    const expiresAt = nowMs + days * DAY_MS;
    const planLabel = buildSubscriptionPlanName(days);

    let recordedRevenue = 0;
    let standardPrice = 0;
    if (decision === 'approved' && body.recordRevenue !== false) {
      const settings = await getPlatformSettingsServer();
      standardPrice = estimateSubscriptionPrice(days, settings);
      const hasCustomPaid =
        body.paidAmount !== undefined &&
        body.paidAmount !== null &&
        String(body.paidAmount).trim() !== '' &&
        Number.isFinite(Number(body.paidAmount));
      recordedRevenue = hasCustomPaid
        ? Math.max(0, Math.round(Number(body.paidAmount)))
        : standardPrice;
    }
    const isDiscounted = standardPrice > 0 && recordedRevenue < standardPrice;
    const saleId = generateSafeId('sale');

    if (isSupabaseRestConfigured()) {
      const existing = await sbSelectOne<Record<string, unknown>>('subscription_requests', {
        select: '*',
        id: `eq.${safeReqId}`,
      });
      if (!existing) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
      }
      await sbUpdate(
        'subscription_requests',
        { id: `eq.${safeReqId}` },
        { status: decision, admin_note: note, updated_at: now.toISOString() }
      );
      if (decision === 'approved') {
        const basePayload = {
          uid: String(existing.uid),
          email: String(existing.email || ''),
          display_name: String(existing.display_name || ''),
          status: 'active',
          plan_name: planLabel,
          expires_at: expiresAt,
          note: note || `تأیید درخواست ${String(existing.id)}`,
          updated_by: decoded.uid,
          updated_at: now.toISOString(),
        };
        try {
          await sbInsert(
            'subscriptions',
            {
              ...basePayload,
              started_at: nowMs,
              duration_days: days,
              price_toman: recordedRevenue,
            },
            { upsert: true, onConflict: 'uid' }
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (
            msg.includes('started_at') ||
            msg.includes('duration_days') ||
            msg.includes('price_toman') ||
            msg.includes('PGRST204')
          ) {
            await sbInsert('subscriptions', basePayload, { upsert: true, onConflict: 'uid' });
          } else {
            throw err;
          }
        }

        if (recordedRevenue > 0) {
          await sbInsert('book_sales', {
            id: saleId,
            sale_kind: 'subscription',
            book_id: '',
            book_name: `${planLabel}${isDiscounted ? ' (تخفیف‌دار)' : ''}`.slice(0, 160),
            author_uid: '',
            author_name: 'پلتفرم JD Deutsch',
            buyer_uid: String(existing.uid),
            buyer_email: String(existing.email || ''),
            buyer_name: String(existing.display_name || existing.email || 'کاربر'),
            gross_amount: recordedRevenue,
            commission_percent: 100,
            commission_amount: recordedRevenue,
            author_net_amount: 0,
            sale_source: 'admin',
            settlement_status: 'settled',
            payout_id: '',
            receipt_image: '',
            note: clampStr(
              [
                note || `تأیید درخواست ${String(existing.id)}`,
                isDiscounted
                  ? `(با تخفیف — تعرفه پایه: ${standardPrice.toLocaleString('fa-IR')} تومان)`
                  : '',
              ]
                .filter(Boolean)
                .join(' '),
              800
            ),
            sold_at: now.toISOString(),
            created_by: decoded.uid,
            created_at: now.toISOString(),
          });
        }
      }
      return NextResponse.json({
        ok: true,
        durationDays: decision === 'approved' ? days : 0,
        recordedRevenue,
      });
    }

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
        await tx
          .insert(subscriptions)
          .values({
            uid: existing.uid,
            email: existing.email,
            displayName: existing.displayName,
            status: 'active',
            planName: planLabel,
            startedAt: nowMs,
            durationDays: days,
            priceToman: recordedRevenue,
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
              planName: planLabel,
              startedAt: nowMs,
              durationDays: days,
              priceToman: recordedRevenue,
              expiresAt,
              note: note || `تأیید درخواست ${existing.id}`,
              updatedBy: decoded.uid,
              updatedAt: now,
            },
          });

        if (recordedRevenue > 0) {
          await tx.insert(bookSales).values({
            id: saleId,
            saleKind: 'subscription',
            bookId: '',
            bookName: `${planLabel}${isDiscounted ? ' (تخفیف‌دار)' : ''}`.slice(0, 160),
            authorUid: '',
            authorName: 'پلتفرم JD Deutsch',
            buyerUid: existing.uid,
            buyerEmail: existing.email,
            buyerName: existing.displayName || existing.email || 'کاربر',
            grossAmount: recordedRevenue,
            commissionPercent: 100,
            commissionAmount: recordedRevenue,
            authorNetAmount: 0,
            saleSource: 'admin',
            settlementStatus: 'settled',
            payoutId: '',
            receiptImage: '',
            note: clampStr(
              [
                note || `تأیید درخواست ${existing.id}`,
                isDiscounted
                  ? `(با تخفیف — تعرفه پایه: ${standardPrice.toLocaleString('fa-IR')} تومان)`
                  : '',
              ]
                .filter(Boolean)
                .join(' '),
              800
            ),
            soldAt: now,
            createdBy: decoded.uid,
            createdAt: now,
          });
        }
      }
    });

    return NextResponse.json({
      ok: true,
      durationDays: decision === 'approved' ? days : 0,
      recordedRevenue,
    });
  } catch (error) {
    console.error('PATCH /api/subscriptions/requests error:', error);
    return NextResponse.json({ error: 'Database update failed.' }, { status: 500 });
  }
}
