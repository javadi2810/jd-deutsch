import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { authorWallets, bookSales, catalogBooks, walletTransactions } from '@/db/schema.ts';
import { clampInt, clampStr, isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import {
  computeCommissionSplit,
  generateSafeId,
  getPlatformSettingsServer,
  validateReceiptImage,
} from '@/lib/platform-server.ts';
import {
  isSupabaseRestConfigured,
  sbInsert,
  sbSelect,
  sbSelectOne,
  sbUpdate,
  toMillis,
} from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

function mapSbSale(r: Record<string, unknown>) {
  return {
    id: String(r.id || ''),
    saleKind: r.sale_kind === 'subscription' ? 'subscription' : 'book',
    bookId: String(r.book_id || ''),
    bookName: String(r.book_name || ''),
    authorUid: String(r.author_uid || ''),
    authorName: String(r.author_name || ''),
    buyerUid: String(r.buyer_uid || ''),
    buyerEmail: String(r.buyer_email || ''),
    buyerName: String(r.buyer_name || ''),
    grossAmount: Math.max(0, Number(r.gross_amount || 0)),
    commissionPercent: Math.max(0, Math.min(90, Number(r.commission_percent ?? 20))),
    commissionAmount: Math.max(0, Number(r.commission_amount || 0)),
    authorNetAmount: Math.max(0, Number(r.author_net_amount || 0)),
    saleSource: r.sale_source === 'admin' ? 'admin' : 'manual_bale',
    settlementStatus: r.settlement_status === 'settled' ? 'settled' : 'pending',
    payoutId: r.payout_id ? String(r.payout_id) : undefined,
    receiptImage: r.receipt_image ? String(r.receipt_image) : undefined,
    note: r.note ? String(r.note) : undefined,
    soldAt: toMillis(r.sold_at),
    createdAt: toMillis(r.created_at),
  };
}

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    if (isSupabaseRestConfigured()) {
      const rows = await sbSelect<Record<string, unknown>>('book_sales', {
        select: '*',
        order: 'sold_at.desc',
        limit: '500',
      });
      return NextResponse.json({ items: rows.map(mapSbSale) });
    }

    const rows = await db
      .select()
      .from(bookSales)
      .orderBy(desc(bookSales.soldAt))
      .limit(500);

    return NextResponse.json({
      items: rows.map((r) => ({
        id: r.id,
        saleKind: r.saleKind === 'subscription' ? 'subscription' : 'book',
        bookId: r.bookId,
        bookName: r.bookName,
        authorUid: r.authorUid,
        authorName: r.authorName,
        buyerUid: r.buyerUid,
        buyerEmail: r.buyerEmail,
        buyerName: r.buyerName,
        grossAmount: Number(r.grossAmount || 0),
        commissionPercent: Number(r.commissionPercent ?? 20),
        commissionAmount: Number(r.commissionAmount || 0),
        authorNetAmount: Number(r.authorNetAmount || 0),
        saleSource: r.saleSource === 'admin' ? 'admin' : 'manual_bale',
        settlementStatus: r.settlementStatus === 'settled' ? 'settled' : 'pending',
        payoutId: r.payoutId || undefined,
        receiptImage: r.receiptImage || undefined,
        note: r.note || undefined,
        soldAt: r.soldAt.getTime(),
        createdAt: r.createdAt.getTime(),
      })),
    });
  } catch (error) {
    console.error('GET /api/admin/sales error:', error);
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
      saleKind?: 'book' | 'subscription';
      bookId?: string;
      bookName?: string;
      buyerUid?: string;
      buyerEmail?: string;
      buyerName?: string;
      grossAmount?: number;
      commissionPercent?: number;
      receiptImage?: string;
      note?: string;
      soldAt?: string | number;
    };

    const saleKind = body.saleKind === 'subscription' ? 'subscription' : 'book';
    const settings = await getPlatformSettingsServer();
    const saleId = generateSafeId('sale');
    const now = new Date();
    const soldAtDate = body.soldAt ? new Date(body.soldAt) : now;
    const validSoldAt = Number.isNaN(soldAtDate.getTime()) ? now : soldAtDate;
    const receiptImage = validateReceiptImage(body.receiptImage);

    let bookId = '';
    let bookName = clampStr(String(body.bookName || 'فروش اشتراک ویژه').trim(), 160);
    let authorUid = '';
    let authorName = 'JD Deutsch';
    let grossAmount = clampInt(body.grossAmount ?? 0, 1000, 500_000_000);
    let pct = 100; // subscriptions are 100% platform revenue
    let prevSalesCount = 0;

    if (saleKind === 'book') {
      if (!body.bookId) {
        return NextResponse.json({ error: 'لطفاً کتاب مورد نظر را انتخاب کنید.' }, { status: 400 });
      }
      bookId = sanitizeId(body.bookId, 'book');
      const bookRow = isSupabaseRestConfigured()
        ? await sbSelectOne<Record<string, unknown>>('catalog_books', {
            select: 'id,name,author_uid,author_name,price_toman,commission_percent,sales_count',
            id: `eq.${bookId}`,
          })
        : await db
            .select()
            .from(catalogBooks)
            .where(eq(catalogBooks.id, bookId))
            .limit(1)
            .then((arr) =>
              arr[0]
                ? {
                    id: arr[0].id,
                    name: arr[0].name,
                    author_uid: arr[0].authorUid,
                    author_name: arr[0].authorName,
                    price_toman: arr[0].priceToman,
                    commission_percent: arr[0].commissionPercent,
                    sales_count: arr[0].salesCount,
                  }
                : null
            );

      if (!bookRow) {
        return NextResponse.json({ error: 'کتاب پیدا نشد.' }, { status: 404 });
      }
      bookName = String(bookRow.name || bookName);
      authorUid = String(bookRow.author_uid || '');
      authorName = String(bookRow.author_name || 'نویسنده');
      prevSalesCount = Math.max(0, Number(bookRow.sales_count || 0));
      if (!body.grossAmount && Number(bookRow.price_toman) > 0) {
        grossAmount = clampInt(bookRow.price_toman, 1000, 500_000_000);
      }
      pct =
        body.commissionPercent !== undefined
          ? clampInt(body.commissionPercent, 0, 90)
          : clampInt(bookRow.commission_percent ?? settings.commissionPercent, 0, 90);
    }

    // If the book belongs to the admin themselves, platform keeps the whole amount and marks settled
    const isAdminBook = saleKind === 'book' && authorUid === decoded.uid;
    const split =
      saleKind === 'subscription' || isAdminBook
        ? {
            grossAmount,
            commissionPercent: 100,
            commissionAmount: grossAmount,
            authorNetAmount: 0,
          }
        : computeCommissionSplit(grossAmount, pct);

    const settlementStatus = saleKind === 'subscription' || isAdminBook ? 'settled' : 'pending';

    const buyerUid = body.buyerUid ? sanitizeId(body.buyerUid, 'buyer') : '';
    const buyerEmail = clampStr(String(body.buyerEmail || '').trim(), 200);
    const buyerName = clampStr(String(body.buyerName || buyerEmail || 'خریدار').trim(), 120);
    const note = clampStr(String(body.note || '').trim(), 800);

    if (isSupabaseRestConfigured()) {
      await sbInsert('book_sales', {
        id: saleId,
        sale_kind: saleKind,
        book_id: bookId,
        book_name: bookName,
        author_uid: authorUid,
        author_name: authorName,
        buyer_uid: buyerUid,
        buyer_email: buyerEmail,
        buyer_name: buyerName,
        gross_amount: split.grossAmount,
        commission_percent: split.commissionPercent,
        commission_amount: split.commissionAmount,
        author_net_amount: split.authorNetAmount,
        sale_source: 'manual_bale',
        settlement_status: settlementStatus,
        payout_id: '',
        receipt_image: receiptImage,
        note,
        sold_at: validSoldAt.toISOString(),
        created_by: decoded.uid,
        created_at: now.toISOString(),
      });

      if (saleKind === 'book' && bookId) {
        await sbUpdate(
          'catalog_books',
          { id: `eq.${bookId}` },
          { sales_count: prevSalesCount + 1, updated_at: now.toISOString() }
        ).catch(() => {});
      }

      if (saleKind === 'book' && authorUid && split.authorNetAmount > 0 && !isAdminBook) {
        const w = await sbSelectOne<Record<string, unknown>>('author_wallets', {
          select: '*',
          uid: `eq.${authorUid}`,
        });
        const nextPending = Math.max(0, Number(w?.pending_balance || 0)) + split.authorNetAmount;
        const nextTotal = Math.max(0, Number(w?.total_earned || 0)) + split.authorNetAmount;

        await sbInsert(
          'author_wallets',
          {
            uid: authorUid,
            display_name: String(w?.display_name || authorName),
            email: String(w?.email || ''),
            pending_balance: nextPending,
            total_earned: nextTotal,
            total_paid_out: Math.max(0, Number(w?.total_paid_out || 0)),
            card_number: String(w?.card_number || ''),
            shaba_number: String(w?.shaba_number || ''),
            bank_owner_name: String(w?.bank_owner_name || ''),
            updated_at: now.toISOString(),
          },
          { upsert: true, onConflict: 'uid' }
        );

        await sbInsert('wallet_transactions', {
          id: generateSafeId('tx'),
          author_uid: authorUid,
          type: 'sale_credit',
          amount: split.authorNetAmount,
          balance_after: nextPending,
          ref_id: saleId,
          description: `فروش کتاب «${bookName}» به ${buyerName} (کارمزد ${split.commissionPercent}٪ کسر شد)`,
          receipt_image: receiptImage,
          created_by: decoded.uid,
          created_at: now.toISOString(),
        });
      }
    } else {
      await db.insert(bookSales).values({
        id: saleId,
        saleKind,
        bookId,
        bookName,
        authorUid,
        authorName,
        buyerUid,
        buyerEmail,
        buyerName,
        grossAmount: split.grossAmount,
        commissionPercent: split.commissionPercent,
        commissionAmount: split.commissionAmount,
        authorNetAmount: split.authorNetAmount,
        saleSource: 'manual_bale',
        settlementStatus,
        payoutId: '',
        receiptImage,
        note,
        soldAt: validSoldAt,
        createdBy: decoded.uid,
        createdAt: now,
      });

      if (saleKind === 'book' && bookId) {
        await db
          .update(catalogBooks)
          .set({ salesCount: prevSalesCount + 1, updatedAt: now })
          .where(eq(catalogBooks.id, bookId));
      }

      if (saleKind === 'book' && authorUid && split.authorNetAmount > 0 && !isAdminBook) {
        const [w] = await db
          .select()
          .from(authorWallets)
          .where(eq(authorWallets.uid, authorUid))
          .limit(1);
        const nextPending = Math.max(0, Number(w?.pendingBalance || 0)) + split.authorNetAmount;
        const nextTotal = Math.max(0, Number(w?.totalEarned || 0)) + split.authorNetAmount;

        await db
          .insert(authorWallets)
          .values({
            uid: authorUid,
            displayName: w?.displayName || authorName,
            email: w?.email || '',
            pendingBalance: nextPending,
            totalEarned: nextTotal,
            totalPaidOut: Number(w?.totalPaidOut || 0),
            cardNumber: w?.cardNumber || '',
            shabaNumber: w?.shabaNumber || '',
            bankOwnerName: w?.bankOwnerName || '',
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: authorWallets.uid,
            set: {
              pendingBalance: nextPending,
              totalEarned: nextTotal,
              updatedAt: now,
            },
          });

        await db.insert(walletTransactions).values({
          id: generateSafeId('tx'),
          authorUid,
          type: 'sale_credit',
          amount: split.authorNetAmount,
          balanceAfter: nextPending,
          refId: saleId,
          description: `فروش کتاب «${bookName}» به ${buyerName} (کارمزد ${split.commissionPercent}٪ کسر شد)`,
          receiptImage,
          createdBy: decoded.uid,
          createdAt: now,
        });
      }
    }

    return NextResponse.json({
      id: saleId,
      ...split,
      settlementStatus,
      ok: true,
    });
  } catch (error) {
    console.error('POST /api/admin/sales error:', error);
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
      settlementStatus?: 'pending' | 'settled';
      receiptImage?: string;
      note?: string;
    };
    if (!body.id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const safeId = sanitizeId(body.id, 'sale');

    const patch: Record<string, unknown> = {};
    if (body.settlementStatus === 'settled' || body.settlementStatus === 'pending') {
      patch.settlement_status = body.settlementStatus;
    }
    if (body.receiptImage !== undefined) {
      patch.receipt_image = validateReceiptImage(body.receiptImage);
    }
    if (body.note !== undefined) {
      patch.note = clampStr(body.note, 800);
    }

    if (isSupabaseRestConfigured()) {
      await sbUpdate('book_sales', { id: `eq.${safeId}` }, patch);
    } else {
      await db
        .update(bookSales)
        .set({
          ...(body.settlementStatus ? { settlementStatus: body.settlementStatus } : {}),
          ...(body.receiptImage !== undefined
            ? { receiptImage: validateReceiptImage(body.receiptImage) }
            : {}),
          ...(body.note !== undefined ? { note: clampStr(body.note, 800) } : {}),
        })
        .where(eq(bookSales.id, safeId));
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('PATCH /api/admin/sales error:', error);
    return NextResponse.json({ error: 'Database update failed.' }, { status: 500 });
  }
}
