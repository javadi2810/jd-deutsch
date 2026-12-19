import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { subscriptions } from '@/db/schema.ts';
import { isTokenAdmin, upsertUserFromToken, verifyBearerRequest } from '@/lib/auth-server.ts';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const userRow = await upsertUserFromToken(decoded);
    const isAdmin = await isTokenAdmin(decoded);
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
      },
      isAdmin,
      subscription: sub
        ? {
            uid: sub.uid,
            email: sub.email || undefined,
            displayName: sub.displayName || undefined,
            status: sub.status === 'active' || sub.status === 'revoked' ? sub.status : 'expired',
            planName: sub.planName,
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
