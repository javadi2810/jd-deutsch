import { NextResponse } from 'next/server';
import { getGeminiClient } from '@/lib/gemini';

export const runtime = 'nodejs';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      messages?: ChatTurn[];
      aiStyle?: 'beginner' | 'balanced' | 'advanced';
      context?: {
        bookName?: string;
        level?: string;
        lessonTitle?: string;
        sampleWords?: string[];
        grammarTitles?: string[];
      };
    } | null;

    const messages = Array.isArray(body?.messages) ? body!.messages : [];
    const lastUser = [...messages].reverse().find((m) => m?.role === 'user' && m.text?.trim());
    if (!lastUser) {
      return NextResponse.json({ error: 'لطفاً سؤال خود را بنویسید.' }, { status: 400 });
    }

    const styleNote =
      body?.aiStyle === 'advanced'
        ? 'سبک توضیح: دقیق، ساختاریافته و آکادمیک با اصطلاحات استاندارد دستور زبان آلمانی (اما کاملاً شفاف به فارسی).'
        : body?.aiStyle === 'balanced'
        ? 'سبک توضیح: متعادل، صمیمی، کاربردی و شفاف همراه با مثال روزمره.'
        : 'سبک توضیح: فوق‌العاده ساده و صمیمی انگار از صفر به کسی که هیچ گرامری بلد نیست آموزش می‌دهی؛ از مثال‌های روزمره و مقایسه با فارسی استفاده کن.';

    const ctx = body?.context;
    const contextLines: string[] = [];
    if (ctx?.bookName) contextLines.push(`کتاب فعال کاربر: ${ctx.bookName} (سطح ${ctx.level || 'A1.2'})`);
    if (ctx?.lessonTitle) contextLines.push(`درس فعال: ${ctx.lessonTitle}`);
    if (Array.isArray(ctx?.sampleWords) && ctx.sampleWords.length > 0) {
      contextLines.push(`نمونه لغات این درس: ${ctx.sampleWords.slice(0, 25).join(', ')}`);
    }
    if (Array.isArray(ctx?.grammarTitles) && ctx.grammarTitles.length > 0) {
      contextLines.push(`موضوعات گرامری این درس: ${ctx.grammarTitles.slice(0, 10).join(' | ')}`);
    }

    const systemInstruction = `تو معلم هوشمند و حرفه‌ای زبان آلمانی در پلتفرم JD Deutsch هستی.
همیشه به زبان فارسی روان و صمیمی پاسخ بده و مثال‌های آلمانی را دقیق همراه با آرتیکل (der/die/das)، حالت جمع و ترجمه فارسی بنویس.
${styleNote}
اگر کاربر خواست مثال بسازی، تمرین بدهی، اشتباهش را اصلاح کنی یا نکته‌ای را مقایسه کنی (مثل Dativ و Akkusativ یا ترتیب کلمات)، دقیق و کاربردی جواب بده.
${contextLines.length ? '\nزمینه فعلی مطالعه کاربر:\n' + contextLines.join('\n') : ''}`;

    const trimmedHistory = messages
      .filter((m) => m && typeof m.text === 'string' && m.text.trim())
      .slice(-14);

    const formattedTranscript = trimmedHistory
      .map((m) => (m.role === 'user' ? `کاربر: ${m.text.trim()}` : `معلم: ${m.text.trim()}`))
      .join('\n\n');

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: formattedTranscript,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      return NextResponse.json(
        { error: 'پاسخی از هوش مصنوعی دریافت نشد. لطفاً دوباره تلاش کنید.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ reply });
  } catch (err) {
    console.error('ai-chat error:', err);
    const message =
      err instanceof Error ? err.message : 'خطا در ارتباط با سرویس هوش مصنوعی.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
