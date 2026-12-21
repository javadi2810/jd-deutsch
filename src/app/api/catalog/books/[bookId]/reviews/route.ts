import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { bookReviews, catalogBooks } from '@/db/schema.ts';
import {
  clampInt,
  clampStr,
  sanitizeId,
  upsertUserFromToken,
  verifyBearerRequest,
} from '@/lib/auth-server.ts';
import {
  isSupabaseRestConfigured,
  sbInsert,
  sbSelect,
  sbSelectOne,
  toMillis,
} from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

export async function GET(
  _req: Request,
  context: { params: Promise<{ bookId: string }> }
) {
  const { bookId } = await context.params;
  const safeBookId = sanitizeId(bookId, 'book');

  try {
    if (isSupabaseRestConfigured()) {
      const rows = await sbSelect<Record<string, unknown>>('book_reviews', {
        select: '*',
        book_id: `eq.${safeBookId}`,
        order: 'created_at.desc',
        limit: '100',
      });
      return NextResponse.json({
        items: rows.map((r) => ({
          id: String(r.id || ''),
          bookId: String(r.book_id || ''),
          authorUid: String(r.author_uid || ''),
          authorName: String(r.author_name || 'کاربر JD Deutsch'),
          rating: Number(r.rating || 5),
          comment: String(r.comment || ''),
          createdAt: toMillis(r.created_at),
        })),
      });
    }

    const rows = await db
      .select()
      .from(bookReviews)
      .where(eq(bookReviews.bookId, safeBookId))
      .orderBy(desc(bookReviews.createdAt))
      .limit(100);

    return NextResponse.json({
      items: rows.map((r) => ({
        id: r.id,
        bookId: r.bookId,
        authorUid: r.authorUid,
        authorName: r.authorName,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt.getTime(),
      })),
    });
  } catch (error) {
    console.error('GET /api/catalog/books/[bookId]/reviews error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ bookId: string }> }
) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !decoded.email_verified) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { bookId } = await context.params;
  const safeBookId = sanitizeId(bookId, 'book');

  try {
    await upsertUserFromToken(decoded);
    const body = (await req.json()) as {
      authorName?: string;
      rating?: number;
      comment?: string;
    };

    const reviewId = sanitizeId(
      `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
    );
    const cleanComment = clampStr((body.comment || '').trim(), 1000);
    const cleanName = clampStr(
      (body.authorName || decoded.name || 'کاربر JD Deutsch').trim(),
      120
    );
    const cleanRating = clampInt(body.rating ?? 5, 1, 5);
    const now = new Date();

    if (isSupabaseRestConfigured()) {
      const book = await sbSelectOne<{ id: string }>('catalog_books', {
        select: 'id',
        id: `eq.${safeBookId}`,
      });
      if (!book) {
        return NextResponse.json({ error: 'Book not found' }, { status: 404 });
      }
      await sbInsert('book_reviews', {
        id: reviewId,
        book_id: safeBookId,
        author_uid: decoded.uid,
        author_name: cleanName,
        rating: cleanRating,
        comment: cleanComment,
        created_at: now.toISOString(),
      });
      return NextResponse.json({
        id: reviewId,
        bookId: safeBookId,
        authorUid: decoded.uid,
        authorName: cleanName,
        rating: cleanRating,
        comment: cleanComment,
        createdAt: now.getTime(),
      });
    }

    const [book] = await db
      .select({ id: catalogBooks.id })
      .from(catalogBooks)
      .where(eq(catalogBooks.id, safeBookId))
      .limit(1);

    if (!book) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 });
    }

    await db.insert(bookReviews).values({
      id: reviewId,
      bookId: safeBookId,
      authorUid: decoded.uid,
      authorName: cleanName,
      rating: cleanRating,
      comment: cleanComment,
      createdAt: now,
    });

    return NextResponse.json({
      id: reviewId,
      bookId: safeBookId,
      authorUid: decoded.uid,
      authorName: cleanName,
      rating: cleanRating,
      comment: cleanComment,
      createdAt: now.getTime(),
    });
  } catch (error) {
    console.error('POST /api/catalog/books/[bookId]/reviews error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}
