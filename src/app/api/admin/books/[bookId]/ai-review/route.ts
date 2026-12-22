import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { catalogBooks, catalogLessons } from '@/db/schema.ts';
import { isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import { getGeminiClient } from '@/lib/gemini.ts';
import { isSupabaseRestConfigured, sbSelect, sbSelectOne, sbUpdate } from '@/lib/supabase-rest.ts';
import type { BookAiReviewReport } from '@/types';

export const runtime = 'nodejs';

function buildBookSampleForReview(
  book: { name: string; description: string; level: string; category: string; authorName: string; accessTier: string; priceToman: number },
  lessons: Array<Record<string, unknown>>
): string {
  const parts: string[] = [
    `عنوان کتاب: ${book.name}`,
    `سطح: ${book.level} | دسته‌بندی: ${book.category} | نویسنده: ${book.authorName}`,
    `نوع دسترسی: ${book.accessTier} | قیمت: ${book.priceToman} تومان`,
    `توضیحات کتاب: ${book.description || '(بدون توضیح)'}`,
    `تعداد درس‌ها: ${lessons.length}`,
  ];

  const maxLessons = Math.min(lessons.length, 10);
  for (let i = 0; i < maxLessons; i++) {
    const l = lessons[i];
    const words = Array.isArray(l.words) ? (l.words as Array<Record<string, unknown>>) : [];
    const stories = Array.isArray(l.stories) ? (l.stories as Array<Record<string, unknown>>) : [];
    const dialogues = Array.isArray(l.dialogues) ? (l.dialogues as Array<Record<string, unknown>>) : [];
    const chats = Array.isArray(l.chats) ? (l.chats as Array<Record<string, unknown>>) : [];
    const letters = Array.isArray(l.letters) ? (l.letters as Array<Record<string, unknown>>) : [];
    const grammar = Array.isArray(l.grammar) ? (l.grammar as Array<Record<string, unknown>>) : [];
    const verbs = Array.isArray(l.verbs) ? (l.verbs as Array<Record<string, unknown>>) : [];
    const exercises = Array.isArray(l.exercises) ? (l.exercises as Array<Record<string, unknown>>) : [];

    parts.push(`\n--- درس ${i + 1}: ${String(l.title || '')} ---`);
    parts.push(
      `آمار: ${words.length} لغت، ${stories.length} داستان، ${dialogues.length} مکالمه، ${chats.length} چت، ${letters.length} نامه، ${grammar.length} گرامر، ${verbs.length} فعل، ${exercises.length} تمرین`
    );

    if (words.length > 0) {
      const sampleWords = words
        .slice(0, 25)
        .map((w) => `${String(w.art || '')} ${String(w.de || '')}: ${String(w.fa || '')}`)
        .join(' | ');
      parts.push(`نمونه لغات: ${sampleWords.slice(0, 1200)}`);
    }

    if (stories.length > 0) {
      const st = stories[0];
      const sents = Array.isArray(st.sentences)
        ? (st.sentences as Array<Record<string, unknown>>)
            .slice(0, 6)
            .map((s) => `${String(s.de || '')} (${String(s.fa || '')})`)
            .join(' ')
        : '';
      parts.push(`نمونه داستان (${String(st.title || '')}): ${sents.slice(0, 700)}`);
    }

    if (dialogues.length > 0) {
      const dl = dialogues[0];
      const lines = Array.isArray(dl.lines)
        ? (dl.lines as Array<Record<string, unknown>>)
            .slice(0, 6)
            .map((s) => `${String(s.de || '')} (${String(s.fa || '')})`)
            .join(' ')
        : '';
      parts.push(`نمونه مکالمه (${String(dl.title || '')}): ${lines.slice(0, 600)}`);
    }

    if (chats.length > 0) {
      const ch = chats[0];
      const msgs = Array.isArray(ch.messages)
        ? (ch.messages as Array<Record<string, unknown>>)
            .slice(0, 6)
            .map((m) => `${String(m.de || '')} (${String(m.fa || '')})`)
            .join(' ')
        : '';
      parts.push(`نمونه چت (${String(ch.title || '')}): ${msgs.slice(0, 500)}`);
    }

    if (letters.length > 0) {
      const lt = letters[0];
      const sents = Array.isArray(lt.sentences)
        ? (lt.sentences as Array<Record<string, unknown>>)
            .slice(0, 5)
            .map((s) => `${String(s.de || '')} (${String(s.fa || '')})`)
            .join(' ')
        : '';
      parts.push(`نمونه نامه (${String(lt.title || '')}): ${sents.slice(0, 500)}`);
    }

    if (grammar.length > 0) {
      const gr = grammar[0];
      parts.push(
        `نمونه گرامر (${String(gr.title || '')}): ${String(gr.explanation || '').slice(0, 350)}`
      );
    }

    if (verbs.length > 0) {
      const sampleVerbs = verbs
        .slice(0, 12)
        .map((v) => `${String(v.inf || '')}: ${String(v.fa || '')}`)
        .join(' | ');
      parts.push(`نمونه افعال: ${sampleVerbs.slice(0, 400)}`);
    }
  }

  return parts.join('\n').slice(0, 18000);
}

const REVIEW_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['safe', 'warning', 'reject'] },
    score: { type: 'number', description: 'Safety & quality score from 0 to 100' },
    summaryFa: { type: 'string', description: 'Concise Persian moderation summary' },
    flags: {
      type: 'array',
      items: { type: 'string' },
      description: 'Specific issues or risk indicators in Persian (empty if clean)',
    },
    recommendations: {
      type: 'array',
      items: { type: 'string' },
      description: 'Actionable suggestions for the admin in Persian',
    },
  },
  required: ['verdict', 'score', 'summaryFa', 'flags', 'recommendations'],
};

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
    let bookMeta: {
      name: string;
      description: string;
      level: string;
      category: string;
      authorName: string;
      accessTier: string;
      priceToman: number;
    } | null = null;
    let lessons: Array<Record<string, unknown>> = [];

    if (isSupabaseRestConfigured()) {
      const book = await sbSelectOne<Record<string, unknown>>('catalog_books', {
        select: '*',
        id: `eq.${safeBookId}`,
      });
      if (!book) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      bookMeta = {
        name: String(book.name || ''),
        description: String(book.description || ''),
        level: String(book.level || 'Other'),
        category: String(book.category || 'عمومی'),
        authorName: String(book.author_name || 'کاربر'),
        accessTier: String(book.access_tier || 'free'),
        priceToman: Math.max(0, Number(book.price_toman || 0)),
      };
      lessons = await sbSelect<Record<string, unknown>>('catalog_lessons', {
        select: 'title,words,stories,dialogues,chats,letters,grammar,verbs,exercises',
        book_id: `eq.${safeBookId}`,
        order: 'order_index.asc',
        limit: '12',
      });
    } else {
      const [book] = await db
        .select()
        .from(catalogBooks)
        .where(eq(catalogBooks.id, safeBookId))
        .limit(1);
      if (!book) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      bookMeta = {
        name: book.name,
        description: book.description,
        level: book.level,
        category: book.category,
        authorName: book.authorName,
        accessTier: book.accessTier,
        priceToman: Number(book.priceToman || 0),
      };
      const rows = await db
        .select()
        .from(catalogLessons)
        .where(eq(catalogLessons.bookId, safeBookId))
        .orderBy(asc(catalogLessons.orderIndex))
        .limit(12);
      lessons = rows as unknown as Array<Record<string, unknown>>;
    }

    const sampleText = buildBookSampleForReview(bookMeta, lessons);
    const ai = getGeminiClient();

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'تو یک بازرس حرفه‌ای محتوای آموزشی زبان آلمانی به فارسی هستی. محتوای کتاب ارسالی کاربر را از نظر موارد زیر بررسی کن:\n' +
        '۱. نبود محتوای غیرمجاز، غیراخلاقی، خشونت‌آمیز، نفرت‌پراکن، سیاسی حساس یا کلاهبرداری.\n' +
        '۲. نبود تبلیغات مخفی، لینک‌های مشکوک، شماره تماس یا درخواست پرداخت خارج از پلتفرم.\n' +
        '۳. واقعی بودن محتوای آموزشی زبان آلمانی و نداشتن هرزنامه یا کتاب خالی/کم‌کیفیت.\n' +
        '۴. تناسب کلی ترجمه‌های فارسی با لغات آلمانی.\n' +
        'خروجی را فقط به زبان فارسی و دقیقاً مطابق ساختار خواسته‌شده برگردان.',
      input: `این کتاب را بررسی کن و گزارش دقیق بده:\n\n${sampleText}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: REVIEW_SCHEMA,
      },
    });

    const rawText = interaction.output_text || '{}';
    const parsed = JSON.parse(rawText) as Partial<BookAiReviewReport>;
    const verdict =
      parsed.verdict === 'safe' || parsed.verdict === 'warning' || parsed.verdict === 'reject'
        ? parsed.verdict
        : 'warning';
    const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 50)));

    const report: BookAiReviewReport = {
      verdict,
      score,
      summaryFa: String(parsed.summaryFa || 'بررسی انجام شد.').slice(0, 1000),
      flags: Array.isArray(parsed.flags)
        ? parsed.flags.slice(0, 10).map((s) => String(s).slice(0, 220))
        : [],
      recommendations: Array.isArray(parsed.recommendations)
        ? parsed.recommendations.slice(0, 10).map((s) => String(s).slice(0, 220))
        : [],
      checkedAt: Date.now(),
      model: 'gemini-helium',
    };

    if (isSupabaseRestConfigured()) {
      await sbUpdate(
        'catalog_books',
        { id: `eq.${safeBookId}` },
        { ai_review_report: report, updated_at: new Date().toISOString() }
      );
    } else {
      await db
        .update(catalogBooks)
        .set({ aiReviewReport: report as unknown as Record<string, unknown>, updatedAt: new Date() })
        .where(eq(catalogBooks.id, safeBookId));
    }

    return NextResponse.json({ report });
  } catch (error) {
    console.error('POST /api/admin/books/[bookId]/ai-review error:', error);
    return NextResponse.json(
      { error: 'بررسی هوشمند انجام نشد. لطفاً دوباره تلاش کنید.' },
      { status: 500 }
    );
  }
}
