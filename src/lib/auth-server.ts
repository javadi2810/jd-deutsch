import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from './firebase-admin.ts';
import { db } from '../db/index.ts';
import { admins, users } from '../db/schema.ts';
import { isSupabaseRestConfigured, sbInsert, sbSelectOne } from './supabase-rest.ts';

export const PRIMARY_ADMIN_EMAILS = [
  'jddeutsch2810@gmail.com',
  'mohammadkhaliljavadi@gmail.com',
  'khaliljavadi.figma@gmail.com',
];
export const PRIMARY_ADMIN_EMAIL = PRIMARY_ADMIN_EMAILS[0];

export function isPrimaryAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return PRIMARY_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

const AVATAR_PALETTE = ['#4f46e5', '#0284c7', '#059669', '#7c3aed', '#e11d48'];

function pickAvatarColor(uid: string): string {
  let sum = 0;
  for (let i = 0; i < uid.length; i++) sum += uid.charCodeAt(i);
  return AVATAR_PALETTE[sum % AVATAR_PALETTE.length];
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase().slice(0, 4);
  }
  return (name.trim().slice(0, 2) || 'JD').toUpperCase();
}

export async function verifyBearerRequest(req: Request): Promise<DecodedIdToken | null> {
  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return null;
  }
  try {
    return await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return null;
  }
}

export async function isTokenAdmin(decoded: DecodedIdToken): Promise<boolean> {
  if (!decoded.email_verified) return false;
  if (isPrimaryAdminEmail(decoded.email)) return true;
  try {
    if (isSupabaseRestConfigured()) {
      const row = await sbSelectOne<{ uid: string }>('admins', {
        select: 'uid',
        uid: `eq.${decoded.uid}`,
      });
      return Boolean(row);
    }
    const [row] = await db
      .select({ uid: admins.uid })
      .from(admins)
      .where(eq(admins.uid, decoded.uid))
      .limit(1);
    return Boolean(row);
  } catch (error) {
    console.error('Admin lookup failed:', error);
    return false;
  }
}

export async function upsertUserFromToken(decoded: DecodedIdToken) {
  const email = (decoded.email || '').slice(0, 200);
  const rawName = (decoded.name || email.split('@')[0] || 'کاربر').slice(0, 120);
  const photoUrl = (decoded.picture || '').slice(0, 600);
  const initials = makeInitials(rawName);
  const avatarColor = pickAvatarColor(decoded.uid);
  const now = new Date();
  const nowIso = now.toISOString();

  try {
    if (isSupabaseRestConfigured()) {
      const existing = await sbSelectOne<{
        uid: string;
        role: string;
        avatar_color: string;
        created_at: string;
        is_blocked?: boolean;
        blocked_reason?: string;
      }>('users', {
        select: 'uid,role,avatar_color,created_at,is_blocked,blocked_reason',
        uid: `eq.${decoded.uid}`,
      });

      const role = isPrimaryAdminEmail(decoded.email)
        ? 'admin'
        : existing?.role || 'learner';

      const [saved] = await sbInsert<{
        uid: string;
        email: string;
        display_name: string;
        photo_url: string;
        role: string;
        initials: string;
        avatar_color: string;
        is_blocked?: boolean;
        blocked_reason?: string;
        created_at: string;
        updated_at: string;
      }>(
        'users',
        {
          uid: decoded.uid,
          email,
          display_name: rawName,
          photo_url: photoUrl,
          role,
          initials,
          avatar_color: existing?.avatar_color || avatarColor,
          created_at: existing?.created_at || nowIso,
          updated_at: nowIso,
        },
        { upsert: true, onConflict: 'uid', returning: true }
      );

      return {
        uid: saved?.uid || decoded.uid,
        email: saved?.email ?? email,
        displayName: saved?.display_name ?? rawName,
        photoUrl: saved?.photo_url ?? photoUrl,
        role: saved?.role ?? role,
        initials: saved?.initials ?? initials,
        avatarColor: saved?.avatar_color ?? avatarColor,
        isBlocked: Boolean(saved?.is_blocked ?? existing?.is_blocked),
        blockedReason: String(saved?.blocked_reason ?? existing?.blocked_reason ?? ''),
        createdAt: saved?.created_at ? new Date(saved.created_at) : now,
        updatedAt: saved?.updated_at ? new Date(saved.updated_at) : now,
      };
    }

    const [row] = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        displayName: rawName,
        photoUrl,
        role: isPrimaryAdminEmail(decoded.email) ? 'admin' : 'learner',
        initials,
        avatarColor,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: rawName,
          photoUrl,
          initials,
          updatedAt: now,
        },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export function sanitizeId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
  if (cleaned.length >= 1) return cleaned;
  return `${fallbackPrefix}_${Date.now().toString(36)}`;
}

export function clampStr(val: unknown, max: number): string {
  return String(val ?? '').slice(0, max);
}

export function clampInt(val: unknown, min: number, max: number): number {
  const n = Math.floor(Number(val) || 0);
  return Math.max(min, Math.min(max, n));
}
