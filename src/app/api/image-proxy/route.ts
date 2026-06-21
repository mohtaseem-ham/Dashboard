import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 86400; // 24h

/**
 * GET /api/image-proxy?url=<encoded-image-url>
 *
 * Refetches a remote image server-side and re-serves it with
 *   - same-origin headers (so html-to-image / canvas don't taint)
 *   - 24h public cache
 *
 * Used by ProductImageCell so cross-origin CDN images appear both on the
 * dashboard and in PDF/PNG exports.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const target = url.searchParams.get('url');
  if (!target) return new NextResponse('url missing', { status: 400 });

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return new NextResponse('invalid url', { status: 400 });
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return new NextResponse('protocol not allowed', { status: 400 });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        // Some CDNs reject default fetch User-Agent — pretend to be a browser.
        'User-Agent': 'Mozilla/5.0 (compatible; Ecommerce Dashboard)',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      cache: 'force-cache',
    });
    if (!upstream.ok) {
      return new NextResponse(`upstream ${upstream.status}`, { status: upstream.status });
    }
    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return new NextResponse('not an image', { status: 415 });
    }
    const buf = await upstream.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, immutable',
        'Access-Control-Allow-Origin': '*',
        // CORP header lets the image be used in cross-origin canvases too.
        'Cross-Origin-Resource-Policy': 'cross-origin',
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'fetch failed';
    return new NextResponse(`proxy: ${msg}`, { status: 502 });
  }
}
