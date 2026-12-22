import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { authorWallets, bookSales, platformExpenses } from '@/db/schema.ts';
import { clampInt, clampStr, isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import {
  buildLastNMonthKeys,
  generateSafeId,
  monthKeyFromMs,
  monthLabelFromKey,
  validateReceiptImage,
} from '@/lib/platform-server.ts';
import {
  isSupabaseRestConfigured,
  sbDelete,
  sbInsert,
  sbSelect,
  toMillis,
} from '@/lib/supabase-rest.ts';
import type { AuthorRevenueSummary, ExpenseCategory, MonthlyFinancePoint } from '@/types';

export const runtime = 'nodejs';

const VALID_EXPENSE_CATEGORIES = new Set<ExpenseCategory>([
  'server',
  'domain',
  'ai',
  'marketing',
  'payout_fee',
  'other',
]);

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    let sales: Array<{
      saleKind: 'book' | 'subscription';
      authorUid: string;
      authorName: string;
      grossAmount: number;
      commissionAmount: number;
      authorNetAmount: number;
      settlementStatus: 'pending' | 'settled';
      payoutId: string;
      soldAt: number;
    }> = [];
    let expenses: Array<{
      id: string;
      category: ExpenseCategory;
      title: string;
      amount: number;
      note?: string;
      receiptImage?: string;
      spentAt: number;
      createdBy?: string;
      createdAt: number;
    }> = [];
    let totalPaidToAuthors = 0;
    let authorPayables = 0;

    if (isSupabaseRestConfigured()) {
      const [sRows, eRows, wRows] = await Promise.all([
        sbSelect<Record<string, unknown>>('book_sales', {
          select:
            'sale_kind,author_uid,author_name,gross_amount,commission_amount,author_net_amount,settlement_status,payout_id,sold_at',
          order: 'sold_at.desc',
          limit: '1000',
        }).catch(() => []),
        sbSelect<Record<string, unknown>>('platform_expenses', {
          select: '*',
          order: 'spent_at.desc',
          limit: '500',
        }).catch(() => []),
        sbSelect<Record<string, unknown>>('author_wallets', {
          select: 'pending_balance,total_paid_out',
          limit: '500',
        }).catch(() => []),
      ]);

      sales = sRows.map((s) => ({
        saleKind: (s.sale_kind === 'subscription' ? 'subscription' : 'book') as 'book' | 'subscription',
        authorUid: String(s.author_uid || ''),
        authorName: String(s.author_name || 'نویسنده'),
        grossAmount: Math.max(0, Number(s.gross_amount || 0)),
        commissionAmount: Math.max(0, Number(s.commission_amount || 0)),
        authorNetAmount: Math.max(0, Number(s.author_net_amount || 0)),
        settlementStatus: (s.settlement_status === 'settled' ? 'settled' : 'pending') as 'pending' | 'settled',
        payoutId: String(s.payout_id || ''),
        soldAt: toMillis(s.sold_at),
      }));

      expenses = eRows.map((e) => ({
        id: String(e.id || ''),
        category: VALID_EXPENSE_CATEGORIES.has(e.category as ExpenseCategory)
          ? (e.category as ExpenseCategory)
          : 'other',
        title: String(e.title || ''),
        amount: Math.max(0, Number(e.amount || 0)),
        note: e.note ? String(e.note) : undefined,
        receiptImage: e.receipt_image ? String(e.receipt_image) : undefined,
        spentAt: toMillis(e.spent_at),
        createdBy: e.created_by ? String(e.created_by) : undefined,
        createdAt: toMillis(e.created_at),
      }));

      for (const w of wRows) {
        authorPayables += Math.max(0, Number(w.pending_balance || 0));
        totalPaidToAuthors += Math.max(0, Number(w.total_paid_out || 0));
      }
    } else {
      const [sRows, eRows, wRows] = await Promise.all([
        db.select().from(bookSales).orderBy(desc(bookSales.soldAt)).limit(1000),
        db.select().from(platformExpenses).orderBy(desc(platformExpenses.spentAt)).limit(500),
        db.select().from(authorWallets).limit(500),
      ]);

      sales = sRows.map((s) => ({
        saleKind: s.saleKind === 'subscription' ? 'subscription' : 'book',
        authorUid: s.authorUid,
        authorName: s.authorName,
        grossAmount: Number(s.grossAmount || 0),
        commissionAmount: Number(s.commissionAmount || 0),
        authorNetAmount: Number(s.authorNetAmount || 0),
        settlementStatus: s.settlementStatus === 'settled' ? 'settled' : 'pending',
        payoutId: s.payoutId || '',
        soldAt: s.soldAt.getTime(),
      }));

      expenses = eRows.map((e) => ({
        id: e.id,
        category: VALID_EXPENSE_CATEGORIES.has(e.category as ExpenseCategory)
          ? (e.category as ExpenseCategory)
          : 'other',
        title: e.title,
        amount: Number(e.amount || 0),
        note: e.note || undefined,
        receiptImage: e.receiptImage || undefined,
        spentAt: e.spentAt.getTime(),
        createdBy: e.createdBy || undefined,
        createdAt: e.createdAt.getTime(),
      }));

      for (const w of wRows) {
        authorPayables += Math.max(0, Number(w.pendingBalance || 0));
        totalPaidToAuthors += Math.max(0, Number(w.totalPaidOut || 0));
      }
    }

    const monthKeys = buildLastNMonthKeys(6);
    const monthMap = new Map<string, MonthlyFinancePoint>();
    for (const k of monthKeys) {
      monthMap.set(k, {
        monthKey: k,
        label: monthLabelFromKey(k),
        grossBookSales: 0,
        commissionRevenue: 0,
        subscriptionRevenue: 0,
        platformRevenue: 0,
        expenses: 0,
        netProfit: 0,
        authorNetEarned: 0,
        salesCount: 0,
      });
    }

    let grossBookSales = 0;
    let commissionRevenue = 0;
    let directBookRevenue = 0;
    let subscriptionRevenue = 0;
    let totalExpenses = 0;
    let totalSalesCount = 0;

    const authorMap = new Map<string, AuthorRevenueSummary>();

    for (const s of sales) {
      totalSalesCount += 1;
      const k = monthKeyFromMs(s.soldAt);
      const mp = monthMap.get(k);

      if (s.saleKind === 'subscription') {
        subscriptionRevenue += s.grossAmount;
        if (mp) {
          mp.subscriptionRevenue += s.grossAmount;
          mp.platformRevenue += s.grossAmount;
          mp.salesCount += 1;
        }
      } else {
        // Admin-owned/official book sale: site keeps 100% of gross
        const isSiteOwnedBook =
          s.authorUid === decoded.uid || (s.settlementStatus === 'settled' && !s.payoutId && s.authorNetAmount === 0);
        grossBookSales += s.grossAmount;
        if (isSiteOwnedBook) {
          directBookRevenue += s.grossAmount;
        } else {
          commissionRevenue += s.commissionAmount;
        }
        const siteShareForSale = isSiteOwnedBook ? s.grossAmount : s.commissionAmount;
        if (mp) {
          mp.grossBookSales += s.grossAmount;
          mp.commissionRevenue += isSiteOwnedBook ? 0 : s.commissionAmount;
          mp.platformRevenue += siteShareForSale;
          mp.authorNetEarned += isSiteOwnedBook ? 0 : s.authorNetAmount;
          mp.salesCount += 1;
        }

        if (s.authorUid && !isSiteOwnedBook) {
          let a = authorMap.get(s.authorUid);
          if (!a) {
            a = {
              authorUid: s.authorUid,
              authorName: s.authorName || 'نویسنده',
              salesCount: 0,
              grossTotal: 0,
              commissionTotal: 0,
              netEarned: 0,
              pendingSettlement: 0,
              settledTotal: 0,
              monthly: monthKeys.map((mk) => ({
                monthKey: mk,
                label: monthLabelFromKey(mk),
                netEarned: 0,
                salesCount: 0,
              })),
            };
            authorMap.set(s.authorUid, a);
          }
          a.salesCount += 1;
          a.grossTotal += s.grossAmount;
          a.commissionTotal += s.commissionAmount;
          a.netEarned += s.authorNetAmount;
          if (s.settlementStatus === 'settled') a.settledTotal += s.authorNetAmount;
          else a.pendingSettlement += s.authorNetAmount;
          const mSlot = a.monthly.find((x) => x.monthKey === k);
          if (mSlot) {
            mSlot.netEarned += s.authorNetAmount;
            mSlot.salesCount += 1;
          }
        }
      }
    }

    for (const e of expenses) {
      totalExpenses += e.amount;
      const k = monthKeyFromMs(e.spentAt);
      const mp = monthMap.get(k);
      if (mp) mp.expenses += e.amount;
    }

    const monthly = monthKeys.map((k) => {
      const mp = monthMap.get(k)!;
      mp.netProfit = mp.platformRevenue - mp.expenses;
      return mp;
    });

    const platformRevenue = commissionRevenue + directBookRevenue + subscriptionRevenue;
    const netProfit = platformRevenue - totalExpenses;
    const perAuthor = Array.from(authorMap.values()).sort((a, b) => b.netEarned - a.netEarned);

    return NextResponse.json({
      totals: {
        grossBookSales,
        commissionRevenue,
        directBookRevenue,
        subscriptionRevenue,
        platformRevenue,
        totalExpenses,
        netProfit,
        authorPayables,
        totalPaidToAuthors,
        totalSalesCount,
      },
      monthly,
      perAuthor,
      expenses,
    });
  } catch (error) {
    console.error('GET /api/admin/finance error:', error);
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
      category?: string;
      title?: string;
      amount?: number;
      note?: string;
      receiptImage?: string;
      spentAt?: string | number;
    };

    const title = clampStr(String(body.title || '').trim(), 160);
    if (!title) return NextResponse.json({ error: 'عنوان هزینه را وارد کنید.' }, { status: 400 });
    const amount = clampInt(body.amount ?? 0, 100, 1_000_000_000);
    const category = VALID_EXPENSE_CATEGORIES.has(body.category as ExpenseCategory)
      ? (body.category as ExpenseCategory)
      : 'other';
    const note = clampStr(String(body.note || '').trim(), 600);
    const receiptImage = validateReceiptImage(body.receiptImage);
    const now = new Date();
    const spentDate = body.spentAt ? new Date(body.spentAt) : now;
    const validSpent = Number.isNaN(spentDate.getTime()) ? now : spentDate;
    const id = generateSafeId('exp');

    if (isSupabaseRestConfigured()) {
      await sbInsert('platform_expenses', {
        id,
        category,
        title,
        amount,
        note,
        receipt_image: receiptImage,
        spent_at: validSpent.toISOString(),
        created_by: decoded.uid,
        created_at: now.toISOString(),
      });
    } else {
      await db.insert(platformExpenses).values({
        id,
        category,
        title,
        amount,
        note,
        receiptImage,
        spentAt: validSpent,
        createdBy: decoded.uid,
        createdAt: now,
      });
    }

    return NextResponse.json({ id, ok: true });
  } catch (error) {
    console.error('POST /api/admin/finance error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    const id = sanitizeId(url.searchParams.get('id') || '', 'exp');
    if (isSupabaseRestConfigured()) {
      await sbDelete('platform_expenses', { id: `eq.${id}` });
    } else {
      await db.delete(platformExpenses).where(eq(platformExpenses.id, id));
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/admin/finance error:', error);
    return NextResponse.json({ error: 'Database delete failed.' }, { status: 500 });
  }
}
