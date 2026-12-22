import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { platformSettings } from '@/db/schema.ts';
import { clampInt, clampStr, isTokenAdmin, verifyBearerRequest } from '@/lib/auth-server.ts';
import {
  DEFAULT_PAYMENT_INSTRUCTIONS,
  DEFAULT_TERMS_TEXT,
  getPlatformSettingsServer,
} from '@/lib/platform-server.ts';
import { isSupabaseRestConfigured, sbInsert } from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const settings = await getPlatformSettingsServer();
    return NextResponse.json({ settings });
  } catch (error) {
    console.error('GET /api/platform/settings error:', error);
    return NextResponse.json({
      settings: {
        commissionPercent: 20,
        baleHandle: '',
        paymentCardInfo: '',
        paymentInstructions: DEFAULT_PAYMENT_INSTRUCTIONS,
        termsText: DEFAULT_TERMS_TEXT,
      },
    });
  }
}

export async function PUT(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      commissionPercent?: number;
      baleHandle?: string;
      paymentCardInfo?: string;
      paymentInstructions?: string;
      termsText?: string;
    };

    const commissionPercent = clampInt(body.commissionPercent ?? 20, 0, 90);
    const baleHandle = clampStr(String(body.baleHandle || '').trim(), 160);
    const paymentCardInfo = clampStr(String(body.paymentCardInfo || '').trim(), 400);
    const paymentInstructions = clampStr(
      String(body.paymentInstructions || DEFAULT_PAYMENT_INSTRUCTIONS).trim(),
      2000
    );
    const termsText = clampStr(String(body.termsText || DEFAULT_TERMS_TEXT).trim(), 8000);
    const now = new Date();

    if (isSupabaseRestConfigured()) {
      await sbInsert(
        'platform_settings',
        {
          id: 'default',
          commission_percent: commissionPercent,
          bale_handle: baleHandle,
          payment_card_info: paymentCardInfo,
          payment_instructions: paymentInstructions,
          terms_text: termsText,
          updated_by: decoded.uid,
          updated_at: now.toISOString(),
        },
        { upsert: true, onConflict: 'id' }
      );
    } else {
      await db
        .insert(platformSettings)
        .values({
          id: 'default',
          commissionPercent,
          baleHandle,
          paymentCardInfo,
          paymentInstructions,
          termsText,
          updatedBy: decoded.uid,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: platformSettings.id,
          set: {
            commissionPercent,
            baleHandle,
            paymentCardInfo,
            paymentInstructions,
            termsText,
            updatedBy: decoded.uid,
            updatedAt: now,
          },
        });
    }

    return NextResponse.json({
      settings: {
        commissionPercent,
        baleHandle,
        paymentCardInfo,
        paymentInstructions,
        termsText,
        updatedAt: now.getTime(),
      },
    });
  } catch (error) {
    console.error('PUT /api/platform/settings error:', error);
    return NextResponse.json({ error: 'Database write failed.' }, { status: 500 });
  }
}
