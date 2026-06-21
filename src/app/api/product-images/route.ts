import { NextResponse } from 'next/server';
import lookup from '@/data/product-images.json';

export const dynamic = 'force-static';
export const revalidate = 86400; // 24h — image catalog is fairly stable

/**
 * GET /api/product-images
 * Returns the SKU → { name?, image? } map.
 * Cached at the edge for 24h.
 */
export async function GET() {
  return NextResponse.json(
    { ok: true, data: lookup },
    { headers: { 'Cache-Control': 'public, max-age=3600' } }
  );
}
