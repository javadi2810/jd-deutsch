import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { userPlaylists } from '@/db/schema.ts';
import {
  clampStr,
  sanitizeId,
  upsertUserFromToken,
  verifyBearerRequest,
} from '@/lib/auth-server.ts';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !decoded.email_verified) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await upsertUserFromToken(decoded);
    const body = (await req.json()) as {
      id?: string;
      name?: string;
      description?: string;
      color?: string;
      items?: unknown[];
    };
    const safeId = sanitizeId(body.id || '', 'pl');
    const now = new Date();
    const record = {
      uid: decoded.uid,
      id: safeId,
      name: clampStr((body.name || 'پلی‌لیست').trim(), 100),
      description: clampStr(body.description || '', 300),
      color: clampStr(body.color || '#4f46e5', 32),
      items: Array.isArray(body.items) ? body.items.slice(0, 500) : [],
      createdAt: now,
      updatedAt: now,
    };

    await db
      .insert(userPlaylists)
      .values(record)
      .onConflictDoUpdate({
        target: [userPlaylists.uid, userPlaylists.id],
        set: {
          name: record.name,
          description: record.description,
          color: record.color,
          items: record.items,
          updatedAt: now,
        },
      });

    return NextResponse.json({ ok: true, id: safeId });
  } catch (error) {
    console.error('POST /api/user/playlists error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !decoded.email_verified) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const id = new URL(req.url).searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }
  const safeId = sanitizeId(id, 'pl');

  try {
    await db
      .delete(userPlaylists)
      .where(and(eq(userPlaylists.uid, decoded.uid), eq(userPlaylists.id, safeId)));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/user/playlists error:', error);
    return NextResponse.json({ error: 'Database delete failed.' }, { status: 500 });
  }
}
