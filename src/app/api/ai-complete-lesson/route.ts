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

const SENTENCE_SCHEMA = {
  type: 'object',
  properties: {
    de: { type: 'string' },
    fa: { type: 'string' },
    speaker: { type: 'string' },
    sender: { type: 'string' },
    structure: { type: 'string' },
    grammarPoints: { type: 'array', items: { type: 'string' } },
    wordByWord: { type: 'array', items: WBW_SCHEMA },
  },
  required: ['de', 'fa', 'structure', 'wordByWord'],
};

const CONJ_SCHEMA = {
  type: 'object',
  properties: {
    ich: { type: 'string' },
    du: { type: 'string' },
    'er/sie/es': { type: 'string' },
    wir: { type: 'string' },
    ihr: { type: 'string' },
    'sie/Sie': { type: 'string' },
  },
  required: ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'],
};

const LESSON_COMPLETION_SCHEMA = {
  type: 'object',
  properties: {
    stories: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          coverColor: { type: 'string' },
          sentences: { type: 'array', items: SENTENCE_SCHEMA },
        },
        required: ['title', 'sentences'],
      },
    },
    dialogues: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          coverColor: { type: 'string' },
          lines: { type: 'array', items: SENTENCE_SCHEMA },
        },
        required: ['title', 'lines'],
      },
    },
    chats: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          coverColor: { type: 'string' },
          lines: { type: 'array', items: SENTENCE_SCHEMA },
        },
        required: ['title', 'description', 'lines'],
      },
    },
    letters: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          type: { type: 'string', enum: ['letter-informal', 'letter-formal'] },
          topic: { type: 'string' },
          de: { type: 'string' },
          fa: { type: 'string' },
          sentences: { type: 'array', items: SENTENCE_SCHEMA },
        },
        required: ['title', 'type', 'topic', 'de', 'fa', 'sentences'],
      },
    },
    grammar: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          priority: { type: 'integer' },
          explanation: { type: 'string' },
          rules: { type: 'array', items: { type: 'string' } },
          examples: {
            type: 'array',
            items: {
              type: 'object',
              properties: { de: { type: 'string' }, fa: { type: 'string' } },
              required: ['de', 'fa'],
            },
          },
          commonMistakes: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'priority', 'explanation', 'rules', 'examples', 'commonMistakes'],
      },
    },
    verbs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          infinitive: { type: 'string' },
          fa: { type: 'string' },
          type: { type: 'string', enum: ['regular', 'strong', 'irregular', 'modal'] },
          isSeparable: { type: 'boolean' },
          present: CONJ_SCHEMA,
          past: CONJ_SCHEMA,
          perfect: { type: 'string' },
          note: { type: 'string' },
          examples: {
            type: 'array',
            items: {
              type: 'object',
              properties: { de: { type: 'string' }, fa: { type: 'string' } },
              required: ['de', 'fa'],
            },
          },
        },
        required: ['infinitive', 'fa', 'type', 'present', 'past', 'perfect', 'examples'],
      },
    },
    exercises: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['fill-in-the-blank', 'multiple-choice'] },
          question: { type: 'string' },
          answer: { type: 'string' },
          explanation: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
        },
        required: ['type', 'question', 'answer', 'explanation'],
      },
    },
    quizQuestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          answer: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['question', 'options', 'answer', 'explanation'],
      },
    },
    genderTestItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          word: { type: 'string' },
          answer: { type: 'string', enum: ['der', 'die', 'das'] },
          fa: { type: 'string' },
        },
        required: ['word', 'answer', 'fa'],
      },
    },
    conjugationTestItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          infinitive: { type: 'string' },
          pronoun: { type: 'string' },
          answer: { type: 'string' },
          fa: { type: 'string' },
        },
        required: ['infinitive', 'pronoun', 'answer', 'fa'],
      },
    },
  },
  required: [
    'stories',
    'dialogues',
    'chats',
    'letters',
    'grammar',
    'verbs',
    'exercises',
    'quizQuestions',
    'genderTestItems',
    'conjugationTestItems',
  ],
};

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      bookName?: string;
      level?: string;
      lessonTitle?: string;
      words?: Array<{ de: string; art?: string; fa: string; category?: string }>;
      grammar?: Array<{ id?: string; title: string; explanation?: string }>;
      sections?: string[];
      customInstructions?: string;
    } | null;

    const words = Array.isArray(body?.words) ? body!.words.slice(0, 60) : [];
    const grammar = Array.isArray(body?.grammar) ? body!.grammar.slice(0, 12) : [];
    if (words.length === 0 && grammar.length === 0) {
      return NextResponse.json(
        { error: 'برای تکمیل هوشمند درس، حداقل چند لغت یا یک نکته گرامری در درس اضافه کنید.' },
        { status: 400 }
      );
    }

    const wanted = new Set(
      Array.isArray(body?.sections) && body!.sections.length > 0
        ? body!.sections
        : ['stories', 'dialogues', 'chats', 'letters', 'grammar', 'verbs', 'exercises', 'quiz', 'genderTest', 'conjugationTest']
    );

    const wordSummary = words
      .map((w) => `${w.art && w.art !== '–' ? w.art + ' ' : ''}${w.de} (${w.fa})`)
      .join(', ');
    const grammarSummary = grammar.map((g) => `${g.id ? g.id + ': ' : ''}${g.title}`).join(' | ');

    const systemInstruction = `تو مولف ارشد کتاب‌های آموزشی آلمانی در پلتفرم JD Deutsch هستی.
باید دقیقاً مطابق ساختار غنی فایل Menschen-A1.2.json (Lektion 13/2) محتوای کامل درس را تولید کنی:
- برای هر جمله در داستان، مکالمه، چت و نامه، حتماً wordByWord با نقش‌های ساده و قابل فهم فارسی، structure واضح و grammarPoints مرتبط تولید کن.
- داستان‌ها و مکالمه‌ها و چت‌ها باید طبیعی، روزمره و با استفاده فعال از لغات داده‌شده باشند.
- برای افعال مهم درس، صرف کامل زمان حال (present)، گذشته ساده (past) و پرفکت (perfect) بساز.
- توضیحات گرامری را فوق‌العاده ساده، صمیمی و با مثال مقایسه فارسی بنویس (مثل آموزش از صفر).
- تمرین‌ها و آزمون ۴گزینه‌ای با explanation واضح فارسی باشند.
- بخش‌هایی که کاربر نخواسته را به‌صورت آرایه خالی [] برگردان.`;

    const prompt = `کتاب: ${body?.bookName || 'کتاب شخصی'} | سطح: ${body?.level || 'A1.2'} | درس: ${body?.lessonTitle || 'Lektion 1'}
لغات این درس:
${wordSummary || '—'}

گرامرهای موجود در این درس:
${grammarSummary || '—'}

بخش‌هایی که حتماً باید تولید شوند:
- stories: ${wanted.has('stories') ? '1 داستان کامل (6 تا 8 جمله)' : 'آرایه خالی []'}
- dialogues: ${wanted.has('dialogues') ? '1 مکالمه روزمره (6 تا 8 خط با speaker)' : 'آرایه خالی []'}
- chats: ${wanted.has('chats') ? '1 چت واقعی پیام‌رسان (6 خط با sender)' : 'آرایه خالی []'}
- letters: ${wanted.has('letters') ? '1 ایمیل/نامه کاربردی (5 تا 6 جمله با متن کامل de و fa)' : 'آرایه خالی []'}
- grammar: ${wanted.has('grammar') ? (grammar.length > 0 ? '1 تا 2 نکته گرامری تکمیلی مرتبط (تکراری نباشد)' : '2 نکته گرامری اصلی این درس') : 'آرایه خالی []'}
- verbs: ${wanted.has('verbs') ? 'تا 4 فعل مهم از لغات درس (با صرف کامل)' : 'آرایه خالی []'}
- exercises: ${wanted.has('exercises') ? '6 تمرین جای‌خالی/چهارگزینه‌ای' : 'آرایه خالی []'}
- quizQuestions: ${wanted.has('quiz') ? '6 سوال آزمون چهارگزینه‌ای' : 'آرایه خالی []'}
- genderTestItems: ${wanted.has('genderTest') ? 'تا 8 اسم با آرتیکل از لغات درس (اگر اسم کافی نبود کمتر)' : 'آرایه خالی []'}
- conjugationTestItems: ${wanted.has('conjugationTest') ? 'تا 6 سوال صرف فعل' : 'آرایه خالی []'}
${body?.customInstructions ? `\nتوضیح اضافه کاربر: ${body.customInstructions}` : ''}`;

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: prompt,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: LESSON_COMPLETION_SCHEMA,
      },
      store: false,
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      return NextResponse.json({ error: 'پاسخی از هوش مصنوعی دریافت نشد.' }, { status: 502 });
    }

    const generated = JSON.parse(raw) as Record<string, unknown>;
    return NextResponse.json({ generated });
  } catch (err) {
    console.error('ai-complete-lesson error:', err);
    const message = err instanceof Error ? err.message : 'خطا در تکمیل هوشمند درس.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
