import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { userFolders } from '@/db/schema.ts';
import {
  clampStr,
  sanitizeId,
  upsertUserFromToken,
  verifyBearerRequest,
} from '@/lib/auth-server.ts';
import { isSupabaseRestConfigured, sbDelete, sbInsert } from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

const VALID_SECTIONS = new Set(['words', 'reading', 'flashcards', 'saved', 'dictionary']);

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
      color?: string;
      section?: string;
      bookId?: string;
      lessonId?: string;
      items?: unknown[];
    };
    const safeId = sanitizeId(body.id || '', 'folder');
    const safeSection =
      body.section && VALID_SECTIONS.has(body.section) ? body.section : 'saved';
    const now = new Date();
    const record = {
      uid: decoded.uid,
      id: safeId,
      name: clampStr((body.name || 'پوشه').trim(), 100),
      color: clampStr(body.color || '#6366f1', 32),
      section: safeSection,
      bookId: clampStr(body.bookId || '', 128),
      lessonId: clampStr(body.lessonId || '', 128),
      items: Array.isArray(body.items) ? body.items.slice(0, 500) : [],
      updatedAt: now,
    };

    if (isSupabaseRestConfigured()) {
      await sbInsert(
        'user_folders',
        {
          uid: record.uid,
          id: record.id,
          name: record.name,
          color: record.color,
          section: record.section,
          book_id: record.bookId,
          lesson_id: record.lessonId,
          items: record.items,
          updated_at: now.toISOString(),
        },
        { upsert: true, onConflict: 'uid,id' }
      );
      return NextResponse.json({ ok: true, id: safeId });
    }

    await db
      .insert(userFolders)
      .values(record)
      .onConflictDoUpdate({
        target: [userFolders.uid, userFolders.id],
        set: {
          name: record.name,
          color: record.color,
          section: record.section,
          bookId: record.bookId,
          lessonId: record.lessonId,
          items: record.items,
          updatedAt: now,
        },
      });

    return NextResponse.json({ ok: true, id: safeId });
  } catch (error) {
    console.error('POST /api/user/folders error:', error);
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
  const safeId = sanitizeId(id, 'folder');

  try {
    if (isSupabaseRestConfigured()) {
      await sbDelete('user_folders', {
        uid: `eq.${decoded.uid}`,
        id: `eq.${safeId}`,
      });
      return NextResponse.json({ ok: true });
    }
    await db
      .delete(userFolders)
      .where(and(eq(userFolders.uid, decoded.uid), eq(userFolders.id, safeId)));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/user/folders error:', error);
    return NextResponse.json({ error: 'Database delete failed.' }, { status: 500 });
  }
}
