import { NextResponse } from 'next/server';
import { getGeminiClient } from '@/lib/gemini';
import { searchDictionaryCandidates, upsertDictionaryWord } from '@/lib/dictionary-server.ts';
import type { WordItem } from '@/types';

export const runtime = 'nodejs';

const WBW_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    word: { type: 'string' },
    role: { type: 'string' },
    fa: { type: 'string' },
  },
  required: ['word', 'role', 'fa'],
};

const EXAMPLE_OBJ_SCHEMA = {
  type: 'object',
  properties: {
    type: { type: 'string', description: 'e.g. daily, formal, place, time, travel' },
    de: { type: 'string' },
    fa: { type: 'string' },
    structure: { type: 'string', description: 'e.g. Subjekt + Verb + Präposition + Dativ' },
    grammarPoints: { type: 'array', items: { type: 'string' } },
    grammarLevel: { type: 'string' },
    lessonIntroduced: { type: 'string' },
    wordByWord: { type: 'array', items: WBW_ITEM_SCHEMA },
  },
  required: ['de', 'fa', 'structure', 'wordByWord'],
};

const WORD_DRAFT_SCHEMA = {
  type: 'object',
  properties: {
    de: { type: 'string', description: 'German word WITHOUT article (e.g. Bahnhof, abbiegen, schön).' },
    art: {
      type: 'string',
      enum: ['der', 'die', 'das', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'expr', '–'],
    },
    plural: { type: 'string', description: 'Plural form with die (e.g. die Bahnhöfe) or – if none.' },
    fa: { type: 'string', description: 'Accurate, natural Persian meaning(s).' },
    ipa: { type: 'string', description: 'Pronunciation IPA without slashes.' },
    category: {
      type: 'string',
      description: 'Short category like noun, verb, adj, adv, prep, place, food, travel, expr.',
    },
    tags: { type: 'array', items: { type: 'string' } },
    difficulty: { type: 'string', description: 'CEFR level like A1.1, A1.2, A2.1, B1.1.' },
    ex: { type: 'string', description: 'Natural main German example sentence.' },
    exMean: { type: 'string', description: 'Natural Persian translation of main example.' },
    exAnalysis: {
      type: 'object',
      properties: {
        structure: { type: 'string' },
        grammarPoints: { type: 'array', items: { type: 'string' } },
        grammarLevel: { type: 'string' },
        lessonIntroduced: { type: 'string' },
        wordByWord: { type: 'array', items: WBW_ITEM_SCHEMA },
      },
      required: ['structure', 'wordByWord'],
    },
    note: { type: 'string', description: 'Helpful beginner-friendly Persian usage note.' },
    collocations: { type: 'array', items: { type: 'string' } },
    synonyms: { type: 'array', items: { type: 'string' } },
    related: { type: 'array', items: { type: 'string' } },
    forms: {
      type: 'object',
      description: 'Key morphological forms (e.g. for verbs: present3, past, perfect; for nouns: genitiv).',
      properties: {
        present3: { type: 'string' },
        past: { type: 'string' },
        perfect: { type: 'string' },
        genitiv: { type: 'string' },
        comparative: { type: 'string' },
        superlative: { type: 'string' },
      },
    },
    contextExamples: { type: 'array', items: EXAMPLE_OBJ_SCHEMA },
    extraExamples: { type: 'array', items: EXAMPLE_OBJ_SCHEMA },
    commonMistakes: { type: 'array', items: { type: 'string' } },
    speak: { type: 'string', description: 'Short text for TTS (e.g. der Bahnhof or ab).' },
  },
  required: [
    'de',
    'art',
    'plural',
    'fa',
    'ipa',
    'category',
    'tags',
    'difficulty',
    'ex',
    'exMean',
    'exAnalysis',
    'note',
    'collocations',
    'synonyms',
    'related',
    'contextExamples',
    'extraExamples',
    'commonMistakes',
    'speak',
  ],
};

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      germanWord?: string;
      persianWord?: string;
      query?: string;
      forceGenerate?: boolean;
      level?: string;
      lessonTitle?: string;
      lessonGrammar?: Array<{ id: string; title: string }>;
      exampleCount?: 2 | 4;
      aiStyle?: 'beginner' | 'balanced' | 'advanced';
      existingDraft?: Record<string, unknown>;
      editInstruction?: string;
    } | null;

    const rawInput = (body?.query || body?.germanWord || body?.persianWord || '').trim();
    if (!rawInput) {
      return NextResponse.json(
        { error: 'لطفاً یک لغت آلمانی یا فارسی را وارد کنید.' },
        { status: 400 }
      );
    }

    const isPersianQuery = /[\u0600-\u06FF]/.test(rawInput);
    const level = body?.level || 'A1.2';
    const lessonTitle = body?.lessonTitle || 'Lektion 1';
    const isEditMode = Boolean(body?.existingDraft && body?.editInstruction);

    // Cost-saving cache: check shared dictionary FIRST (German OR Persian!) and return suggestions
    if (!isEditMode && !body?.forceGenerate) {
      const candidates = await searchDictionaryCandidates(rawInput, 6);
      if (candidates.length > 0) {
        return NextResponse.json({
          suggestions: candidates,
          source: 'dictionary',
          query: rawInput,
        });
      }
    }

    const exampleCount = body?.exampleCount === 4 ? 4 : 2;
    const contextCount = exampleCount === 4 ? 2 : 1;
    const extraCount = exampleCount === 4 ? 2 : 1;
    const grammarList = Array.isArray(body?.lessonGrammar)
      ? body!.lessonGrammar.map((g) => `${g.id}: ${g.title}`).join('\n')
      : '';

    const systemInstruction = `تو متخصص ساخت دیتای استاندارد JSON برای اپلیکیشن JD Deutsch هستی.
قالب دقیق JSON ما مطابق فایل Menschen-A1.2.json است:
- اگر کاربر لغت را به فارسی نوشت، دقیق‌ترین و رایج‌ترین معادل آلمانی در سطح ${level} را پیدا کن و تمام فیلدها را کامل پر کن.
- فیلد de بدون آرتیکل نوشته شود (مثلاً Bahnhof نه der Bahnhof).
- آرتیکل یا نوع کلمه در فیلد art قرار بگیرد (der / die / das برای اسم‌ها، verb برای فعل، adj/adv/prep/conj/pron/expr برای بقیه).
- حالت جمع اسم‌ها کامل با die باشد (مثل die Bahnhöfe) و اگر جمع ندارد "–".
- معنی فارسی (fa) دقیق، طبیعی و کاربردی باشد.
- نقش کلمات در wordByWord را به فارسی ساده و واضح بنویس (نه فقط کد انگلیسی خشک!).
- حداقل یک مثال اصلی (ex + exMean + exAnalysis)، دقیقاً ${contextCount} مثال در contextExamples، و دقیقاً ${extraCount} مثال در extraExamples بساز.
- commonMistakes را به‌صورت «⚠️ غلط ❌ → درست ✅» با توضیح کوتاه بنویس.
- در note نکته کاربردی برای زبان‌آموز ایرانی بنویس (سطح توضیح: ${body?.aiStyle || 'beginner'}).
- lessonIntroduced را دقیقاً "${lessonTitle}" بگذار.`;

    const prompt = isEditMode
      ? `این پیش‌نویس فعلی JSON برای لغت "${rawInput}" است:
${JSON.stringify(body!.existingDraft)}

درخواست ویرایش کاربر:
"${body!.editInstruction}"

لطفاً کل آبجکت JSON را مطابق درخواست کاربر دقیق و کامل اصلاح و برگردان.`
      : isPersianQuery
        ? `کاربر این عبارت فارسی را نوشته است: "${rawInput}".
لطفاً رایج‌ترین و دقیق‌ترین معادل آلمانی آن را در سطح ${level} برای درس "${lessonTitle}" پیدا کن و تمام اطلاعات کامل لغت را مطابق دقیق قالب JSON پر کن.${
            grammarList ? `\nگرامرهای موجود در این درس (در صورت مرتبط بودن id آن‌ها را در grammarPoints بیاور):\n${grammarList}` : ''
          }`
        : `لطفاً اطلاعات کامل لغت آلمانی "${rawInput}" را در سطح ${level} برای درس "${lessonTitle}" مطابق دقیق قالب JSON پر کن.${
            grammarList ? `\nگرامرهای موجود در این درس (در صورت مرتبط بودن id آن‌ها را در grammarPoints بیاور):\n${grammarList}` : ''
          }`;

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: prompt,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: WORD_DRAFT_SCHEMA,
      },
      store: false,
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      return NextResponse.json({ error: 'پاسخ خالی از هوش مصنوعی دریافت شد.' }, { status: 502 });
    }

    const draft = JSON.parse(raw) as Record<string, unknown>;

    // Persist AI-generated word into shared dictionary so future learners pay 0 tokens
    if (!isEditMode) {
      void upsertDictionaryWord(draft as Partial<WordItem>, {
        source: 'ai',
        createdBy: 'ai-word-fill',
        fallbackLevel: level,
      });
    }

    return NextResponse.json({ draft, source: 'ai' });
  } catch (err) {
    console.error('ai-word-fill error:', err);
    const message = err instanceof Error ? err.message : 'خطا در پر کردن هوشمند لغت.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
