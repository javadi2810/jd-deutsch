import { NextResponse } from 'next/server';
import { count } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { catalogBooks, catalogMedia, users } from '@/db/schema.ts';
import { isTokenAdmin, verifyBearerRequest } from '@/lib/auth-server.ts';
import {
  isSupabaseRestConfigured,
  sbCount,
  sbSelect,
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
      const [books, media, userTotal, userRows, pendingBooks, pendingPayouts] = await Promise.all([
        sbCount('catalog_books'),
        sbCount('catalog_media'),
        sbCount('users'),
        sbSelect<Record<string, unknown>>('users', {
          select: '*',
          limit: '500',
          order: 'created_at.desc',
        }),
        sbCount('catalog_books', { review_status: 'eq.pending' }).catch(() => 0),
        sbCount('payout_requests', { status: 'eq.pending' }).catch(() => 0),
      ]);

      return NextResponse.json({
        stats: {
          books,
          media,
          users: userTotal,
          pendingBooks,
          pendingPayouts,
        },
        users: userRows.map((u) => ({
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
        })),
      });
    }

    const [[booksRow], [mediaRow], [usersRow], userRows] = await Promise.all([
      db.select({ value: count() }).from(catalogBooks),
      db.select({ value: count() }).from(catalogMedia),
      db.select({ value: count() }).from(users),
      db.select().from(users).limit(500),
    ]);

    return NextResponse.json({
      stats: {
        books: Number(booksRow?.value || 0),
        media: Number(mediaRow?.value || 0),
        users: Number(usersRow?.value || 0),
        pendingBooks: 0,
        pendingPayouts: 0,
      },
      users: userRows.map((u) => ({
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
      })),
    });
  } catch (error) {
    console.error('GET /api/admin/overview error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}
