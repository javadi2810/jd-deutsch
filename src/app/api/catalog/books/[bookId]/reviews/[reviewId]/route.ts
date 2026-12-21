import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { bookReviews } from '@/db/schema.ts';
import { isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import { isSupabaseRestConfigured, sbDelete, sbSelectOne } from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

export async function DELETE(
  req: Request,
  context: { params: Promise<{ bookId: string; reviewId: string }> }
) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !decoded.email_verified) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { bookId, reviewId } = await context.params;
  const safeBookId = sanitizeId(bookId, 'book');
  const safeReviewId = sanitizeId(reviewId, 'rev');

  try {
    if (isSupabaseRestConfigured()) {
      const existing = await sbSelectOne<{ author_uid: string }>('book_reviews', {
        select: 'author_uid',
        book_id: `eq.${safeBookId}`,
        id: `eq.${safeReviewId}`,
      });
      if (!existing) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
      }
      const isAdmin = await isTokenAdmin(decoded);
      if (!isAdmin && existing.author_uid !== decoded.uid) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      await sbDelete('book_reviews', {
        book_id: `eq.${safeBookId}`,
        id: `eq.${safeReviewId}`,
      });
      return NextResponse.json({ ok: true });
    }

    const [existing] = await db
      .select({ authorUid: bookReviews.authorUid })
      .from(bookReviews)
      .where(and(eq(bookReviews.bookId, safeBookId), eq(bookReviews.id, safeReviewId)))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const isAdmin = await isTokenAdmin(decoded);
    if (!isAdmin && existing.authorUid !== decoded.uid) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await db
      .delete(bookReviews)
      .where(and(eq(bookReviews.bookId, safeBookId), eq(bookReviews.id, safeReviewId)));

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/catalog/books/[bookId]/reviews/[reviewId] error:', error);
    return NextResponse.json({ error: 'Database delete failed.' }, { status: 500 });
  }
}
