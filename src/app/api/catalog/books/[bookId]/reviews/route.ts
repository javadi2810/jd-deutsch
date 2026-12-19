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

export const runtime = 'nodejs';

export async function GET(
  _req: Request,
  context: { params: Promise<{ bookId: string }> }
) {
  const { bookId } = await context.params;
  const safeBookId = sanitizeId(bookId, 'book');

  try {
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
    const [book] = await db
      .select({ id: catalogBooks.id })
      .from(catalogBooks)
      .where(eq(catalogBooks.id, safeBookId))
      .limit(1);

    if (!book) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 });
    }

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
