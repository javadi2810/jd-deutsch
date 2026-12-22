import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { catalogBooks, catalogLessons } from '@/db/schema.ts';
import { isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import { isSupabaseRestConfigured, sbSelect, sbSelectOne, toMillis } from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

export async function GET(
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
    if (isSupabaseRestConfigured()) {
      const book = await sbSelectOne<Record<string, unknown>>('catalog_books', {
        select: '*',
        id: `eq.${safeBookId}`,
      });
      if (!book) return NextResponse.json({ error: 'Not found' }, { status: 404 });

      const lessons = await sbSelect<Record<string, unknown>>('catalog_lessons', {
        select: '*',
        book_id: `eq.${safeBookId}`,
        order: 'order_index.asc',
        limit: '200',
      });

      return NextResponse.json({
        book: {
          id: String(book.id || ''),
          name: String(book.name || ''),
          level: String(book.level || 'Other'),
          category: String(book.category || 'عمومی'),
          description: String(book.description || ''),
          coverImage: book.cover_image ? String(book.cover_image) : undefined,
          coverColor: String(book.cover_color || '#4f46e5'),
          authorUid: String(book.author_uid || ''),
          authorName: String(book.author_name || 'کاربر'),
          accessTier:
            book.access_tier === 'subscription' || book.access_tier === 'paid'
              ? book.access_tier
              : 'free',
          priceToman: Math.max(0, Number(book.price_toman || 0)),
          isOfficial: Boolean(book.is_official),
          isPublished: Boolean(book.is_published),
          reviewStatus:
            book.review_status === 'pending' || book.review_status === 'rejected'
              ? book.review_status
              : 'approved',
          reviewNote: String(book.review_note || ''),
          aiReviewReport: book.ai_review_report || null,
          termsAcceptedAt: book.terms_accepted_at ? toMillis(book.terms_accepted_at) : null,
          commissionPercent: Math.max(0, Math.min(90, Number(book.commission_percent ?? 20))),
          salesCount: Math.max(0, Number(book.sales_count || 0)),
          lessons: lessons.map((l) => ({
            id: String(l.id || ''),
            title: String(l.title || ''),
            words: Array.isArray(l.words) ? l.words : [],
            stories: Array.isArray(l.stories) ? l.stories : [],
            dialogues: Array.isArray(l.dialogues) ? l.dialogues : [],
            chats: Array.isArray(l.chats) ? l.chats : [],
            letters: Array.isArray(l.letters) ? l.letters : [],
            grammar: Array.isArray(l.grammar) ? l.grammar : [],
            verbs: Array.isArray(l.verbs) ? l.verbs : [],
            exercises: Array.isArray(l.exercises) ? l.exercises : [],
          })),
        },
      });
    }

    const [book] = await db
      .select()
      .from(catalogBooks)
      .where(eq(catalogBooks.id, safeBookId))
      .limit(1);
    if (!book) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const lessons = await db
      .select()
      .from(catalogLessons)
      .where(eq(catalogLessons.bookId, safeBookId))
      .orderBy(asc(catalogLessons.orderIndex))
      .limit(200);

    return NextResponse.json({
      book: {
        id: book.id,
        name: book.name,
        level: book.level,
        category: book.category,
        description: book.description,
        coverImage: book.coverImage || undefined,
        coverColor: book.coverColor,
        authorUid: book.authorUid,
        authorName: book.authorName,
        accessTier:
          book.accessTier === 'subscription' || book.accessTier === 'paid'
            ? book.accessTier
            : 'free',
        priceToman: Number(book.priceToman || 0),
        isOfficial: book.isOfficial,
        isPublished: book.isPublished,
        reviewStatus:
          book.reviewStatus === 'pending' || book.reviewStatus === 'rejected'
            ? book.reviewStatus
            : 'approved',
        reviewNote: book.reviewNote || '',
        aiReviewReport: book.aiReviewReport || null,
        termsAcceptedAt: book.termsAcceptedAt ? book.termsAcceptedAt.getTime() : null,
        commissionPercent: Number(book.commissionPercent ?? 20),
        salesCount: Number(book.salesCount || 0),
        lessons: lessons.map((l) => ({
          id: l.id,
          title: l.title,
          words: l.words,
          stories: l.stories,
          dialogues: l.dialogues,
          chats: l.chats,
          letters: l.letters,
          grammar: l.grammar,
          verbs: l.verbs,
          exercises: l.exercises,
        })),
      },
    });
  } catch (error) {
    console.error('GET /api/admin/books/[bookId]/inspect error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}
