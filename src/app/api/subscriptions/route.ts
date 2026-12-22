import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { bookSales, subscriptions } from '@/db/schema.ts';
import { clampStr, isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import { generateSafeId, getPlatformSettingsServer } from '@/lib/platform-server.ts';
import {
  DAY_MS,
  buildSubscriptionPlanName,
  estimateSubscriptionPrice,
  inferSubscriptionDurationDays,
} from '@/lib/subscriptionMath.ts';
import {
  isSupabaseRestConfigured,
  sbInsert,
  sbSelect,
  sbSelectOne,
  toMillis,
} from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

function mapSub(row: typeof subscriptions.$inferSelect) {
  const updatedAt = row.updatedAt.getTime();
  const expiresAt = Number(row.expiresAt || 0);
  const startedAt = Number(row.startedAt || 0) || (expiresAt > 0 ? updatedAt : 0);
  const durationDays = inferSubscriptionDurationDays({
    durationDays: Number(row.durationDays || 0),
    planName: row.planName,
    startedAt,
    expiresAt,
    updatedAt,
  });
  return {
    uid: row.uid,
    email: row.email || undefined,
    displayName: row.displayName || undefined,
    status: row.status === 'active' || row.status === 'revoked' ? row.status : 'expired',
    planName: row.planName || 'اشتراک ویژه',
    startedAt,
    durationDays,
    priceToman: Math.max(0, Number(row.priceToman || 0)),
    expiresAt,
    note: row.note || undefined,
    updatedBy: row.updatedBy || '',
    updatedAt,
  };
}

function mapSbSub(row: Record<string, unknown>) {
  const updatedAt = toMillis(row.updated_at);
  const expiresAt = Number(row.expires_at || 0);
  const rawStarted = Number(row.started_at || 0);
  const startedAt = rawStarted > 0 ? rawStarted : undefined;
  const planName = String(row.plan_name || 'اشتراک ویژه');
  const durationDays = inferSubscriptionDurationDays({
    durationDays: Number(row.duration_days || 0),
    planName,
    startedAt,
    expiresAt,
    updatedAt,
  });
  return {
    uid: String(row.uid || ''),
    email: row.email ? String(row.email) : undefined,
    displayName: row.display_name ? String(row.display_name) : undefined,
    status: row.status === 'active' || row.status === 'revoked' ? row.status : 'expired',
    planName,
    startedAt: startedAt ?? (expiresAt > 0 ? Math.max(0, expiresAt - durationDays * DAY_MS) : 0),
    durationDays,
    priceToman: Math.max(0, Number(row.price_toman || 0)),
    expiresAt,
    note: row.note ? String(row.note) : undefined,
    updatedBy: String(row.updated_by || ''),
    updatedAt,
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
          limit: '500',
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
      const rows = await db.select().from(subscriptions).limit(500);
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
      durationDays?: number;
      expiresAt?: number;
      paidAmount?: number | null;
      recordRevenue?: boolean;
      note?: string;
    };

    const safeUid = sanitizeId(body.uid || '', 'user');
    const status =
      body.status === 'active' || body.status === 'revoked' ? body.status : 'expired';
    const now = new Date();
    const nowMs = now.getTime();

    const explicitDays =
      body.durationDays !== undefined && Number(body.durationDays) > 0
        ? Math.max(1, Math.min(3650, Math.round(Number(body.durationDays))))
        : 0;

    const computedExpiresAt =
      status === 'active' && explicitDays > 0
        ? nowMs + explicitDays * DAY_MS
        : Math.max(0, Math.floor(Number(body.expiresAt) || 0));

    const effectiveDays =
      explicitDays > 0
        ? explicitDays
        : status === 'active' && computedExpiresAt > nowMs
        ? Math.max(1, Math.round((computedExpiresAt - nowMs) / DAY_MS))
        : 0;

    const resolvedPlanName =
      status === 'active' && effectiveDays > 0
        ? clampStr((body.planName || buildSubscriptionPlanName(effectiveDays)).trim(), 80)
        : clampStr((body.planName || 'اشتراک ویژه').trim(), 80);

    // Determine revenue to record when activating a subscription
    let recordedRevenue = 0;
    let standardPrice = 0;
    if (status === 'active' && effectiveDays > 0 && body.recordRevenue !== false) {
      const settings = await getPlatformSettingsServer();
      standardPrice = estimateSubscriptionPrice(effectiveDays, settings);
      const hasCustomPaid =
        body.paidAmount !== undefined &&
        body.paidAmount !== null &&
        String(body.paidAmount).trim() !== '' &&
        Number.isFinite(Number(body.paidAmount));
      recordedRevenue = hasCustomPaid
        ? Math.max(0, Math.round(Number(body.paidAmount)))
        : standardPrice;
    }

    const record = {
      uid: safeUid,
      email: clampStr(body.email || '', 200),
      displayName: clampStr(body.displayName || '', 120),
      status,
      planName: resolvedPlanName,
      startedAt: status === 'active' ? nowMs : 0,
      durationDays: status === 'active' ? effectiveDays : 0,
      priceToman: recordedRevenue,
      expiresAt: computedExpiresAt,
      note: clampStr(body.note || '', 400),
      updatedBy: decoded.uid,
      updatedAt: now,
    };

    const saleId = generateSafeId('sale');
    const isDiscounted = standardPrice > 0 && recordedRevenue < standardPrice;
    const saleNote = clampStr(
      [
        record.note || `فعال‌سازی دستی ${effectiveDays} روزه`,
        isDiscounted
          ? `(با تخفیف — تعرفه پایه: ${standardPrice.toLocaleString('fa-IR')} تومان)`
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      800
    );

    if (isSupabaseRestConfigured()) {
      const baseSubPayload = {
        uid: record.uid,
        email: record.email,
        display_name: record.displayName,
        status: record.status,
        plan_name: record.planName,
        expires_at: record.expiresAt,
        note: record.note,
        updated_by: record.updatedBy,
        updated_at: now.toISOString(),
      };
      try {
        await sbInsert(
          'subscriptions',
          {
            ...baseSubPayload,
            started_at: record.startedAt,
            duration_days: record.durationDays,
            price_toman: record.priceToman,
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
          await sbInsert('subscriptions', baseSubPayload, { upsert: true, onConflict: 'uid' });
        } else {
          throw err;
        }
      }

      if (recordedRevenue > 0) {
        await sbInsert('book_sales', {
          id: saleId,
          sale_kind: 'subscription',
          book_id: '',
          book_name: `${record.planName}${isDiscounted ? ' (تخفیف‌دار)' : ''}`.slice(0, 160),
          author_uid: '',
          author_name: 'پلتفرم JD Deutsch',
          buyer_uid: record.uid,
          buyer_email: record.email,
          buyer_name: record.displayName || record.email || 'کاربر',
          gross_amount: recordedRevenue,
          commission_percent: 100,
          commission_amount: recordedRevenue,
          author_net_amount: 0,
          sale_source: 'admin',
          settlement_status: 'settled',
          payout_id: '',
          receipt_image: '',
          note: saleNote,
          sold_at: now.toISOString(),
          created_by: decoded.uid,
          created_at: now.toISOString(),
        });
      }

      return NextResponse.json({
        ok: true,
        durationDays: effectiveDays,
        recordedRevenue,
        standardPrice,
        saleId: recordedRevenue > 0 ? saleId : null,
      });
    }

    await db.transaction(async (tx) => {
      await tx
        .insert(subscriptions)
        .values(record)
        .onConflictDoUpdate({
          target: subscriptions.uid,
          set: {
            email: record.email,
            displayName: record.displayName,
            status: record.status,
            planName: record.planName,
            startedAt: record.startedAt,
            durationDays: record.durationDays,
            priceToman: record.priceToman,
            expiresAt: record.expiresAt,
            note: record.note,
            updatedBy: record.updatedBy,
            updatedAt: now,
          },
        });

      if (recordedRevenue > 0) {
        await tx.insert(bookSales).values({
          id: saleId,
          saleKind: 'subscription',
          bookId: '',
          bookName: `${record.planName}${isDiscounted ? ' (تخفیف‌دار)' : ''}`.slice(0, 160),
          authorUid: '',
          authorName: 'پلتفرم JD Deutsch',
          buyerUid: record.uid,
          buyerEmail: record.email,
          buyerName: record.displayName || record.email || 'کاربر',
          grossAmount: recordedRevenue,
          commissionPercent: 100,
          commissionAmount: recordedRevenue,
          authorNetAmount: 0,
          saleSource: 'admin',
          settlementStatus: 'settled',
          payoutId: '',
          receiptImage: '',
          note: saleNote,
          soldAt: now,
          createdBy: decoded.uid,
          createdAt: now,
        });
      }
    });

    return NextResponse.json({
      ok: true,
      durationDays: effectiveDays,
      recordedRevenue,
      standardPrice,
      saleId: recordedRevenue > 0 ? saleId : null,
    });
  } catch (error) {
    console.error('POST /api/subscriptions error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}
