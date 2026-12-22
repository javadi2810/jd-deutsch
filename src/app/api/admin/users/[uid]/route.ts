import { NextResponse } from 'next/server';
import { count, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import {
  authorWallets,
  catalogBooks,
  personalBooks,
  subscriptions,
  userQuizHistory,
  userSrs,
  users,
} from '@/db/schema.ts';
import {
  clampStr,
  isPrimaryAdminEmail,
  isTokenAdmin,
  sanitizeId,
  verifyBearerRequest,
} from '@/lib/auth-server.ts';
import {
  isSupabaseRestConfigured,
  sbCount,
  sbSelect,
  sbSelectOne,
  sbUpdate,
  toMillis,
} from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

export async function GET(
  req: Request,
  context: { params: Promise<{ uid: string }> }
) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { uid } = await context.params;
  const targetUid = sanitizeId(uid, 'user');

  try {
    if (isSupabaseRestConfigured()) {
      const [u, sub, pBooks, cBooks, wallet, quizCount, srsCount] = await Promise.all([
        sbSelectOne<Record<string, unknown>>('users', { select: '*', uid: `eq.${targetUid}` }),
        sbSelectOne<Record<string, unknown>>('subscriptions', {
          select: '*',
          uid: `eq.${targetUid}`,
        }),
        sbSelect<Record<string, unknown>>('personal_books', {
          select: 'id,name,level,cover_image,cover_color,lesson_count,word_count,updated_at',
          uid: `eq.${targetUid}`,
          order: 'updated_at.desc',
          limit: '100',
        }).catch(() => []),
        sbSelect<Record<string, unknown>>('catalog_books', {
          select:
            'id,name,level,cover_image,cover_color,access_tier,price_toman,is_published,review_status,sales_count',
          author_uid: `eq.${targetUid}`,
          order: 'updated_at.desc',
          limit: '100',
        }).catch(() => []),
        sbSelectOne<Record<string, unknown>>('author_wallets', {
          select: '*',
          uid: `eq.${targetUid}`,
        }).catch(() => null),
        sbCount('user_quiz_history', { uid: `eq.${targetUid}` }).catch(() => 0),
        sbCount('user_srs', { uid: `eq.${targetUid}` }).catch(() => 0),
      ]);

      if (!u) return NextResponse.json({ error: 'Not found' }, { status: 404 });

      return NextResponse.json({
        user: {
          uid: String(u.uid || ''),
          email: String(u.email || ''),
          displayName: String(u.display_name || 'کاربر'),
          photoURL: u.photo_url ? String(u.photo_url) : undefined,
          role: String(u.role || 'learner'),
          isBlocked: Boolean(u.is_blocked),
          blockedReason: String(u.blocked_reason || ''),
          phone: String(u.phone || ''),
          adminNote: String(u.admin_note || ''),
          createdAt: toMillis(u.created_at),
          updatedAt: toMillis(u.updated_at),
        },
        subscription: sub
          ? {
              uid: String(sub.uid || ''),
              email: sub.email ? String(sub.email) : undefined,
              displayName: sub.display_name ? String(sub.display_name) : undefined,
              status:
                sub.status === 'active' || sub.status === 'revoked' ? sub.status : 'expired',
              planName: String(sub.plan_name || 'اشتراک ویژه'),
              startedAt: Number(sub.started_at || 0) || undefined,
              durationDays: Number(sub.duration_days || 0) || undefined,
              priceToman: Math.max(0, Number(sub.price_toman || 0)),
              expiresAt: Number(sub.expires_at || 0),
              note: sub.note ? String(sub.note) : undefined,
              updatedBy: String(sub.updated_by || ''),
              updatedAt: toMillis(sub.updated_at),
            }
          : null,
        personalBooks: pBooks.map((b) => ({
          id: String(b.id || ''),
          name: String(b.name || 'کتاب شخصی'),
          level: String(b.level || 'Other'),
          coverImage: b.cover_image ? String(b.cover_image) : undefined,
          coverColor: b.cover_color ? String(b.cover_color) : '#3b5bdb',
          lessonCount: Number(b.lesson_count || 0),
          wordCount: Number(b.word_count || 0),
          updatedAt: toMillis(b.updated_at),
        })),
        publishedBooks: cBooks.map((b) => ({
          id: String(b.id || ''),
          name: String(b.name || ''),
          level: String(b.level || 'Other'),
          coverImage: b.cover_image ? String(b.cover_image) : undefined,
          coverColor: b.cover_color ? String(b.cover_color) : '#3b5bdb',
          accessTier:
            b.access_tier === 'subscription' || b.access_tier === 'paid'
              ? b.access_tier
              : 'free',
          priceToman: Math.max(0, Number(b.price_toman || 0)),
          isPublished: Boolean(b.is_published),
          reviewStatus:
            b.review_status === 'pending' || b.review_status === 'rejected'
              ? b.review_status
              : 'approved',
          salesCount: Math.max(0, Number(b.sales_count || 0)),
        })),
        wallet: wallet
          ? {
              uid: String(wallet.uid || ''),
              displayName: String(wallet.display_name || ''),
              email: String(wallet.email || ''),
              pendingBalance: Math.max(0, Number(wallet.pending_balance || 0)),
              totalEarned: Math.max(0, Number(wallet.total_earned || 0)),
              totalPaidOut: Math.max(0, Number(wallet.total_paid_out || 0)),
              cardNumber: String(wallet.card_number || ''),
              shabaNumber: String(wallet.shaba_number || ''),
              bankOwnerName: String(wallet.bank_owner_name || ''),
              updatedAt: toMillis(wallet.updated_at),
            }
          : null,
        stats: {
          quizCount,
          srsCount,
          personalBookCount: pBooks.length,
          publishedBookCount: cBooks.length,
        },
      });
    }

    const [
      [u],
      [sub],
      pBooks,
      cBooks,
      [wallet],
      [quizRow],
      [srsRow],
    ] = await Promise.all([
      db.select().from(users).where(eq(users.uid, targetUid)).limit(1),
      db.select().from(subscriptions).where(eq(subscriptions.uid, targetUid)).limit(1),
      db.select().from(personalBooks).where(eq(personalBooks.uid, targetUid)).limit(100),
      db.select().from(catalogBooks).where(eq(catalogBooks.authorUid, targetUid)).limit(100),
      db.select().from(authorWallets).where(eq(authorWallets.uid, targetUid)).limit(1),
      db.select({ value: count() }).from(userQuizHistory).where(eq(userQuizHistory.uid, targetUid)),
      db.select({ value: count() }).from(userSrs).where(eq(userSrs.uid, targetUid)),
    ]);

    if (!u) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    return NextResponse.json({
      user: {
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        photoURL: u.photoUrl || undefined,
        role: u.role,
        isBlocked: Boolean(u.isBlocked),
        blockedReason: u.blockedReason || '',
        phone: u.phone || '',
        adminNote: u.adminNote || '',
        createdAt: u.createdAt.getTime(),
        updatedAt: u.updatedAt.getTime(),
      },
      subscription: sub
        ? {
            uid: sub.uid,
            email: sub.email || undefined,
            displayName: sub.displayName || undefined,
            status: sub.status === 'active' || sub.status === 'revoked' ? sub.status : 'expired',
            planName: sub.planName,
            expiresAt: Number(sub.expiresAt || 0),
            startedAt: Number(sub.startedAt || 0) || undefined,
            durationDays: Number(sub.durationDays || 0) || undefined,
            priceToman: Math.max(0, Number(sub.priceToman || 0)),
            note: sub.note || undefined,
            updatedBy: sub.updatedBy,
            updatedAt: sub.updatedAt.getTime(),
          }
        : null,
      personalBooks: pBooks.map((b) => ({
        id: b.id,
        name: b.name,
        level: b.level,
        coverImage: b.coverImage || undefined,
        coverColor: b.coverColor || '#3b5bdb',
        lessonCount: b.lessonCount,
        wordCount: b.wordCount,
        updatedAt: b.updatedAt.getTime(),
      })),
      publishedBooks: cBooks.map((b) => ({
        id: b.id,
        name: b.name,
        level: b.level,
        coverImage: b.coverImage || undefined,
        coverColor: b.coverColor || '#3b5bdb',
        accessTier:
          b.accessTier === 'subscription' || b.accessTier === 'paid'
            ? b.accessTier
            : 'free',
        priceToman: Number(b.priceToman || 0),
        isPublished: b.isPublished,
        reviewStatus:
          b.reviewStatus === 'pending' || b.reviewStatus === 'rejected'
            ? b.reviewStatus
            : 'approved',
        salesCount: Number(b.salesCount || 0),
      })),
      wallet: wallet
        ? {
            uid: wallet.uid,
            displayName: wallet.displayName,
            email: wallet.email,
            pendingBalance: Number(wallet.pendingBalance || 0),
            totalEarned: Number(wallet.totalEarned || 0),
            totalPaidOut: Number(wallet.totalPaidOut || 0),
            cardNumber: wallet.cardNumber,
            shabaNumber: wallet.shabaNumber,
            bankOwnerName: wallet.bankOwnerName,
            updatedAt: wallet.updatedAt.getTime(),
          }
        : null,
      stats: {
        quizCount: Number(quizRow?.value || 0),
        srsCount: Number(srsRow?.value || 0),
        personalBookCount: pBooks.length,
        publishedBookCount: cBooks.length,
      },
    });
  } catch (error) {
    console.error('GET /api/admin/users/[uid] error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ uid: string }> }
) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { uid } = await context.params;
  const targetUid = sanitizeId(uid, 'user');

  try {
    const body = (await req.json()) as {
      isBlocked?: boolean;
      blockedReason?: string;
      phone?: string;
      adminNote?: string;
    };

    if (body.isBlocked === true && targetUid === decoded.uid) {
      return NextResponse.json(
        { error: 'امکان مسدود کردن حساب خودتان وجود ندارد.' },
        { status: 400 }
      );
    }

    const now = new Date();
    if (isSupabaseRestConfigured()) {
      const existing = await sbSelectOne<{ uid: string; email?: string }>('users', {
        select: 'uid,email',
        uid: `eq.${targetUid}`,
      });
      if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      if (body.isBlocked === true && isPrimaryAdminEmail(existing.email)) {
        return NextResponse.json(
          { error: 'امکان مسدود کردن مدیر اصلی سایت وجود ندارد.' },
          { status: 400 }
        );
      }

      const patch: Record<string, unknown> = { updated_at: now.toISOString() };
      if (typeof body.isBlocked === 'boolean') {
        patch.is_blocked = body.isBlocked;
        patch.blocked_at = body.isBlocked ? now.toISOString() : null;
        patch.blocked_reason = body.isBlocked
          ? clampStr(String(body.blockedReason || '').trim(), 400)
          : '';
      }
      if (typeof body.phone === 'string') patch.phone = clampStr(body.phone.trim(), 40);
      if (typeof body.adminNote === 'string') patch.admin_note = clampStr(body.adminNote.trim(), 1000);

      await sbUpdate('users', { uid: `eq.${targetUid}` }, patch);
      return NextResponse.json({ ok: true });
    }

    const [existing] = await db.select().from(users).where(eq(users.uid, targetUid)).limit(1);
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (body.isBlocked === true && isPrimaryAdminEmail(existing.email)) {
      return NextResponse.json(
        { error: 'امکان مسدود کردن مدیر اصلی سایت وجود ندارد.' },
        { status: 400 }
      );
    }

    const patch: Partial<typeof users.$inferInsert> = { updatedAt: now };
    if (typeof body.isBlocked === 'boolean') {
      patch.isBlocked = body.isBlocked;
      patch.blockedAt = body.isBlocked ? now : null;
      patch.blockedReason = body.isBlocked
        ? clampStr(String(body.blockedReason || '').trim(), 400)
        : '';
    }
    if (typeof body.phone === 'string') patch.phone = clampStr(body.phone.trim(), 40);
    if (typeof body.adminNote === 'string') patch.adminNote = clampStr(body.adminNote.trim(), 1000);

    await db.update(users).set(patch).where(eq(users.uid, targetUid));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('PATCH /api/admin/users/[uid] error:', error);
    return NextResponse.json({ error: 'Database update failed.' }, { status: 500 });
  }
}
