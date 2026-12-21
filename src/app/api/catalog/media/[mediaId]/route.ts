import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { catalogMedia } from '@/db/schema.ts';
import { isTokenAdmin, sanitizeId, verifyBearerRequest } from '@/lib/auth-server.ts';
import { isSupabaseRestConfigured, sbDelete } from '@/lib/supabase-rest.ts';

export const runtime = 'nodejs';

export async function DELETE(
  req: Request,
  context: { params: Promise<{ mediaId: string }> }
) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded || !(await isTokenAdmin(decoded))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { mediaId } = await context.params;
  const safeId = sanitizeId(mediaId, 'media');

  try {
    if (isSupabaseRestConfigured()) {
      await sbDelete('catalog_media', { id: `eq.${safeId}` });
      return NextResponse.json({ ok: true });
    }
    await db.delete(catalogMedia).where(eq(catalogMedia.id, safeId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/catalog/media/[mediaId] error:', error);
    return NextResponse.json({ error: 'Database delete failed.' }, { status: 500 });
  }
}
