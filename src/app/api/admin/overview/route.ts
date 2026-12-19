import { NextResponse } from 'next/server';
import { count } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { catalogBooks, catalogMedia, users } from '@/db/schema.ts';
import { isTokenAdmin, verifyBearerRequest } from '@/lib/auth-server.ts';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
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
      })),
    });
  } catch (error) {
    console.error('GET /api/admin/overview error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}
