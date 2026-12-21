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

const LINE_SCHEMA = {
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

const READING_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    description: { type: 'string' },
    topic: { type: 'string' },
    letterType: { type: 'string', enum: ['letter-informal', 'letter-formal'] },
    lines: { type: 'array', items: LINE_SCHEMA },
  },
  required: ['title', 'lines'],
};

interface WordInput {
  id: string;
  de: string;
  fa?: string;
  art?: string;
}

function normalizeToken(s: string): string {
  return s
    .toLowerCase()
    .replace(/[.,!?;:"„“'()[\]{}\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectUsedWordIds(allWords: WordInput[], fullGermanText: string): string[] {
  const haystack = ` ${normalizeToken(fullGermanText)} `;
  const used: string[] = [];

  for (const w of allWords) {
    const rawDe = (w.de || '').trim();
    if (!rawDe) continue;
    const normWord = normalizeToken(rawDe);
    if (!normWord) continue;

    // Direct word or phrase match
    if (haystack.includes(` ${normWord} `)) {
      used.push(w.id);
      continue;
    }

    // Light stem match for verbs/pluralized nouns (>= 4 chars)
    if (normWord.length >= 4 && !normWord.includes(' ')) {
      const stem = normWord.endsWith('en')
        ? normWord.slice(0, -2)
        : normWord.endsWith('n') || normWord.endsWith('e')
        ? normWord.slice(0, -1)
        : normWord;
      if (stem.length >= 3 && haystack.includes(` ${stem}`)) {
        used.push(w.id);
      }
    }
  }

  return used;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      mode?: 'generate' | 'complete';
      kind?: 'story' | 'dialogue' | 'chat' | 'letter';
      title?: string;
      topic?: string;
      rawText?: string;
      level?: string;
      lessonTitle?: string;
      targetWords?: WordInput[];
      allLessonWords?: WordInput[];
      aiStyle?: 'beginner' | 'balanced' | 'advanced';
    } | null;

    const mode = body?.mode === 'complete' ? 'complete' : 'generate';
    const kind = body?.kind && ['story', 'dialogue', 'chat', 'letter'].includes(body.kind) ? body.kind : 'story';
    const level = body?.level || 'A1.2';
    const targetWords = Array.isArray(body?.targetWords) ? body!.targetWords.slice(0, 40) : [];
    const allLessonWords = Array.isArray(body?.allLessonWords) && body!.allLessonWords.length
      ? body!.allLessonWords.slice(0, 120)
      : targetWords;

    if (mode === 'complete' && !(body?.rawText || '').trim()) {
      return NextResponse.json(
        { error: 'برای تکمیل متن با هوش مصنوعی، لطفاً متن اولیه فارسی یا آلمانی را وارد کنید.' },
        { status: 400 }
      );
    }

    const styleNote =
      body?.aiStyle === 'beginner'
        ? 'خیلی ساده، کوتاه و مناسب تازه‌کارها'
        : body?.aiStyle === 'advanced'
        ? 'طبیعی‌تر و با نکات ساختاری دقیق‌تر'
        : 'روان، روزمره و دقیقاً هم‌سطح کتاب آموزشی';

    const kindLabel =
      kind === 'dialogue'
        ? 'مکالمه روزمره (برای هر خط speaker مثل Sara یا Lukas بگذار)'
        : kind === 'chat'
        ? 'چت پیام‌رسان واقعی (برای هر خط sender بگذار و یک description کوتاه بنویس)'
        : kind === 'letter'
        ? 'نامه یا ایمیل کاربردی (letterType را letter-informal یا letter-formal بگذار و topic بنویس)'
        : 'داستان کوتاه خواندنی';

    const targetList = targetWords
      .map((w) => `${w.art && w.art !== '–' ? w.art + ' ' : ''}${w.de}${w.fa ? ` (${w.fa})` : ''}`)
      .join('، ');

    const systemInstruction = `تو نویسنده و مولف ارشد کتاب‌های آلمانی در پلتفرم JD Deutsch هستی.
خروجی باید کاملاً مطابق ساختار غنی فایل Menschen-A1.2.json باشد:
- برای هر جمله حتماً:
  - de: جمله طبیعی و صحیح آلمانی
  - fa: ترجمه روان فارسی
  - structure: توضیح کوتاه و ساده فارسی درباره ساختار جمله (مثلاً جایگاه فعل، فاعل، مفعول یا حالت دستوری)
  - grammarPoints: آرایه ۱ تا ۳ نکته گرامری کوتاه همین جمله به فارسی
  - wordByWord: تجزیه کامل تک‌تک کلمات مهم جمله با { word, role, fa }
- سبک نوشتار: ${styleNote}.`;

    const prompt =
      mode === 'complete'
        ? `نوع متن: ${kindLabel}
سطح: ${level} | درس: ${body?.lessonTitle || 'درس فعلی'}
عنوان پیشنهادی کاربر: ${body?.title || '—'}

متن اولیه کاربر (ممکن است فارسی یا آلمانی باشد):
"""
${body?.rawText?.trim()}
"""

لطفاً این متن را به یک ${kindLabel} کاملاً حرفه‌ای و طبیعی به زبان آلمانی (همراه با ترجمه فارسی و تحلیل کامل هر جمله) تبدیل کن. اگر متن فارسی است، آن را به آلمانی سطح ${level} برگردان و ساختار کامل بساز. اگر آلمانی است، آن را اصلاح/تکمیل کن و همه فیلدها را پر کن.
${targetList ? `اگر به‌صورت طبیعی جا داشت از این لغات درس هم استفاده کن: ${targetList}` : ''}`
        : `یک ${kindLabel} جذاب، طبیعی و کاربردی در سطح ${level} برای درس "${body?.lessonTitle || 'درس فعلی'}" بساز (۶ تا ۹ خط/جمله).
${body?.title ? `عنوان پیشنهادی: ${body.title}` : ''}
${body?.topic ? `موضوع / فضای دلخواه کاربر: ${body.topic}` : ''}

هدف اصلی: تا جایی که متن طبیعی باقی می‌ماند، حتماً از بیشترین تعداد لغات زیر (لغات باقیمانده و استفاده‌نشده درس) استفاده کن:
${targetList || 'لغات پرکاربرد روزمره سطح ' + level}`;

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: prompt,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: READING_RESPONSE_SCHEMA,
      },
      store: false,
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      return NextResponse.json({ error: 'پاسخی از هوش مصنوعی دریافت نشد.' }, { status: 502 });
    }

    const parsed = JSON.parse(raw) as {
      title: string;
      description?: string;
      topic?: string;
      letterType?: 'letter-informal' | 'letter-formal';
      lines: Array<{
        de: string;
        fa: string;
        speaker?: string;
        sender?: string;
        structure?: string;
        grammarPoints?: string[];
        wordByWord?: Array<{ word: string; role: string; fa: string }>;
      }>;
    };

    const ts = Date.now();
    const sentences = (parsed.lines || []).map((ln, i) => ({
      id: `ai-ln-${ts}-${i}`,
      de: ln.de || '',
      fa: ln.fa || '',
      speaker: ln.speaker || undefined,
      sender: ln.sender || undefined,
      structure: ln.structure || undefined,
      grammarPoints: Array.isArray(ln.grammarPoints) ? ln.grammarPoints : [],
      wordByWord: Array.isArray(ln.wordByWord) ? ln.wordByWord : [],
    }));

    const fullDe = sentences.map((s) => s.de).join(' ');
    const usedWordIds = detectUsedWordIds(allLessonWords, fullDe);

    const baseId = `ai-${kind}-${ts}`;
    const entry =
      kind === 'story'
        ? {
            id: baseId,
            title: parsed.title || body?.title || 'داستان هوشمند',
            type: 'story' as const,
            coverColor: '#6366f1',
            wordIds: usedWordIds,
            sentences,
          }
        : kind === 'dialogue'
        ? {
            id: baseId,
            title: parsed.title || body?.title || 'مکالمه هوشمند',
            type: 'dialogue',
            coverColor: '#0ea5e9',
            wordIds: usedWordIds,
            lines: sentences,
          }
        : kind === 'chat'
        ? {
            id: baseId,
            title: parsed.title || body?.title || 'چت هوشمند',
            type: 'chat',
            description: parsed.description || 'گفتگوی روزمره با لغات درس',
            coverColor: '#10b981',
            wordIds: usedWordIds,
            lines: sentences,
          }
        : {
            id: baseId,
            title: parsed.title || body?.title || 'نامه هوشمند',
            type: parsed.letterType === 'letter-formal' ? ('letter-formal' as const) : ('letter-informal' as const),
            topic: parsed.topic || body?.topic || 'نامه کاربردی درس',
            coverColor: '#f59e0b',
            wordIds: usedWordIds,
            de: sentences.map((s) => s.de).join('\n'),
            fa: sentences.map((s) => s.fa).join('\n'),
            sentences,
          };

    return NextResponse.json({
      kind,
      entry,
      usedWordIds,
      usedCount: usedWordIds.length,
    });
  } catch (err) {
    console.error('ai-reading error:', err);
    const message = err instanceof Error ? err.message : 'خطا در تولید متن با هوش مصنوعی.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
