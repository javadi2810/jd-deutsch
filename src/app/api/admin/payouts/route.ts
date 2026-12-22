import { NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { authorWallets, bookSales, payoutRequests, walletTransactions } from '@/db/schema.ts';
import { clampStr, isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import { generateSafeId, validateReceiptImage } from '@/lib/platform-server.ts';
import {
  isSupabaseRestConfigured,
  sbInsert,
  sbSelect,
  sbSelectOne,
  sbUpdate,
  toMillis,
} from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    if (isSupabaseRestConfigured()) {
      const [wallets, requests, transactions] = await Promise.all([
        sbSelect<Record<string, unknown>>('author_wallets', {
          select: '*',
          order: 'pending_balance.desc',
          limit: '300',
        }),
        sbSelect<Record<string, unknown>>('payout_requests', {
          select: '*',
          order: 'requested_at.desc',
          limit: '300',
        }),
        sbSelect<Record<string, unknown>>('wallet_transactions', {
          select: '*',
          order: 'created_at.desc',
          limit: '300',
        }),
      ]);

      return NextResponse.json({
        wallets: wallets.map((w) => ({
          uid: String(w.uid || ''),
          displayName: String(w.display_name || 'نویسنده'),
          email: String(w.email || ''),
          pendingBalance: Math.max(0, Number(w.pending_balance || 0)),
          totalEarned: Math.max(0, Number(w.total_earned || 0)),
          totalPaidOut: Math.max(0, Number(w.total_paid_out || 0)),
          cardNumber: String(w.card_number || ''),
          shabaNumber: String(w.shaba_number || ''),
          bankOwnerName: String(w.bank_owner_name || ''),
          updatedAt: toMillis(w.updated_at),
        })),
        requests: requests.map((r) => ({
          id: String(r.id || ''),
          authorUid: String(r.author_uid || ''),
          authorName: String(r.author_name || 'نویسنده'),
          authorEmail: String(r.author_email || ''),
          amount: Math.max(0, Number(r.amount || 0)),
          cardNumber: String(r.card_number || ''),
          shabaNumber: String(r.shaba_number || ''),
          bankOwnerName: String(r.bank_owner_name || ''),
          status:
            r.status === 'paid' || r.status === 'rejected' ? r.status : 'pending',
          receiptImage: r.receipt_image ? String(r.receipt_image) : undefined,
          authorNote: r.author_note ? String(r.author_note) : undefined,
          adminNote: r.admin_note ? String(r.admin_note) : undefined,
          requestedAt: toMillis(r.requested_at),
          processedAt: r.processed_at ? toMillis(r.processed_at) : undefined,
          processedBy: r.processed_by ? String(r.processed_by) : undefined,
        })),
        transactions: transactions.map((t) => ({
          id: String(t.id || ''),
          authorUid: String(t.author_uid || ''),
          type: t.type === 'payout' || t.type === 'adjustment' ? t.type : 'sale_credit',
          amount: Number(t.amount || 0),
          balanceAfter: Math.max(0, Number(t.balance_after || 0)),
          refId: t.ref_id ? String(t.ref_id) : undefined,
          description: String(t.description || ''),
          receiptImage: t.receipt_image ? String(t.receipt_image) : undefined,
          createdBy: t.created_by ? String(t.created_by) : undefined,
          createdAt: toMillis(t.created_at),
        })),
      });
    }

    const [wallets, requests, transactions] = await Promise.all([
      db.select().from(authorWallets).orderBy(desc(authorWallets.pendingBalance)).limit(300),
      db.select().from(payoutRequests).orderBy(desc(payoutRequests.requestedAt)).limit(300),
      db.select().from(walletTransactions).orderBy(desc(walletTransactions.createdAt)).limit(300),
    ]);

    return NextResponse.json({
      wallets: wallets.map((w) => ({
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
      })),
      requests: requests.map((r) => ({
        id: r.id,
        authorUid: r.authorUid,
        authorName: r.authorName,
        authorEmail: r.authorEmail,
        amount: Number(r.amount || 0),
        cardNumber: r.cardNumber,
        shabaNumber: r.shabaNumber,
        bankOwnerName: r.bankOwnerName,
        status: r.status === 'paid' || r.status === 'rejected' ? r.status : 'pending',
        receiptImage: r.receiptImage || undefined,
        authorNote: r.authorNote || undefined,
        adminNote: r.adminNote || undefined,
        requestedAt: r.requestedAt.getTime(),
        processedAt: r.processedAt ? r.processedAt.getTime() : undefined,
        processedBy: r.processedBy || undefined,
      })),
      transactions: transactions.map((t) => ({
        id: t.id,
        authorUid: t.authorUid,
        type: t.type === 'payout' || t.type === 'adjustment' ? t.type : 'sale_credit',
        amount: Number(t.amount || 0),
        balanceAfter: Number(t.balanceAfter || 0),
        refId: t.refId || undefined,
        description: t.description,
        receiptImage: t.receiptImage || undefined,
        createdBy: t.createdBy || undefined,
        createdAt: t.createdAt.getTime(),
      })),
    });
  } catch (error) {
    console.error('GET /api/admin/payouts error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      mode?: 'request' | 'direct';
      requestId?: string;
      authorUid?: string;
      decision?: 'paid' | 'rejected';
      receiptImage?: string;
      adminNote?: string;
    };

    const receiptImage = validateReceiptImage(body.receiptImage);
    const adminNote = clampStr(String(body.adminNote || '').trim(), 600);
    const now = new Date();
    const txId = generateSafeId('tx');

    // Direct wallet settlement/zero-out by admin (without a prior payout request)
    if (body.mode === 'direct') {
      const targetUid = sanitizeId(body.authorUid || '', 'author');
      if (!targetUid) return NextResponse.json({ error: 'Missing authorUid' }, { status: 400 });

      const w = isSupabaseRestConfigured()
        ? await sbSelectOne<Record<string, unknown>>('author_wallets', {
            select: '*',
            uid: `eq.${targetUid}`,
          })
        : await db
            .select()
            .from(authorWallets)
            .where(eq(authorWallets.uid, targetUid))
            .limit(1)
            .then((r) =>
              r[0]
                ? {
                    pending_balance: r[0].pendingBalance,
                    total_paid_out: r[0].totalPaidOut,
                  }
                : null
            );

      const amount = Math.max(0, Number(w?.pending_balance || 0));
      if (amount <= 0) {
        return NextResponse.json({ error: 'موجودی این کیف پول صفر است.' }, { status: 400 });
      }
      const nextPaidOut = Math.max(0, Number(w?.total_paid_out || 0)) + amount;

      if (isSupabaseRestConfigured()) {
        await sbUpdate(
          'author_wallets',
          { uid: `eq.${targetUid}` },
          { pending_balance: 0, total_paid_out: nextPaidOut, updated_at: now.toISOString() }
        );
        await sbUpdate(
          'book_sales',
          { author_uid: `eq.${targetUid}`, settlement_status: 'eq.pending' },
          { settlement_status: 'settled', payout_id: txId }
        ).catch(() => {});
        await sbUpdate(
          'payout_requests',
          { author_uid: `eq.${targetUid}`, status: 'eq.pending' },
          {
            status: 'paid',
            receipt_image: receiptImage,
            admin_note: adminNote || 'تسویه مستقیم و صفر کردن کیف پول توسط مدیر',
            processed_at: now.toISOString(),
            processed_by: decoded.uid,
          }
        ).catch(() => {});
        await sbInsert('wallet_transactions', {
          id: txId,
          author_uid: targetUid,
          type: 'payout',
          amount: -amount,
          balance_after: 0,
          ref_id: txId,
          description: adminNote || 'تسویه کامل و صفر کردن کیف پول توسط مدیر',
          receipt_image: receiptImage,
          created_by: decoded.uid,
          created_at: now.toISOString(),
        });
      } else {
        await db
          .update(authorWallets)
          .set({ pendingBalance: 0, totalPaidOut: nextPaidOut, updatedAt: now })
          .where(eq(authorWallets.uid, targetUid));
        await db
          .update(bookSales)
          .set({ settlementStatus: 'settled', payoutId: txId })
          .where(
            and(eq(bookSales.authorUid, targetUid), eq(bookSales.settlementStatus, 'pending'))
          );
        await db
          .update(payoutRequests)
          .set({
            status: 'paid',
            receiptImage,
            adminNote: adminNote || 'تسویه مستقیم و صفر کردن کیف پول توسط مدیر',
            processedAt: now,
            processedBy: decoded.uid,
          })
          .where(and(eq(payoutRequests.authorUid, targetUid), eq(payoutRequests.status, 'pending')));
        await db.insert(walletTransactions).values({
          id: txId,
          authorUid: targetUid,
          type: 'payout',
          amount: -amount,
          balanceAfter: 0,
          refId: txId,
          description: adminNote || 'تسویه کامل و صفر کردن کیف پول توسط مدیر',
          receiptImage,
          createdBy: decoded.uid,
          createdAt: now,
        });
      }

      return NextResponse.json({ ok: true, paidAmount: amount });
    }

    // Resolve an author's withdrawal request
    if (!body.requestId) return NextResponse.json({ error: 'Missing requestId' }, { status: 400 });
    const reqId = sanitizeId(body.requestId, 'payreq');
    const decision = body.decision === 'rejected' ? 'rejected' : 'paid';

    const pr = isSupabaseRestConfigured()
      ? await sbSelectOne<Record<string, unknown>>('payout_requests', {
          select: '*',
          id: `eq.${reqId}`,
        })
      : await db
          .select()
          .from(payoutRequests)
          .where(eq(payoutRequests.id, reqId))
          .limit(1)
          .then((r) =>
            r[0]
              ? {
                  id: r[0].id,
                  author_uid: r[0].authorUid,
                  amount: r[0].amount,
                  status: r[0].status,
                }
              : null
          );

    if (!pr) return NextResponse.json({ error: 'درخواست پیدا نشد.' }, { status: 404 });
    if (String(pr.status) !== 'pending') {
      return NextResponse.json({ error: 'این درخواست قبلاً بررسی شده است.' }, { status: 400 });
    }

    const authorUid = String(pr.author_uid || '');
    const amount = Math.max(0, Number(pr.amount || 0));

    if (decision === 'rejected') {
      if (isSupabaseRestConfigured()) {
        await sbUpdate(
          'payout_requests',
          { id: `eq.${reqId}` },
          {
            status: 'rejected',
            admin_note: adminNote || 'رد شده توسط مدیر',
            processed_at: now.toISOString(),
            processed_by: decoded.uid,
          }
        );
      } else {
        await db
          .update(payoutRequests)
          .set({
            status: 'rejected',
            adminNote: adminNote || 'رد شده توسط مدیر',
            processedAt: now,
            processedBy: decoded.uid,
          })
          .where(eq(payoutRequests.id, reqId));
      }
      return NextResponse.json({ ok: true });
    }

    // Paid: deduct wallet balance (never below 0), record payout tx with receipt screenshot
    const w = isSupabaseRestConfigured()
      ? await sbSelectOne<Record<string, unknown>>('author_wallets', {
          select: '*',
          uid: `eq.${authorUid}`,
        })
      : await db
          .select()
          .from(authorWallets)
          .where(eq(authorWallets.uid, authorUid))
          .limit(1)
          .then((r) =>
            r[0]
              ? {
                  pending_balance: r[0].pendingBalance,
                  total_paid_out: r[0].totalPaidOut,
                }
              : null
          );

    const curBalance = Math.max(0, Number(w?.pending_balance || 0));
    const actualPaid = Math.min(curBalance, amount);
    const nextBalance = Math.max(0, curBalance - actualPaid);
    const nextPaidOut = Math.max(0, Number(w?.total_paid_out || 0)) + actualPaid;

    if (isSupabaseRestConfigured()) {
      await sbUpdate(
        'payout_requests',
        { id: `eq.${reqId}` },
        {
          status: 'paid',
          receipt_image: receiptImage,
          admin_note: adminNote || 'واریز و تسویه انجام شد',
          processed_at: now.toISOString(),
          processed_by: decoded.uid,
        }
      );
      await sbUpdate(
        'author_wallets',
        { uid: `eq.${authorUid}` },
        {
          pending_balance: nextBalance,
          total_paid_out: nextPaidOut,
          updated_at: now.toISOString(),
        }
      );
      if (nextBalance === 0) {
        await sbUpdate(
          'book_sales',
          { author_uid: `eq.${authorUid}`, settlement_status: 'eq.pending' },
          { settlement_status: 'settled', payout_id: reqId }
        ).catch(() => {});
      }
      await sbInsert('wallet_transactions', {
        id: txId,
        author_uid: authorUid,
        type: 'payout',
        amount: -actualPaid,
        balance_after: nextBalance,
        ref_id: reqId,
        description: adminNote || `واریز درخواست برداشت (${actualPaid.toLocaleString('fa-IR')} تومان)`,
        receipt_image: receiptImage,
        created_by: decoded.uid,
        created_at: now.toISOString(),
      });
    } else {
      await db
        .update(payoutRequests)
        .set({
          status: 'paid',
          receiptImage,
          adminNote: adminNote || 'واریز و تسویه انجام شد',
          processedAt: now,
          processedBy: decoded.uid,
        })
        .where(eq(payoutRequests.id, reqId));
      await db
        .update(authorWallets)
        .set({ pendingBalance: nextBalance, totalPaidOut: nextPaidOut, updatedAt: now })
        .where(eq(authorWallets.uid, authorUid));
      if (nextBalance === 0) {
        await db
          .update(bookSales)
          .set({ settlementStatus: 'settled', payoutId: reqId })
          .where(
            and(eq(bookSales.authorUid, authorUid), eq(bookSales.settlementStatus, 'pending'))
          );
      }
      await db.insert(walletTransactions).values({
        id: txId,
        authorUid,
        type: 'payout',
        amount: -actualPaid,
        balanceAfter: nextBalance,
        refId: reqId,
        description: adminNote || `واریز درخواست برداشت (${actualPaid.toLocaleString('fa-IR')} تومان)`,
        receiptImage,
        createdBy: decoded.uid,
        createdAt: now,
      });
    }

    return NextResponse.json({ ok: true, paidAmount: actualPaid, balanceAfter: nextBalance });
  } catch (error) {
    console.error('PATCH /api/admin/payouts error:', error);
    return NextResponse.json({ error: 'Database update failed.' }, { status: 500 });
  }
}
