import { eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { platformSettings, users } from '@/db/schema.ts';
import { isSupabaseRestConfigured, sbSelectOne, toMillis } from '@/lib/supabase-rest.ts';
import {
  DEFAULT_SUB_PRICE_30D,
  DEFAULT_SUB_PRICE_90D,
  DEFAULT_SUB_PRICE_365D,
} from '@/lib/subscriptionMath.ts';
import type { PlatformSettings } from '@/types';

export const DEFAULT_COMMISSION_PERCENT = 20;

export const DEFAULT_TERMS_TEXT = `۱. مالکیت و اصالت محتوا: شما تأیید می‌کنید که محتوای این کتاب توسط خودتان تهیه شده یا اجازه انتشار آن را دارید و هیچ‌گونه محتوای غیرمجاز، توهین‌آمیز، تبلیغاتی یا نقض‌کننده حقوق دیگران در آن وجود ندارد.
۲. بررسی پیش از انتشار: تمامی کتاب‌های ارسالی کاربران پیش از نمایش عمومی در کتابخانه سایت توسط مدیر (و در صورت نیاز با کمک بررسی هوشمند) بازبینی می‌شوند.
۳. کارمزد و تسویه کتاب‌های فروشی: پرداخت خریداران فعلاً به‌صورت کارت‌به‌کارت و با هماهنگی در پیام‌رسان بله انجام می‌شود. از مبلغ هر فروش، درصد کارمزد اعلام‌شده به‌عنوان سهم پلتفرم کسر و باقی‌مانده خالص به کیف پول شما واریز می‌شود.
۴. درخواست برداشت و زمان تسویه: هر زمان که موجودی کیف پول شما مثبت باشد می‌توانید درخواست برداشت ثبت کنید. مدیر سایت درخواست‌ها را به ترتیب اولویت زمانی و دوره‌های ماهانه بررسی و رسید واریز را در تاریخچه تراکنش‌های شما ثبت می‌کند.
۵. مسدودسازی و تخلف: در صورت مشاهده محتوای نامناسب یا گزارش تخلف، مدیر مجاز به رد انتشار کتاب یا تعلیق حساب کاربری است.`;

export const DEFAULT_PAYMENT_INSTRUCTIONS =
  'برای تهیه اشتراک یا خرید کتاب، ابتدا در پیام‌رسان بله به شناسه مدیر پیام دهید تا شماره کارت برای واریز ارسال شود. پس از واریز، تصویر رسید را در همان گفت‌وگو بفرستید تا دسترسی شما بلافاصله فعال شود.';

export function generateSafeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function validateReceiptImage(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 420_000 ? trimmed : '';
  }
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    return trimmed.slice(0, 1000);
  }
  return '';
}

export function computeCommissionSplit(
  grossAmount: number,
  commissionPercent: number
): {
  grossAmount: number;
  commissionPercent: number;
  commissionAmount: number;
  authorNetAmount: number;
} {
  const gross = Math.max(0, Math.round(Number(grossAmount) || 0));
  const pct = Math.max(0, Math.min(90, Math.round(Number(commissionPercent) || 0)));
  const commissionAmount = Math.round((gross * pct) / 100);
  const authorNetAmount = Math.max(0, gross - commissionAmount);
  return {
    grossAmount: gross,
    commissionPercent: pct,
    commissionAmount,
    authorNetAmount,
  };
}

export async function getPlatformSettingsServer(): Promise<PlatformSettings> {
  const defaults: PlatformSettings = {
    commissionPercent: DEFAULT_COMMISSION_PERCENT,
    subscriptionPrice30d: DEFAULT_SUB_PRICE_30D,
    subscriptionPrice90d: DEFAULT_SUB_PRICE_90D,
    subscriptionPrice365d: DEFAULT_SUB_PRICE_365D,
    baleHandle: '',
    paymentCardInfo: '',
    paymentInstructions: DEFAULT_PAYMENT_INSTRUCTIONS,
    termsText: DEFAULT_TERMS_TEXT,
  };

  try {
    if (isSupabaseRestConfigured()) {
      const row = await sbSelectOne<Record<string, unknown>>('platform_settings', {
        select: '*',
        id: 'eq.default',
      });
      if (!row) return defaults;
      return {
        commissionPercent: Math.max(
          0,
          Math.min(90, Math.round(Number(row.commission_percent ?? DEFAULT_COMMISSION_PERCENT)))
        ),
        subscriptionPrice30d:
          row.subscription_price_30d !== undefined && row.subscription_price_30d !== null
            ? Math.max(0, Math.round(Number(row.subscription_price_30d)))
            : DEFAULT_SUB_PRICE_30D,
        subscriptionPrice90d:
          row.subscription_price_90d !== undefined && row.subscription_price_90d !== null
            ? Math.max(0, Math.round(Number(row.subscription_price_90d)))
            : DEFAULT_SUB_PRICE_90D,
        subscriptionPrice365d:
          row.subscription_price_365d !== undefined && row.subscription_price_365d !== null
            ? Math.max(0, Math.round(Number(row.subscription_price_365d)))
            : DEFAULT_SUB_PRICE_365D,
        baleHandle: String(row.bale_handle || ''),
        paymentCardInfo: String(row.payment_card_info || ''),
        paymentInstructions: String(row.payment_instructions || DEFAULT_PAYMENT_INSTRUCTIONS),
        termsText: String(row.terms_text || DEFAULT_TERMS_TEXT),
        updatedAt: toMillis(row.updated_at),
      };
    }

    const [row] = await db
      .select()
      .from(platformSettings)
      .where(eq(platformSettings.id, 'default'))
      .limit(1);

    if (!row) return defaults;

    return {
      commissionPercent: Math.max(0, Math.min(90, Math.round(Number(row.commissionPercent)))),
      subscriptionPrice30d: Math.max(0, Math.round(Number(row.subscriptionPrice30d ?? DEFAULT_SUB_PRICE_30D))),
      subscriptionPrice90d: Math.max(0, Math.round(Number(row.subscriptionPrice90d ?? DEFAULT_SUB_PRICE_90D))),
      subscriptionPrice365d: Math.max(0, Math.round(Number(row.subscriptionPrice365d ?? DEFAULT_SUB_PRICE_365D))),
      baleHandle: row.baleHandle || '',
      paymentCardInfo: row.paymentCardInfo || '',
      paymentInstructions: row.paymentInstructions || DEFAULT_PAYMENT_INSTRUCTIONS,
      termsText: row.termsText || DEFAULT_TERMS_TEXT,
      updatedAt: row.updatedAt.getTime(),
    };
  } catch (error) {
    console.warn('getPlatformSettingsServer fallback:', error);
    return defaults;
  }
}

export async function isUserBlockedServer(uid: string): Promise<{
  blocked: boolean;
  reason: string;
}> {
  if (!uid) return { blocked: false, reason: '' };
  try {
    if (isSupabaseRestConfigured()) {
      const row = await sbSelectOne<{ is_blocked?: boolean; blocked_reason?: string }>('users', {
        select: 'is_blocked,blocked_reason',
        uid: `eq.${uid}`,
      });
      return {
        blocked: Boolean(row?.is_blocked),
        reason: String(row?.blocked_reason || ''),
      };
    }
    const [row] = await db
      .select({ isBlocked: users.isBlocked, blockedReason: users.blockedReason })
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);
    return {
      blocked: Boolean(row?.isBlocked),
      reason: String(row?.blockedReason || ''),
    };
  } catch {
    return { blocked: false, reason: '' };
  }
}

export function monthKeyFromMs(ms: number): string {
  const d = new Date(ms || Date.now());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

const PERSIAN_MONTH_SHORT = new Intl.DateTimeFormat('fa-IR', {
  month: 'short',
  year: '2-digit',
});

export function monthLabelFromKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = (Number(mStr) || 1) - 1;
  return PERSIAN_MONTH_SHORT.format(new Date(y, m, 15));
}

export function buildLastNMonthKeys(count = 6): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 15);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}
