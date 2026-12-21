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
      const [books, media, userTotal, userRows] = await Promise.all([
        sbCount('catalog_books'),
        sbCount('catalog_media'),
        sbCount('users'),
        sbSelect<Record<string, unknown>>('users', {
          select: '*',
          limit: '200',
          order: 'created_at.desc',
        }),
      ]);

      return NextResponse.json({
        stats: {
          books,
          media,
          users: userTotal,
        },
        users: userRows.map((u) => ({
          uid: String(u.uid || ''),
          email: String(u.email || ''),
          displayName: String(u.display_name || 'کاربر'),
          photoURL: u.photo_url ? String(u.photo_url) : undefined,
          role: String(u.role || 'learner'),
          createdAt: toMillis(u.created_at),
          updatedAt: toMillis(u.updated_at),
        })),
      });
    }

    const [[booksRow], [mediaRow], [usersRow], userRows] = await Promise.all([
      db.select({ value: count() }).from(catalogBooks),
      db.select({ value: count() }).from(catalogMedia),
      db.select({ value: count() }).from(users),
      db.select().from(users).limit(200),
    ]);

    return NextResponse.json({
      stats: {
        books: Number(booksRow?.value || 0),
        media: Number(mediaRow?.value || 0),
        users: Number(usersRow?.value || 0),
      },
      users: userRows.map((u) => ({
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        photoURL: u.photoUrl || undefined,
        role: u.role,
        createdAt: u.createdAt.getTime(),
        updatedAt: u.updatedAt.getTime(),
      })),
    });
  } catch (error) {
    console.error('GET /api/admin/overview error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}
