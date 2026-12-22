import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { catalogBooks } from '@/db/schema.ts';
import { clampStr, isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import { isSupabaseRestConfigured, sbSelectOne, sbUpdate } from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

export async function POST(
  req: Request,
  context: { params: Promise<{ bookId: string }> }
) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { bookId } = await context.params;
  const safeBookId = sanitizeId(bookId, 'book');

  try {
    const body = (await req.json()) as {
      decision?: 'approved' | 'rejected' | 'pending';
      reviewNote?: string;
    };

    const decision =
      body.decision === 'approved' || body.decision === 'rejected' ? body.decision : 'pending';
    const reviewNote = clampStr(String(body.reviewNote || '').trim(), 800);
    const now = new Date();
    const isPublished = decision === 'approved';

    if (isSupabaseRestConfigured()) {
      const existing = await sbSelectOne<{ id: string }>('catalog_books', {
        select: 'id',
        id: `eq.${safeBookId}`,
      });
      if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

      await sbUpdate(
        'catalog_books',
        { id: `eq.${safeBookId}` },
        {
          review_status: decision,
          review_note: reviewNote,
          reviewed_at: now.toISOString(),
          reviewed_by: decoded.uid,
          is_published: isPublished,
          updated_at: now.toISOString(),
        }
      );
      return NextResponse.json({ ok: true, reviewStatus: decision, isPublished });
    }

    await db
      .update(catalogBooks)
      .set({
        reviewStatus: decision,
        reviewNote,
        reviewedAt: now,
        reviewedBy: decoded.uid,
        isPublished,
        updatedAt: now,
      })
      .where(eq(catalogBooks.id, safeBookId));

    return NextResponse.json({ ok: true, reviewStatus: decision, isPublished });
  } catch (error) {
    console.error('POST /api/admin/books/[bookId]/review error:', error);
    return NextResponse.json({ error: 'Database update failed.' }, { status: 500 });
  }
}
