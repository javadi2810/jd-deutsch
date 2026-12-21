import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { catalogBooks, catalogLessons } from '@/db/schema.ts';
import { clampInt, isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import {
  isSupabaseRestConfigured,
  sbDelete,
  sbSelect,
  sbSelectOne,
  sbUpdate,
} from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

export async function GET(
  req: Request,
  context: { params: Promise<{ bookId: string }> }
) {
  const { bookId } = await context.params;
  const safeBookId = sanitizeId(bookId, 'book');

  try {
    if (isSupabaseRestConfigured()) {
      const book = await sbSelectOne<Record<string, unknown>>('catalog_books', {
        select: '*',
        id: `eq.${safeBookId}`,
      });
      if (!book) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
      }
      if (!book.is_published) {
        const decoded = await verifyBearerRequest(req);
        const isAllowed =
          decoded &&
          (String(book.author_uid) === decoded.uid || (await isTokenAdmin(decoded)));
        if (!isAllowed) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      }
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
          author: book.author_name ? String(book.author_name) : undefined,
          source: 'downloaded',
          cloudBookId: String(book.id || ''),
          accessTier:
            book.access_tier === 'subscription' || book.access_tier === 'paid'
              ? book.access_tier
              : 'free',
          priceToman: Math.max(0, Number(book.price_toman || 0)),
          isOfficial: Boolean(book.is_official),
          description: book.description ? String(book.description) : undefined,
          coverImage: book.cover_image ? String(book.cover_image) : undefined,
          coverColor: String(book.cover_color || '#4f46e5'),
          lessons: lessons.map((l) => ({
            id: String(l.id || ''),
            title: String(l.title || ''),
            isSample: Boolean(l.is_sample),
            metadata: l.metadata || undefined,
            words: Array.isArray(l.words) ? l.words : [],
            stories: Array.isArray(l.stories) ? l.stories : [],
            dialogues: Array.isArray(l.dialogues) ? l.dialogues : [],
            chats: Array.isArray(l.chats) ? l.chats : [],
            letters: Array.isArray(l.letters) ? l.letters : [],
            grammar: Array.isArray(l.grammar) ? l.grammar : [],
            verbs: Array.isArray(l.verbs) ? l.verbs : [],
            exercises: Array.isArray(l.exercises) ? l.exercises : [],
            quiz: l.quiz || null,
            genderTest: l.gender_test || null,
            conjugationTest: l.conjugation_test || null,
            videos: Array.isArray(l.videos) ? l.videos : [],
            audioCollections: Array.isArray(l.audio_collections) ? l.audio_collections : [],
          })),
        },
      });
    }

    const [book] = await db
      .select()
      .from(catalogBooks)
      .where(eq(catalogBooks.id, safeBookId))
      .limit(1);

    if (!book) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    if (!book.isPublished) {
      const decoded = await verifyBearerRequest(req);
      const isAllowed =
        decoded && (book.authorUid === decoded.uid || (await isTokenAdmin(decoded)));
      if (!isAllowed) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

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
        author: book.authorName || undefined,
        source: 'downloaded',
        cloudBookId: book.id,
        accessTier:
          book.accessTier === 'subscription' || book.accessTier === 'paid'
            ? book.accessTier
            : 'free',
        priceToman: Math.max(0, Number(book.priceToman || 0)),
        isOfficial: Boolean(book.isOfficial),
        description: book.description || undefined,
        coverImage: book.coverImage || undefined,
        coverColor: book.coverColor || '#4f46e5',
        lessons: lessons.map((l) => ({
          id: l.id,
          title: l.title,
          isSample: l.isSample,
          metadata: l.metadata || undefined,
          words: l.words,
          stories: l.stories,
          dialogues: l.dialogues,
          chats: l.chats,
          letters: l.letters,
          grammar: l.grammar,
          verbs: l.verbs,
          exercises: l.exercises,
          quiz: l.quiz || null,
          genderTest: l.genderTest || null,
          conjugationTest: l.conjugationTest || null,
          videos: l.videos,
          audioCollections: l.audioCollections,
        })),
      },
    });
  } catch (error) {
    console.error('GET /api/catalog/books/[bookId] error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}

export async function PATCH(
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
    const body = (await req.json()) as {
      isPublished?: boolean;
      accessTier?: string;
      priceToman?: number;
      isOfficial?: boolean;
    };

    if (isSupabaseRestConfigured()) {
      const existing = await sbSelectOne<{ author_uid: string }>('catalog_books', {
        select: 'author_uid',
        id: `eq.${safeBookId}`,
      });
      if (!existing) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
      }
      const isAdmin = await isTokenAdmin(decoded);
      if (!isAdmin && existing.author_uid !== decoded.uid) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (typeof body.isPublished === 'boolean') patch.is_published = body.isPublished;
      if (body.accessTier) {
        const nextTier =
          body.accessTier === 'paid'
            ? 'paid'
            : body.accessTier === 'subscription' && isAdmin
              ? 'subscription'
              : 'free';
        patch.access_tier = nextTier;
        patch.price_toman =
          nextTier === 'paid' ? clampInt(body.priceToman ?? 0, 0, 500000000) : 0;
      }
      if (typeof body.isOfficial === 'boolean' && isAdmin) patch.is_official = body.isOfficial;
      await sbUpdate('catalog_books', { id: `eq.${safeBookId}` }, patch);
      return NextResponse.json({ ok: true });
    }

    const [existing] = await db
      .select()
      .from(catalogBooks)
      .where(eq(catalogBooks.id, safeBookId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const isAdmin = await isTokenAdmin(decoded);
    if (!isAdmin && existing.authorUid !== decoded.uid) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const patch: Partial<typeof catalogBooks.$inferInsert> = { updatedAt: new Date() };
    if (typeof body.isPublished === 'boolean') {
      patch.isPublished = body.isPublished;
    }
    if (body.accessTier) {
      const nextTier =
        body.accessTier === 'paid'
          ? 'paid'
          : body.accessTier === 'subscription' && isAdmin
            ? 'subscription'
            : 'free';
      patch.accessTier = nextTier;
      patch.priceToman =
        nextTier === 'paid' ? clampInt(body.priceToman ?? 0, 0, 500000000) : 0;
    }
    if (typeof body.isOfficial === 'boolean' && isAdmin) {
      patch.isOfficial = body.isOfficial;
    }

    await db.update(catalogBooks).set(patch).where(eq(catalogBooks.id, safeBookId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('PATCH /api/catalog/books/[bookId] error:', error);
    return NextResponse.json({ error: 'Database update failed.' }, { status: 500 });
  }
}

export async function DELETE(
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
    if (isSupabaseRestConfigured()) {
      const existing = await sbSelectOne<{ author_uid: string }>('catalog_books', {
        select: 'author_uid',
        id: `eq.${safeBookId}`,
      });
      if (!existing) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
      }
      const isAdmin = await isTokenAdmin(decoded);
      if (!isAdmin && existing.author_uid !== decoded.uid) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      await sbDelete('catalog_books', { id: `eq.${safeBookId}` });
      return NextResponse.json({ ok: true });
    }

    const [existing] = await db
      .select({ authorUid: catalogBooks.authorUid })
      .from(catalogBooks)
      .where(eq(catalogBooks.id, safeBookId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const isAdmin = await isTokenAdmin(decoded);
    if (!isAdmin && existing.authorUid !== decoded.uid) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await db.delete(catalogBooks).where(eq(catalogBooks.id, safeBookId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/catalog/books/[bookId] error:', error);
    return NextResponse.json({ error: 'Database delete failed.' }, { status: 500 });
  }
}
