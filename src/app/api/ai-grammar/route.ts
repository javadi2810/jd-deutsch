import { NextResponse } from 'next/server';
import { getGeminiClient } from '@/lib/gemini';

export const runtime = 'nodejs';

const WBW_SCHEMA = {
  type: 'object',
  properties: {
    word: { type: 'string' },
    role: { type: 'string' },
    fa: { type: 'string' },
  },
  required: ['word', 'role', 'fa'],
};

const GRAMMAR_EXAMPLE_SCHEMA = {
  type: 'object',
  properties: {
    de: { type: 'string' },
    fa: { type: 'string' },
    structure: { type: 'string' },
    grammarPoints: { type: 'array', items: { type: 'string' } },
    wordByWord: { type: 'array', items: WBW_SCHEMA },
  },
  required: ['de', 'fa', 'structure', 'wordByWord'],
};

const GRAMMAR_SCHEMA = {
  type: 'object',
  properties: {
    grammarItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          priority: { type: 'integer' },
          explanation: { type: 'string' },
          rules: { type: 'array', items: { type: 'string' } },
          commonMistakes: { type: 'array', items: { type: 'string' } },
          examples: { type: 'array', items: GRAMMAR_EXAMPLE_SCHEMA },
        },
        required: ['title', 'priority', 'explanation', 'rules', 'commonMistakes', 'examples'],
      },
    },
  },
  required: ['grammarItems'],
};

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      topic?: string;
      notes?: string;
      imageBase64?: string;
      imageMimeType?: string;
      level?: string;
      lessonTitle?: string;
      existingGrammar?: unknown;
      editInstruction?: string;
      aiStyle?: 'beginner' | 'balanced' | 'advanced';
    } | null;

    const topic = (body?.topic || '').trim();
    const notes = (body?.notes || '').trim();
    const editInstruction = (body?.editInstruction || '').trim();
    const rawImage = (body?.imageBase64 || '').trim();

    if (!topic && !notes && !rawImage && !editInstruction) {
      return NextResponse.json(
        { error: 'لطفاً موضوع گرامر، یادداشت یا عکس صفحه کتاب را ارسال کنید.' },
        { status: 400 }
      );
    }

    const base64Data = rawImage.includes(',') ? rawImage.split(',')[1] : rawImage;
    const mimeType =
      body?.imageMimeType && /^image\/(png|jpeg|jpg|webp|gif)$/i.test(body.imageMimeType)
        ? body.imageMimeType
        : 'image/jpeg';

    const styleNote =
      body?.aiStyle === 'beginner'
        ? 'فوق‌العاده ساده، قدم‌به‌قدم و با مثال مقایسه فارسی (مناسب کسی که از صفر یاد می‌گیرد)'
        : body?.aiStyle === 'advanced'
        ? 'دقیق، ساختارمند و همراه با نکات ظریف کاربردی'
        : 'صمیمی، روشن و بسیار قابل فهم برای فارسی‌زبان‌ها';

    const systemInstruction = `تو استاد ارشد آموزش گرامر آلمانی در پلتفرم JD Deutsch هستی.
وظیفه تو ساخت درسنامه گرامری کاملاً استاندارد مطابق ساختار Menschen-A1.2.json است:
- title: عنوان کوتاه و واضح فارسی (همراه با اصطلاح آلمانی در صورت نیاز)
- priority: عدد اولویت آموزشی (1 مهم‌ترین)
- explanation: توضیح جامع، روان و ساده فارسی — سبک: ${styleNote}
- rules: فهرست قواعد کلیدی به صورت جملات کوتاه و عددی/فرمولی قابل درک
- commonMistakes: اشتباهات رایج فارسی‌زبان‌ها و اصلاح درست آن‌ها
- examples: ۳ تا ۵ مثال واقعی و کاربردی آلمانی همراه با fa، structure، grammarPoints و wordByWord کامل.`;

    const promptText = editInstruction && body?.existingGrammar
      ? `این پیش‌نویس گرامری قبلی است:
${JSON.stringify(body.existingGrammar)}

درخواست اصلاح کاربر:
"${editInstruction}"

لطفاً پیش‌نویس را دقیقاً بر اساس درخواست کاربر بازنویسی و کامل کن.`
      : `کتاب/درس: ${body?.lessonTitle || 'درس فعلی'} | سطح: ${body?.level || 'A1.2'}
${topic ? `موضوع گرامری درخواستی: ${topic}` : ''}
${notes ? `یادداشت یا متن اولیه کاربر:\n${notes}` : ''}
${base64Data ? 'یک عکس از صفحه کتاب یا جزوه پیوست شده است. تمام نکات گرامری، جداول، ساختارها و مثال‌های موجود در تصویر را با دقت استخراج کرده و به شکل درسنامه فارسی کامل و قابل فهم بنویس.' : ''}

خروجی را در قالب 1 یا 2 آیتم گرامری تمیز، کامل و کاربردی برگردان.`;

    const input = base64Data
      ? [
          {
            type: 'image' as const,
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: 'text' as const,
            text: promptText,
          },
        ]
      : promptText;

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: GRAMMAR_SCHEMA,
      },
      store: false,
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      return NextResponse.json({ error: 'پاسخی از هوش مصنوعی دریافت نشد.' }, { status: 502 });
    }

    const parsed = JSON.parse(raw) as {
      grammarItems?: Array<{
        title: string;
        priority?: number;
        explanation: string;
        rules?: string[];
        commonMistakes?: string[];
        examples?: Array<{
          de: string;
          fa: string;
          structure?: string;
          grammarPoints?: string[];
          wordByWord?: Array<{ word: string; role: string; fa: string }>;
        }>;
      }>;
    };

    const ts = Date.now();
    const grammarItems = (parsed.grammarItems || []).map((g, idx) => ({
      id: `g-ai-${ts}-${idx}`,
      title: g.title || 'نکته گرامری جدید',
      priority: typeof g.priority === 'number' ? g.priority : idx + 1,
      explanation: g.explanation || '',
      rules: Array.isArray(g.rules) ? g.rules : [],
      commonMistakes: Array.isArray(g.commonMistakes) ? g.commonMistakes : [],
      examples: (Array.isArray(g.examples) ? g.examples : []).map((ex, eIdx) => ({
        id: `g-ex-${ts}-${idx}-${eIdx}`,
        de: ex.de || '',
        fa: ex.fa || '',
        structure: ex.structure || undefined,
        grammarPoints: Array.isArray(ex.grammarPoints) ? ex.grammarPoints : [],
        wordByWord: Array.isArray(ex.wordByWord) ? ex.wordByWord : [],
      })),
    }));

    return NextResponse.json({ grammarItems });
  } catch (err) {
    console.error('ai-grammar error:', err);
    const message = err instanceof Error ? err.message : 'خطا در تولید گرامر با هوش مصنوعی.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
