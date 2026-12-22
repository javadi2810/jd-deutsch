import type { PlatformSettings, UserSubscription } from '@/types';

export const DEFAULT_SUB_PRICE_30D = 99_000;
export const DEFAULT_SUB_PRICE_90D = 249_000;
export const DEFAULT_SUB_PRICE_365D = 790_000;

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Format a clean Persian plan label matching the exact granted duration. */
export function buildSubscriptionPlanName(days: number): string {
  const safeDays = Math.max(1, Math.round(days || 30));
  if (safeDays === 365) return 'اشتراک ویژه ۱ ساله (۳۶۵ روزه)';
  if (safeDays === 180) return 'اشتراک ویژه ۶ ماهه (۱۸۰ روزه)';
  if (safeDays === 90) return 'اشتراک ویژه ۳ ماهه (۹۰ روزه)';
  if (safeDays === 30) return 'اشتراک ویژه ۱ ماهه (۳۰ روزه)';
  return `اشتراک ویژه ${safeDays} روزه`;
}

/** Estimate standard subscription price for any duration based on platform settings. */
export function estimateSubscriptionPrice(
  days: number,
  settings?: Partial<PlatformSettings> | null
): number {
  const safeDays = Math.max(1, Math.round(days || 30));
  const p30 = Math.max(0, Math.round(settings?.subscriptionPrice30d ?? DEFAULT_SUB_PRICE_30D));
  const p90 = Math.max(0, Math.round(settings?.subscriptionPrice90d ?? DEFAULT_SUB_PRICE_90D));
  const p365 = Math.max(0, Math.round(settings?.subscriptionPrice365d ?? DEFAULT_SUB_PRICE_365D));

  if (safeDays === 30) return p30;
  if (safeDays === 90) return p90;
  if (safeDays === 365) return p365;
  if (safeDays === 180) return Math.round((p90 * 2) / 1000) * 1000;

  if (p30 <= 0) return 0;
  const raw = (p30 / 30) * safeDays;
  // Round nicely to nearest 1,000 Toman, with minimum 1,000 if p30 > 0
  return Math.max(1000, Math.round(raw / 1000) * 1000);
}

/** Parse a Persian/English digit string to plain ASCII digits. */
function normalizeDigits(input: string): string {
  const persian = '۰۱۲۳۴۵۶۷۸۹';
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  return input
    .replace(/[۰-۹]/g, (d) => String(persian.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(arabic.indexOf(d)));
}

/** Infer total duration in days from explicit DB field, planName, or expiresAt/updatedAt span. */
export function inferSubscriptionDurationDays(sub: {
  durationDays?: number;
  planName?: string;
  startedAt?: number;
  expiresAt?: number;
  updatedAt?: number;
}): number {
  if (sub.durationDays && sub.durationDays > 0) {
    return Math.max(1, Math.round(sub.durationDays));
  }

  const expiresAt = Number(sub.expiresAt || 0);
  const startedAt = Number(sub.startedAt || 0);
  if (expiresAt > 0 && startedAt > 0 && expiresAt > startedAt) {
    return Math.max(1, Math.round((expiresAt - startedAt) / DAY_MS));
  }

  const planText = normalizeDigits(String(sub.planName || ''));
  const dayMatch = planText.match(/(\d+)\s*روز/);
  if (dayMatch) {
    const parsed = Number(dayMatch[1]);
    if (parsed >= 1 && parsed <= 3650) return Math.round(parsed);
  }
  const monthMatch = planText.match(/(\d+)\s*ماه/);
  if (monthMatch) {
    const parsed = Number(monthMatch[1]);
    if (parsed >= 1 && parsed <= 120) return Math.round(parsed * 30);
  }
  if (/سال/.test(planText)) {
    return 365;
  }

  const updatedAt = Number(sub.updatedAt || 0);
  if (expiresAt > 0 && updatedAt > 0 && expiresAt > updatedAt) {
    return Math.max(1, Math.round((expiresAt - updatedAt) / DAY_MS));
  }

  return 30;
}

export interface SubscriptionProgressMetrics {
  isActive: boolean;
  isUnlimited: boolean;
  startedAt: number;
  expiresAt: number;
  totalDays: number;
  remainingDays: number;
  elapsedDays: number;
  remainingPct: number;
  elapsedPct: number;
  remainingLabel: string;
  health: 'unlimited' | 'healthy' | 'warning' | 'critical' | 'expired';
}

export function getSubscriptionMetrics(
  sub: UserSubscription | null | undefined,
  now = Date.now()
): SubscriptionProgressMetrics {
  if (!sub || sub.status !== 'active') {
    return {
      isActive: false,
      isUnlimited: false,
      startedAt: sub?.startedAt || sub?.updatedAt || 0,
      expiresAt: sub?.expiresAt || 0,
      totalDays: inferSubscriptionDurationDays(sub || {}),
      remainingDays: 0,
      elapsedDays: inferSubscriptionDurationDays(sub || {}),
      remainingPct: 0,
      elapsedPct: 100,
      remainingLabel: sub?.status === 'revoked' ? 'لغوشده' : 'منقضی‌شده',
      health: 'expired',
    };
  }

  const expiresAt = Number(sub.expiresAt || 0);
  if (expiresAt === 0) {
    return {
      isActive: true,
      isUnlimited: true,
      startedAt: sub.startedAt || sub.updatedAt || now,
      expiresAt: 0,
      totalDays: 0,
      remainingDays: 9999,
      elapsedDays: 0,
      remainingPct: 100,
      elapsedPct: 0,
      remainingLabel: 'نامحدود',
      health: 'unlimited',
    };
  }

  const totalDays = inferSubscriptionDurationDays(sub);
  const derivedStart =
    sub.startedAt && sub.startedAt > 0 && sub.startedAt < expiresAt
      ? sub.startedAt
      : expiresAt - totalDays * DAY_MS;

  const remainingMs = expiresAt - now;
  if (remainingMs <= 0) {
    return {
      isActive: false,
      isUnlimited: false,
      startedAt: derivedStart,
      expiresAt,
      totalDays,
      remainingDays: 0,
      elapsedDays: totalDays,
      remainingPct: 0,
      elapsedPct: 100,
      remainingLabel: 'منقضی‌شده',
      health: 'expired',
    };
  }

  const totalMs = Math.max(DAY_MS, expiresAt - derivedStart);
  const remainingPct = Math.max(0, Math.min(100, Math.round((remainingMs / totalMs) * 100)));
  const elapsedPct = 100 - remainingPct;
  const remainingDaysFloat = remainingMs / DAY_MS;
  const remainingDays = Math.ceil(remainingDaysFloat);
  const elapsedDays = Math.max(0, Math.min(totalDays, totalDays - remainingDays));

  let remainingLabel = `${remainingDays} روز مانده`;
  if (remainingDaysFloat < 1) {
    const hours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
    remainingLabel = `${hours} ساعت مانده`;
  }

  const health: SubscriptionProgressMetrics['health'] =
    remainingDaysFloat <= 2 || (totalDays >= 7 && remainingPct <= 15)
      ? 'critical'
      : remainingDaysFloat <= 7 || remainingPct <= 35
      ? 'warning'
      : 'healthy';

  return {
    isActive: true,
    isUnlimited: false,
    startedAt: derivedStart,
    expiresAt,
    totalDays,
    remainingDays,
    elapsedDays,
    remainingPct,
    elapsedPct,
    remainingLabel,
    health,
  };
}
