import { NextResponse } from 'next/server';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { personalBooks, personalLessons } from '@/db/schema.ts';
import { indexLessonWordsIntoDictionary } from '@/lib/dictionary-server.ts';
import {
  clampInt,
  clampStr,
  sanitizeId,
  upsertUserFromToken,
  verifyBearerRequest,
} from '@/lib/auth-server.ts';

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

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const books = await db
      .select()
      .from(personalBooks)
      .where(eq(personalBooks.uid, decoded.uid))
      .limit(100);

    const out = [];
    for (const b of books) {
      const lessons = await db
        .select()
        .from(personalLessons)
        .where(and(eq(personalLessons.uid, decoded.uid), eq(personalLessons.bookId, b.id)))
        .orderBy(asc(personalLessons.orderIndex))
        .limit(200);

      out.push({
        id: b.id,
        name: b.name,
        level: b.level,
        category: b.category,
        description: b.description || undefined,
        coverColor: b.coverColor || '#4f46e5',
        coverImage: b.coverImage || undefined,
        author: b.author || undefined,
        source: 'created',
        updatedAt: b.updatedAt.getTime(),
        createdAt: b.updatedAt.getTime(),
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
          quiz: l.quiz || undefined,
          genderTest: l.genderTest || undefined,
          conjugationTest: l.conjugationTest || undefined,
          videos: l.videos,
          audioCollections: l.audioCollections,
        })),
      });
    }

    return NextResponse.json({ items: out });
  } catch (error) {
    console.error('GET /api/user/personal-books error:', error);
    return NextResponse.json({ error: 'Database query failed.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !decoded.email_verified) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await upsertUserFromToken(decoded);
    const body = (await req.json()) as { book?: Record<string, unknown> };
    const book = body.book;
    if (!book) {
      return NextResponse.json({ error: 'Missing book' }, { status: 400 });
    }

    const safeBookId = sanitizeId(String(book.id || ''), 'pbook');
    const lessons = Array.isArray(book.lessons)
      ? (book.lessons as Array<Record<string, unknown>>)
      : [];
    const totalWords = lessons.reduce(
      (sum, l) => sum + (Array.isArray(l.words) ? l.words.length : 0),
      0
    );
    const now = new Date();
    const levelRaw = String(book.level || 'Other');

    const bookRow = {
      uid: decoded.uid,
      id: safeBookId,
      name: clampStr(book.name || 'کتاب جدید', 160),
      level: VALID_BOOK_LEVELS.has(levelRaw) ? levelRaw : 'Other',
      category: clampStr(book.category || 'کتاب درسی', 80),
      description: clampStr(book.description || '', 800),
      coverColor: clampStr(book.coverColor || '#4f46e5', 32),
      coverImage: (() => {
        const raw = typeof book.coverImage === 'string' ? book.coverImage.trim() : '';
        if (raw.startsWith('https://') || raw.startsWith('http://') || raw.startsWith('data:image/')) {
          return clampStr(raw, 250000);
        }
        return '';
      })(),
      author: clampStr(book.author || '', 120),
      lessonCount: clampInt(lessons.length, 0, 10000),
      wordCount: clampInt(totalWords, 0, 500000),
      updatedAt: now,
    };

    await db.transaction(async (tx) => {
      await tx
        .insert(personalBooks)
        .values(bookRow)
        .onConflictDoUpdate({
          target: [personalBooks.uid, personalBooks.id],
          set: {
            name: bookRow.name,
            level: bookRow.level,
            category: bookRow.category,
            description: bookRow.description,
            coverColor: bookRow.coverColor,
            coverImage: bookRow.coverImage,
            author: bookRow.author,
            lessonCount: bookRow.lessonCount,
            wordCount: bookRow.wordCount,
            updatedAt: now,
          },
        });

      for (let i = 0; i < lessons.length; i++) {
        const l = lessons[i];
        const safeLessonId = sanitizeId(String(l.id || `l${i + 1}`), `l${i + 1}`);
        const lRow = {
          uid: decoded.uid,
          bookId: safeBookId,
          id: safeLessonId,
          title: clampStr(l.title || `Lektion ${i + 1}`, 160),
          orderIndex: clampInt(i, 0, 5000),
          isSample: Boolean(l.isSample),
          metadata: (l.metadata as Record<string, unknown>) || null,
          words: Array.isArray(l.words) ? l.words.slice(0, 1000) : [],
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
          updatedAt: now,
        };

        await tx
          .insert(personalLessons)
          .values(lRow)
          .onConflictDoUpdate({
            target: [personalLessons.uid, personalLessons.bookId, personalLessons.id],
            set: {
              title: lRow.title,
              orderIndex: lRow.orderIndex,
              isSample: lRow.isSample,
              metadata: lRow.metadata,
              words: lRow.words,
              stories: lRow.stories,
              dialogues: lRow.dialogues,
              chats: lRow.chats,
              letters: lRow.letters,
              grammar: lRow.grammar,
              verbs: lRow.verbs,
              exercises: lRow.exercises,
              quiz: lRow.quiz,
              genderTest: lRow.genderTest,
              conjugationTest: lRow.conjugationTest,
              videos: lRow.videos,
              audioCollections: lRow.audioCollections,
              updatedAt: now,
            },
          });
      }
    });

    // Grow shared dictionary anonymously with any newly created book words (generic definitions only)
    const allPersonalWords = lessons.flatMap((l) => (Array.isArray(l.words) ? l.words : []));
    if (allPersonalWords.length > 0) {
      void indexLessonWordsIntoDictionary(allPersonalWords, {
        createdBy: 'community',
        fallbackLevel: String(book.level || ''),
        source: 'user',
      });
    }

    return NextResponse.json({ ok: true, id: safeBookId });
  } catch (error) {
    console.error('POST /api/user/personal-books error:', error);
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
  const safeBookId = sanitizeId(id, 'pbook');

  try {
    await db.transaction(async (tx) => {
      await tx
        .delete(personalLessons)
        .where(
          and(eq(personalLessons.uid, decoded.uid), eq(personalLessons.bookId, safeBookId))
        );
      await tx
        .delete(personalBooks)
        .where(and(eq(personalBooks.uid, decoded.uid), eq(personalBooks.id, safeBookId)));
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/user/personal-books error:', error);
    return NextResponse.json({ error: 'Database delete failed.' }, { status: 500 });
  }
}
