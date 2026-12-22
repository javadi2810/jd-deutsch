import { NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import {
  authorWallets,
  bookSales,
  catalogBooks,
  payoutRequests,
  walletTransactions,
} from '@/db/schema.ts';
import { clampInt, clampStr, verifyBearerRequest } from '@/lib/auth-server.ts';
import {
  buildLastNMonthKeys,
  generateSafeId,
  monthKeyFromMs,
  monthLabelFromKey,
} from '@/lib/platform-server.ts';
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
    let wallet = {
      uid: decoded.uid,
      displayName: decoded.name || decoded.email?.split('@')[0] || 'نویسنده',
      email: decoded.email || '',
      pendingBalance: 0,
      totalEarned: 0,
      totalPaidOut: 0,
      cardNumber: '',
      shabaNumber: '',
      bankOwnerName: '',
      updatedAt: Date.now(),
    };
    let sales: Array<{
      id: string;
      bookName: string;
      buyerName: string;
      grossAmount: number;
      commissionPercent: number;
      commissionAmount: number;
      authorNetAmount: number;
      settlementStatus: 'pending' | 'settled';
      receiptImage?: string;
      soldAt: number;
    }> = [];
    let requests: Array<{
      id: string;
      amount: number;
      cardNumber: string;
      shabaNumber: string;
      bankOwnerName: string;
      status: 'pending' | 'paid' | 'rejected';
      receiptImage?: string;
      authorNote?: string;
      adminNote?: string;
      requestedAt: number;
      processedAt?: number;
    }> = [];
    let transactions: Array<{
      id: string;
      type: 'sale_credit' | 'payout' | 'adjustment';
      amount: number;
      balanceAfter: number;
      description: string;
      receiptImage?: string;
      createdAt: number;
    }> = [];

    let paidBooksCount = 0;
    let hasWalletRow = false;

    if (isSupabaseRestConfigured()) {
      const [w, sRows, pRows, tRows, paidBooks] = await Promise.all([
        sbSelectOne<Record<string, unknown>>('author_wallets', {
          select: '*',
          uid: `eq.${decoded.uid}`,
        }).catch(() => null),
        sbSelect<Record<string, unknown>>('book_sales', {
          select: '*',
          author_uid: `eq.${decoded.uid}`,
          order: 'sold_at.desc',
          limit: '200',
        }).catch(() => []),
        sbSelect<Record<string, unknown>>('payout_requests', {
          select: '*',
          author_uid: `eq.${decoded.uid}`,
          order: 'requested_at.desc',
          limit: '100',
        }).catch(() => []),
        sbSelect<Record<string, unknown>>('wallet_transactions', {
          select: '*',
          author_uid: `eq.${decoded.uid}`,
          order: 'created_at.desc',
          limit: '200',
        }).catch(() => []),
        sbSelect<Record<string, unknown>>('catalog_books', {
          select: 'id',
          author_uid: `eq.${decoded.uid}`,
          access_tier: 'eq.paid',
          limit: '50',
        }).catch(() => []),
      ]);
      hasWalletRow = Boolean(w);
      paidBooksCount = paidBooks.length;

      if (w) {
        wallet = {
          uid: String(w.uid || decoded.uid),
          displayName: String(w.display_name || wallet.displayName),
          email: String(w.email || wallet.email),
          pendingBalance: Math.max(0, Number(w.pending_balance || 0)),
          totalEarned: Math.max(0, Number(w.total_earned || 0)),
          totalPaidOut: Math.max(0, Number(w.total_paid_out || 0)),
          cardNumber: String(w.card_number || ''),
          shabaNumber: String(w.shaba_number || ''),
          bankOwnerName: String(w.bank_owner_name || ''),
          updatedAt: toMillis(w.updated_at),
        };
      }

      sales = sRows.map((s) => ({
        id: String(s.id || ''),
        bookName: String(s.book_name || ''),
        buyerName: String(s.buyer_name || ''),
        grossAmount: Math.max(0, Number(s.gross_amount || 0)),
        commissionPercent: Math.max(0, Number(s.commission_percent ?? 20)),
        commissionAmount: Math.max(0, Number(s.commission_amount || 0)),
        authorNetAmount: Math.max(0, Number(s.author_net_amount || 0)),
        settlementStatus: (s.settlement_status === 'settled' ? 'settled' : 'pending') as 'pending' | 'settled',
        receiptImage: s.receipt_image ? String(s.receipt_image) : undefined,
        soldAt: toMillis(s.sold_at),
      }));

      requests = pRows.map((p) => ({
        id: String(p.id || ''),
        amount: Math.max(0, Number(p.amount || 0)),
        cardNumber: String(p.card_number || ''),
        shabaNumber: String(p.shaba_number || ''),
        bankOwnerName: String(p.bank_owner_name || ''),
        status:
          p.status === 'paid' || p.status === 'rejected' ? p.status : 'pending',
        receiptImage: p.receipt_image ? String(p.receipt_image) : undefined,
        authorNote: p.author_note ? String(p.author_note) : undefined,
        adminNote: p.admin_note ? String(p.admin_note) : undefined,
        requestedAt: toMillis(p.requested_at),
        processedAt: p.processed_at ? toMillis(p.processed_at) : undefined,
      }));

      transactions = tRows.map((t) => ({
        id: String(t.id || ''),
        type:
          t.type === 'payout' || t.type === 'adjustment' ? t.type : 'sale_credit',
        amount: Number(t.amount || 0),
        balanceAfter: Math.max(0, Number(t.balance_after || 0)),
        description: String(t.description || ''),
        receiptImage: t.receipt_image ? String(t.receipt_image) : undefined,
        createdAt: toMillis(t.created_at),
      }));
    } else {
      const [[w], sRows, pRows, tRows, paidBooks] = await Promise.all([
        db.select().from(authorWallets).where(eq(authorWallets.uid, decoded.uid)).limit(1),
        db
          .select()
          .from(bookSales)
          .where(eq(bookSales.authorUid, decoded.uid))
          .orderBy(desc(bookSales.soldAt))
          .limit(200),
        db
          .select()
          .from(payoutRequests)
          .where(eq(payoutRequests.authorUid, decoded.uid))
          .orderBy(desc(payoutRequests.requestedAt))
          .limit(100),
        db
          .select()
          .from(walletTransactions)
          .where(eq(walletTransactions.authorUid, decoded.uid))
          .orderBy(desc(walletTransactions.createdAt))
          .limit(200),
        db
          .select({ id: catalogBooks.id })
          .from(catalogBooks)
          .where(and(eq(catalogBooks.authorUid, decoded.uid), eq(catalogBooks.accessTier, 'paid')))
          .limit(50),
      ]);
      hasWalletRow = Boolean(w);
      paidBooksCount = paidBooks.length;

      if (w) {
        wallet = {
          uid: w.uid,
          displayName: w.displayName,
          email: w.email,
          pendingBalance: Number(w.pendingBalance || 0),
          totalEarned: Number(w.totalEarned || 0),
          totalPaidOut: Number(w.totalPaidOut || 0),
          cardNumber: w.cardNumber,
          shabaNumber: w.shabaNumber,
          bankOwnerName: w.bankOwnerName,
          updatedAt: w.updatedAt.getTime(),
        };
      }
      sales = sRows.map((s) => ({
        id: s.id,
        bookName: s.bookName,
        buyerName: s.buyerName,
        grossAmount: Number(s.grossAmount || 0),
        commissionPercent: Number(s.commissionPercent ?? 20),
        commissionAmount: Number(s.commissionAmount || 0),
        authorNetAmount: Number(s.authorNetAmount || 0),
        settlementStatus: s.settlementStatus === 'settled' ? 'settled' : 'pending',
        receiptImage: s.receiptImage || undefined,
        soldAt: s.soldAt.getTime(),
      }));
      requests = pRows.map((p) => ({
        id: p.id,
        amount: Number(p.amount || 0),
        cardNumber: p.cardNumber,
        shabaNumber: p.shabaNumber,
        bankOwnerName: p.bankOwnerName,
        status: p.status === 'paid' || p.status === 'rejected' ? p.status : 'pending',
        receiptImage: p.receiptImage || undefined,
        authorNote: p.authorNote || undefined,
        adminNote: p.adminNote || undefined,
        requestedAt: p.requestedAt.getTime(),
        processedAt: p.processedAt ? p.processedAt.getTime() : undefined,
      }));
      transactions = tRows.map((t) => ({
        id: t.id,
        type: t.type === 'payout' || t.type === 'adjustment' ? t.type : 'sale_credit',
        amount: Number(t.amount || 0),
        balanceAfter: Number(t.balanceAfter || 0),
        description: t.description,
        receiptImage: t.receiptImage || undefined,
        createdAt: t.createdAt.getTime(),
      }));
    }

    // Build 6-month author revenue trend
    const monthKeys = buildLastNMonthKeys(6);
    const buckets = new Map<string, { netEarned: number; salesCount: number }>();
    for (const k of monthKeys) buckets.set(k, { netEarned: 0, salesCount: 0 });
    for (const s of sales) {
      const k = monthKeyFromMs(s.soldAt);
      const cur = buckets.get(k);
      if (cur) {
        cur.netEarned += s.authorNetAmount;
        cur.salesCount += 1;
      }
    }
    const monthlyTrend = monthKeys.map((k) => ({
      monthKey: k,
      label: monthLabelFromKey(k),
      netEarned: buckets.get(k)?.netEarned || 0,
      salesCount: buckets.get(k)?.salesCount || 0,
    }));

    const isActive =
      paidBooksCount > 0 ||
      sales.length > 0 ||
      requests.length > 0 ||
      transactions.length > 0 ||
      (hasWalletRow &&
        (wallet.pendingBalance > 0 || wallet.totalEarned > 0 || wallet.totalPaidOut > 0));

    return NextResponse.json({
      isActive,
      paidBooksCount,
      wallet,
      sales,
      requests,
      transactions,
      monthlyTrend,
    });
  } catch (error) {
    console.error('GET /api/wallet error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = (await req.json()) as {
      cardNumber?: string;
      shabaNumber?: string;
      bankOwnerName?: string;
    };
    const cardNumber = clampStr(String(body.cardNumber || '').replace(/[^0-9 -]/g, '').trim(), 32);
    const shabaNumber = clampStr(String(body.shabaNumber || '').toUpperCase().replace(/[^A-Z0-9]/g, '').trim(), 32);
    const bankOwnerName = clampStr(String(body.bankOwnerName || '').trim(), 120);
    const now = new Date();

    if (isSupabaseRestConfigured()) {
      const existing = await sbSelectOne<Record<string, unknown>>('author_wallets', {
        select: '*',
        uid: `eq.${decoded.uid}`,
      });
      await sbInsert(
        'author_wallets',
        {
          uid: decoded.uid,
          display_name: String(existing?.display_name || decoded.name || 'نویسنده'),
          email: String(existing?.email || decoded.email || ''),
          pending_balance: Math.max(0, Number(existing?.pending_balance || 0)),
          total_earned: Math.max(0, Number(existing?.total_earned || 0)),
          total_paid_out: Math.max(0, Number(existing?.total_paid_out || 0)),
          card_number: cardNumber,
          shaba_number: shabaNumber,
          bank_owner_name: bankOwnerName,
          updated_at: now.toISOString(),
        },
        { upsert: true, onConflict: 'uid' }
      );
    } else {
      const [existing] = await db
        .select()
        .from(authorWallets)
        .where(eq(authorWallets.uid, decoded.uid))
        .limit(1);
      await db
        .insert(authorWallets)
        .values({
          uid: decoded.uid,
          displayName: existing?.displayName || decoded.name || 'نویسنده',
          email: existing?.email || decoded.email || '',
          pendingBalance: Number(existing?.pendingBalance || 0),
          totalEarned: Number(existing?.totalEarned || 0),
          totalPaidOut: Number(existing?.totalPaidOut || 0),
          cardNumber,
          shabaNumber,
          bankOwnerName,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: authorWallets.uid,
          set: { cardNumber, shabaNumber, bankOwnerName, updatedAt: now },
        });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('PUT /api/wallet error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = (await req.json()) as {
      amount?: number;
      cardNumber?: string;
      shabaNumber?: string;
      bankOwnerName?: string;
      authorNote?: string;
    };

    const walletRow = isSupabaseRestConfigured()
      ? await sbSelectOne<Record<string, unknown>>('author_wallets', {
          select: '*',
          uid: `eq.${decoded.uid}`,
        })
      : await db
          .select()
          .from(authorWallets)
          .where(eq(authorWallets.uid, decoded.uid))
          .limit(1)
          .then((r) =>
            r[0]
              ? {
                  pending_balance: r[0].pendingBalance,
                  card_number: r[0].cardNumber,
                  shaba_number: r[0].shabaNumber,
                  bank_owner_name: r[0].bankOwnerName,
                }
              : null
          );

    const available = Math.max(0, Number(walletRow?.pending_balance || 0));
    if (available <= 0) {
      return NextResponse.json(
        { error: 'موجودی قابل برداشت شما در حال حاضر صفر است.' },
        { status: 400 }
      );
    }

    const existingPendingRows = isSupabaseRestConfigured()
      ? await sbSelect<Record<string, unknown>>('payout_requests', {
          select: 'amount',
          author_uid: `eq.${decoded.uid}`,
          status: 'eq.pending',
          limit: '100',
        }).catch(() => [])
      : await db
          .select({ amount: payoutRequests.amount })
          .from(payoutRequests)
          .where(
            and(eq(payoutRequests.authorUid, decoded.uid), eq(payoutRequests.status, 'pending'))
          )
          .limit(100);

    const reservedAmount = existingPendingRows.reduce(
      (sum, row) => sum + Math.max(0, Number(row.amount || 0)),
      0
    );
    const freeToRequest = Math.max(0, available - reservedAmount);
    if (freeToRequest <= 0) {
      return NextResponse.json(
        { error: 'شما هم‌اکنون درخواست برداشت در انتظار بررسی به اندازه کل موجودی خود دارید.' },
        { status: 400 }
      );
    }

    const reqAmount = body.amount
      ? Math.min(freeToRequest, clampInt(body.amount, 1, freeToRequest))
      : freeToRequest;
    if (reqAmount <= 0 || reqAmount > freeToRequest) {
      return NextResponse.json(
        { error: 'مبلغ درخواستی بیشتر از موجودی آزاد کیف پول است.' },
        { status: 400 }
      );
    }

    const cardNumber = clampStr(
      String(body.cardNumber || walletRow?.card_number || '').trim(),
      32
    );
    const shabaNumber = clampStr(
      String(body.shabaNumber || walletRow?.shaba_number || '').trim(),
      32
    );
    const bankOwnerName = clampStr(
      String(body.bankOwnerName || walletRow?.bank_owner_name || '').trim(),
      120
    );
    if (!cardNumber && !shabaNumber) {
      return NextResponse.json(
        { error: 'لطفاً شماره کارت یا شماره شبا را وارد کنید.' },
        { status: 400 }
      );
    }

    const reqId = generateSafeId('payreq');
    const now = new Date();
    const authorNote = clampStr(String(body.authorNote || '').trim(), 500);

    if (isSupabaseRestConfigured()) {
      await sbInsert('payout_requests', {
        id: reqId,
        author_uid: decoded.uid,
        author_name: clampStr(decoded.name || decoded.email?.split('@')[0] || 'نویسنده', 120),
        author_email: clampStr(decoded.email || '', 200),
        amount: reqAmount,
        card_number: cardNumber,
        shaba_number: shabaNumber,
        bank_owner_name: bankOwnerName,
        status: 'pending',
        receipt_image: '',
        author_note: authorNote,
        admin_note: '',
        requested_at: now.toISOString(),
        processed_by: '',
      });
    } else {
      await db.insert(payoutRequests).values({
        id: reqId,
        authorUid: decoded.uid,
        authorName: clampStr(decoded.name || decoded.email?.split('@')[0] || 'نویسنده', 120),
        authorEmail: clampStr(decoded.email || '', 200),
        amount: reqAmount,
        cardNumber,
        shabaNumber,
        bankOwnerName,
        status: 'pending',
        receiptImage: '',
        authorNote,
        adminNote: '',
        requestedAt: now,
        processedBy: '',
      });
    }

    return NextResponse.json({ id: reqId, amount: reqAmount, ok: true });
  } catch (error) {
    console.error('POST /api/wallet error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}
