import { NextResponse } from 'next/server';
import { and, asc, eq, type SQL } from 'drizzle-orm';
import { db, isDatabaseConfigured } from '@/db/index.ts';
import { catalogBooks, catalogLessons } from '@/db/schema.ts';
import { indexLessonWordsIntoDictionary } from '@/lib/dictionary-server.ts';
import {
  clampInt,
  clampStr,
  isTokenAdmin,
  sanitizeId,
  verifyBearerRequest,
} from '@/lib/auth-server.ts';
import {
  isSupabaseRestConfigured,
  sbInsert,
  sbSelect,
  sbSelectOne,
} from '@/lib/supabase-rest.ts';
import { getPlatformSettingsServer, isUserBlockedServer } from '@/lib/platform-server.ts';

export const runtime = 'nodejs';

const VALID_BOOK_LEVELS = new Set([
  'A1.1',
  'A1.2',
  'A2.1',
  'A2.2',
  'B1.1',
  'B1.2',
  'B2',
  'C1',
  'C2',
  'Other',
]);

function normalizeLevel(raw: unknown): string {
  const s = String(raw || '').trim();
  return VALID_BOOK_LEVELS.has(s) ? s : 'Other';
}

export async function GET(req: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      items: [],
      lastDoc: null,
      hasMore: false,
    });
  }
  try {
    const url = new URL(req.url);
    const pageSize = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const offset = Math.max(0, Number(url.searchParams.get('cursor')) || 0);
    const level = url.searchParams.get('level');
    const wantUnpublished = url.searchParams.get('includeUnpublished') === '1';

    let allowUnpublished = false;
    if (wantUnpublished) {
      const decoded = await verifyBearerRequest(req);
      if (decoded && (await isTokenAdmin(decoded))) {
        allowUnpublished = true;
      }
    }

    if (isSupabaseRestConfigured()) {
      const query: Record<string, string | undefined> = {
        select: '*',
        order: 'name.asc,id.asc',
        limit: String(pageSize + 1),
        offset: String(offset),
      };
      if (!allowUnpublished) query.is_published = 'eq.true';
      if (level && level !== 'all') query.level = `eq.${normalizeLevel(level)}`;

      const rows = await sbSelect<Record<string, unknown>>('catalog_books', query);
      const hasMore = rows.length > pageSize;
      const sliced = hasMore ? rows.slice(0, pageSize) : rows;

      return NextResponse.json({
        items: sliced.map((b) => ({
          id: String(b.id || ''),
          name: String(b.name || ''),
          level: String(b.level || 'Other'),
          category: String(b.category || 'عمومی'),
          description: b.description ? String(b.description) : undefined,
          coverImage: b.cover_image ? String(b.cover_image) : undefined,
          coverColor: String(b.cover_color || '#4f46e5'),
          lessonCount: Number(b.lesson_count || 0),
          wordCount: Number(b.word_count || 0),
          isPublished: Boolean(b.is_published),
          authorUid: String(b.author_uid || ''),
          authorName: b.author_name ? String(b.author_name) : undefined,
          accessTier:
            b.access_tier === 'subscription' || b.access_tier === 'paid' ? b.access_tier : 'free',
          priceToman: Math.max(0, Number(b.price_toman || 0)),
          isOfficial: Boolean(b.is_official),
          reviewStatus:
            b.review_status === 'pending' || b.review_status === 'rejected'
              ? b.review_status
              : 'approved',
          reviewNote: b.review_note ? String(b.review_note) : undefined,
          aiReviewReport: allowUnpublished ? b.ai_review_report || null : undefined,
          commissionPercent: Math.max(0, Math.min(90, Number(b.commission_percent ?? 20))),
          salesCount: Math.max(0, Number(b.sales_count || 0)),
        })),
        lastDoc: hasMore ? String(offset + pageSize) : null,
        hasMore,
      });
    }

    const conditions: SQL[] = [];
    if (!allowUnpublished) {
      conditions.push(eq(catalogBooks.isPublished, true));
    }
    if (level && level !== 'all') {
      conditions.push(eq(catalogBooks.level, normalizeLevel(level)));
    }

    const rows = await db
      .select()
      .from(catalogBooks)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(catalogBooks.name), asc(catalogBooks.id))
      .limit(pageSize + 1)
      .offset(offset);

    const hasMore = rows.length > pageSize;
    const sliced = hasMore ? rows.slice(0, pageSize) : rows;
    const items = sliced.map((b) => ({
      id: b.id,
      name: b.name,
      level: b.level,
      category: b.category,
      description: b.description || undefined,
      coverImage: b.coverImage || undefined,
      coverColor: b.coverColor || '#4f46e5',
      lessonCount: b.lessonCount,
      wordCount: b.wordCount,
      isPublished: b.isPublished,
      authorUid: b.authorUid,
      authorName: b.authorName || undefined,
      accessTier:
        b.accessTier === 'subscription' || b.accessTier === 'paid' ? b.accessTier : 'free',
      priceToman: Math.max(0, Number(b.priceToman || 0)),
      isOfficial: Boolean(b.isOfficial),
      reviewStatus:
        b.reviewStatus === 'pending' || b.reviewStatus === 'rejected'
          ? b.reviewStatus
          : 'approved',
      reviewNote: b.reviewNote || undefined,
      aiReviewReport: allowUnpublished ? b.aiReviewReport || null : undefined,
      commissionPercent: Math.max(0, Math.min(90, Number(b.commissionPercent ?? 20))),
      salesCount: Math.max(0, Number(b.salesCount || 0)),
    }));

    return NextResponse.json({
      items,
      lastDoc: hasMore ? String(offset + pageSize) : null,
      hasMore,
    });
  } catch (error) {
    console.error('GET /api/catalog/books error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !decoded.email_verified) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      book?: {
        id?: string;
        cloudBookId?: string;
        name?: string;
        level?: string;
        category?: string;
        description?: string;
        coverImage?: string;
        coverColor?: string;
        author?: string;
        source?: string;
        lessons?: Array<Record<string, unknown>>;
      };
      opts?: {
        category?: string;
        isPublished?: boolean;
        authorName?: string;
        accessTier?: string;
        priceToman?: number;
        isOfficial?: boolean;
        description?: string;
        termsAccepted?: boolean;
      };
    };

    const book = body.book;
    const opts = body.opts || {};
    if (!book) {
      return NextResponse.json({ error: 'Missing book payload.' }, { status: 400 });
    }

    const isAdmin = await isTokenAdmin(decoded);
    if (!isAdmin) {
      const blk = await isUserBlockedServer(decoded.uid);
      if (blk.blocked) {
        return NextResponse.json(
          {
            error: blk.reason
              ? `حساب کاربری شما مسدود شده است: ${blk.reason}`
              : 'حساب کاربری شما توسط مدیر مسدود شده است.',
          },
          { status: 403 }
        );
      }
      if (!opts.termsAccepted) {
        return NextResponse.json(
          { error: 'برای ارسال کتاب جهت بررسی، ابتدا باید شرایط و ضوابط انتشار را مطالعه و تأیید کنید.' },
          { status: 400 }
        );
      }
    }
    if (!isAdmin && book.source === 'downloaded') {
      return NextResponse.json(
        { error: 'کتاب‌های دانلودشده از کتابخانه عمومی امکان انتشار مجدد ندارند.' },
        { status: 403 }
      );
    }

    const safeBookId = sanitizeId(book.cloudBookId || book.id || '', 'book');

    const existing = isSupabaseRestConfigured()
      ? await sbSelectOne<{
          author_uid: string;
          is_official: boolean;
          created_at: string;
        }>('catalog_books', {
          select: 'author_uid,is_official,created_at',
          id: `eq.${safeBookId}`,
        }).then((r) =>
          r
            ? {
                authorUid: r.author_uid,
                isOfficial: Boolean(r.is_official),
                createdAt: new Date(r.created_at),
              }
            : undefined
        )
      : (
          await db
            .select()
            .from(catalogBooks)
            .where(eq(catalogBooks.id, safeBookId))
            .limit(1)
        )[0];

    if (existing && !isAdmin && existing.authorUid !== decoded.uid) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const rawTier = String(opts.accessTier || 'free');
    const accessTier =
      rawTier === 'paid'
        ? 'paid'
        : rawTier === 'subscription' && isAdmin
          ? 'subscription'
          : 'free';
    const priceToman = accessTier === 'paid' ? clampInt(opts.priceToman ?? 0, 0, 500000000) : 0;
    const isOfficial = isAdmin
      ? Boolean(opts.isOfficial)
      : Boolean(existing?.isOfficial ?? false);

    const lessons = Array.isArray(book.lessons) ? book.lessons : [];
    const totalWords = lessons.reduce((sum, l) => {
      const w = Array.isArray(l.words) ? l.words.length : 0;
      return sum + w;
    }, 0);

    const now = new Date();
    const settings = await getPlatformSettingsServer();
    const commissionPercent = Math.max(0, Math.min(90, Math.round(settings.commissionPercent)));
    const reviewStatus = isAdmin ? 'approved' : 'pending';
    const isPublished = isAdmin ? (opts.isPublished ?? true) : false;

    const record = {
      id: safeBookId,
      name: clampStr((book.name || 'کتاب آلمانی').trim(), 160),
      level: normalizeLevel(book.level),
      category: clampStr((opts.category || book.category || 'کتاب درسی').trim() || 'عمومی', 80),
      description: clampStr(opts.description ?? book.description ?? '', 800),
      coverImage: (() => {
        const raw = typeof book.coverImage === 'string' ? book.coverImage.trim() : '';
        if (raw.startsWith('https://') || raw.startsWith('http://') || raw.startsWith('data:image/')) {
          return clampStr(raw, 250000);
        }
        return '';
      })(),
      coverColor: clampStr(book.coverColor || '#4f46e5', 32),
      lessonCount: clampInt(lessons.length, 0, 10000),
      wordCount: clampInt(totalWords, 0, 500000),
      isPublished,
      authorUid: existing ? existing.authorUid : decoded.uid,
      authorName: clampStr((opts.authorName || book.author || 'کاربر JD Deutsch').trim(), 120),
      accessTier,
      priceToman,
      isOfficial,
      reviewStatus,
      reviewNote: isAdmin ? '' : 'در انتظار بررسی مدیر سایت',
      termsAcceptedAt: opts.termsAccepted || isAdmin ? now : null,
      commissionPercent,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };

    if (isSupabaseRestConfigured()) {
      const nowIso = now.toISOString();
      await sbInsert(
        'catalog_books',
        {
          id: record.id,
          name: record.name,
          level: record.level,
          category: record.category,
          description: record.description,
          cover_image: record.coverImage,
          cover_color: record.coverColor,
          lesson_count: record.lessonCount,
          word_count: record.wordCount,
          is_published: record.isPublished,
          author_uid: record.authorUid,
          author_name: record.authorName,
          access_tier: record.accessTier,
          price_toman: record.priceToman,
          is_official: record.isOfficial,
          review_status: record.reviewStatus,
          review_note: record.reviewNote,
          terms_accepted_at: record.termsAcceptedAt ? record.termsAcceptedAt.toISOString() : null,
          commission_percent: record.commissionPercent,
          created_at: record.createdAt.toISOString(),
          updated_at: nowIso,
        },
        { upsert: true, onConflict: 'id' }
      );

      if (lessons.length > 0) {
        const lessonRows = lessons.map((l, i) => {
          const safeLessonId = sanitizeId(String(l.id || `lesson_${i + 1}`), `lesson_${i + 1}`);
          const words = Array.isArray(l.words) ? l.words.slice(0, 1000) : [];
          return {
            book_id: safeBookId,
            id: safeLessonId,
            title: clampStr(l.title || `Lesson ${i + 1}`, 160),
            order_index: clampInt(i, 0, 5000),
            is_sample: Boolean(l.isSample),
            metadata: (l.metadata as Record<string, unknown>) || null,
            word_count: clampInt(words.length, 0, 10000),
            words,
            stories: Array.isArray(l.stories) ? l.stories.slice(0, 100) : [],
            dialogues: Array.isArray(l.dialogues) ? l.dialogues.slice(0, 100) : [],
            chats: Array.isArray(l.chats) ? l.chats.slice(0, 100) : [],
            letters: Array.isArray(l.letters) ? l.letters.slice(0, 100) : [],
            grammar: Array.isArray(l.grammar) ? l.grammar.slice(0, 100) : [],
            verbs: Array.isArray(l.verbs) ? l.verbs.slice(0, 300) : [],
            exercises: Array.isArray(l.exercises) ? l.exercises.slice(0, 300) : [],
            quiz: (l.quiz as Record<string, unknown>) || null,
            gender_test: (l.genderTest as Record<string, unknown>) || null,
            conjugation_test: (l.conjugationTest as Record<string, unknown>) || null,
            videos: Array.isArray(l.videos) ? l.videos.slice(0, 50) : [],
            audio_collections: Array.isArray(l.audioCollections)
              ? l.audioCollections.slice(0, 50)
              : [],
            author_uid: record.authorUid,
            created_at: nowIso,
            updated_at: nowIso,
          };
        });
        await sbInsert('catalog_lessons', lessonRows, {
          upsert: true,
          onConflict: 'book_id,id',
        });
      }
    } else {
      await db.transaction(async (tx) => {
        await tx
          .insert(catalogBooks)
          .values(record)
          .onConflictDoUpdate({
            target: catalogBooks.id,
            set: {
              name: record.name,
              level: record.level,
              category: record.category,
              description: record.description,
              coverImage: record.coverImage,
              coverColor: record.coverColor,
              lessonCount: record.lessonCount,
              wordCount: record.wordCount,
              isPublished: record.isPublished,
              authorName: record.authorName,
              accessTier: record.accessTier,
              priceToman: record.priceToman,
              isOfficial: record.isOfficial,
              reviewStatus: record.reviewStatus,
              reviewNote: record.reviewNote,
              termsAcceptedAt: record.termsAcceptedAt,
              commissionPercent: record.commissionPercent,
              updatedAt: now,
            },
          });

        for (let i = 0; i < lessons.length; i++) {
          const l = lessons[i];
          const safeLessonId = sanitizeId(String(l.id || `lesson_${i + 1}`), `lesson_${i + 1}`);
          const words = Array.isArray(l.words) ? l.words.slice(0, 1000) : [];
          const lessonRow = {
            bookId: safeBookId,
            id: safeLessonId,
            title: clampStr(l.title || `Lesson ${i + 1}`, 160),
            orderIndex: clampInt(i, 0, 5000),
            isSample: Boolean(l.isSample),
            metadata: (l.metadata as Record<string, unknown>) || null,
            wordCount: clampInt(words.length, 0, 10000),
            words,
            stories: Array.isArray(l.stories) ? l.stories.slice(0, 100) : [],
            dialogues: Array.isArray(l.dialogues) ? l.dialogues.slice(0, 100) : [],
            chats: Array.isArray(l.chats) ? l.chats.slice(0, 100) : [],
            letters: Array.isArray(l.letters) ? l.letters.slice(0, 100) : [],
            grammar: Array.isArray(l.grammar) ? l.grammar.slice(0, 100) : [],
            verbs: Array.isArray(l.verbs) ? l.verbs.slice(0, 300) : [],
            exercises: Array.isArray(l.exercises) ? l.exercises.slice(0, 300) : [],
            quiz: (l.quiz as Record<string, unknown>) || null,
            genderTest: (l.genderTest as Record<string, unknown>) || null,
            conjugationTest: (l.conjugationTest as Record<string, unknown>) || null,
            videos: Array.isArray(l.videos) ? l.videos.slice(0, 50) : [],
            audioCollections: Array.isArray(l.audioCollections)
              ? l.audioCollections.slice(0, 50)
              : [],
            authorUid: existing ? existing.authorUid : decoded.uid,
            createdAt: now,
            updatedAt: now,
          };

          await tx
            .insert(catalogLessons)
            .values(lessonRow)
            .onConflictDoUpdate({
              target: [catalogLessons.bookId, catalogLessons.id],
              set: {
                title: lessonRow.title,
                orderIndex: lessonRow.orderIndex,
                isSample: lessonRow.isSample,
                metadata: lessonRow.metadata,
                wordCount: lessonRow.wordCount,
                words: lessonRow.words,
                stories: lessonRow.stories,
                dialogues: lessonRow.dialogues,
                chats: lessonRow.chats,
                letters: lessonRow.letters,
                grammar: lessonRow.grammar,
                verbs: lessonRow.verbs,
                exercises: lessonRow.exercises,
                quiz: lessonRow.quiz,
                genderTest: lessonRow.genderTest,
                conjugationTest: lessonRow.conjugationTest,
                videos: lessonRow.videos,
                audioCollections: lessonRow.audioCollections,
                updatedAt: now,
              },
            });
        }
      });
    }

    const allPublishedWords = lessons.flatMap((l) => (Array.isArray(l.words) ? l.words : []));
    if (allPublishedWords.length > 0) {
      void indexLessonWordsIntoDictionary(allPublishedWords, {
        createdBy: decoded.uid,
        fallbackLevel: record.level,
        source: 'catalog',
      });
    }

    return NextResponse.json({
      id: record.id,
      name: record.name,
      level: record.level,
      category: record.category,
      description: record.description || undefined,
      coverImage: record.coverImage || undefined,
      coverColor: record.coverColor,
      lessonCount: record.lessonCount,
      wordCount: record.wordCount,
      isPublished: record.isPublished,
      authorUid: record.authorUid,
      authorName: record.authorName,
      accessTier: record.accessTier,
      priceToman: record.priceToman,
      isOfficial: record.isOfficial,
      reviewStatus: record.reviewStatus,
      commissionPercent: record.commissionPercent,
      pendingModeration: !isAdmin,
    });
  } catch (error) {
    console.error('POST /api/catalog/books error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}
