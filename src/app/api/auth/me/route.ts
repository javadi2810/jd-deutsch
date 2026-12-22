import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { subscriptions } from '@/db/schema.ts';
import { isTokenAdmin, upsertUserFromToken, verifyBearerRequest } from '@/lib/auth-server.ts';
import { isSupabaseRestConfigured, sbSelectOne, toMillis } from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const userRow = await upsertUserFromToken(decoded);
    const isAdmin = await isTokenAdmin(decoded);

    if (isSupabaseRestConfigured()) {
      const sub = await sbSelectOne<Record<string, unknown>>('subscriptions', {
        select: '*',
        uid: `eq.${decoded.uid}`,
      });
      return NextResponse.json({
        user: {
          uid: userRow.uid,
          email: userRow.email,
          displayName: userRow.displayName,
          photoURL: userRow.photoUrl,
          role: isAdmin ? 'admin' : userRow.role,
          isBlocked: !isAdmin && Boolean(userRow.isBlocked),
          blockedReason: !isAdmin ? String(userRow.blockedReason || '') : '',
        },
        isAdmin,
        subscription: sub
          ? {
              uid: String(sub.uid || ''),
              email: sub.email ? String(sub.email) : undefined,
              displayName: sub.display_name ? String(sub.display_name) : undefined,
              status:
                sub.status === 'active' || sub.status === 'revoked' ? sub.status : 'expired',
              planName: String(sub.plan_name || 'اشتراک ویژه'),
              startedAt: Number(sub.started_at || 0) || undefined,
              durationDays: Number(sub.duration_days || 0) || undefined,
              priceToman: Math.max(0, Number(sub.price_toman || 0)),
              expiresAt: Number(sub.expires_at || 0),
              note: sub.note ? String(sub.note) : undefined,
              updatedBy: String(sub.updated_by || ''),
              updatedAt: toMillis(sub.updated_at),
            }
          : null,
      });
    }

    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.uid, decoded.uid))
      .limit(1);

    return NextResponse.json({
      user: {
        uid: userRow.uid,
        email: userRow.email,
        displayName: userRow.displayName,
        photoURL: userRow.photoUrl,
        role: isAdmin ? 'admin' : userRow.role,
        isBlocked: !isAdmin && Boolean(userRow.isBlocked),
        blockedReason: !isAdmin ? String(userRow.blockedReason || '') : '',
      },
      isAdmin,
      subscription: sub
        ? {
            uid: sub.uid,
            email: sub.email || undefined,
            displayName: sub.displayName || undefined,
            status: sub.status === 'active' || sub.status === 'revoked' ? sub.status : 'expired',
            planName: sub.planName,
            startedAt: Number(sub.startedAt || 0) || undefined,
            durationDays: Number(sub.durationDays || 0) || undefined,
            priceToman: Math.max(0, Number(sub.priceToman || 0)),
            expiresAt: Number(sub.expiresAt || 0),
            note: sub.note || undefined,
            updatedBy: sub.updatedBy,
            updatedAt: sub.updatedAt.getTime(),
          }
        : null,
    });
  } catch (error) {
    console.error('Auth sync error:', error);
    return NextResponse.json({ error: 'Failed to sync user profile.' }, { status: 500 });
  }
}
