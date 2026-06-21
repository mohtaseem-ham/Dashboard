import { ImageIcon } from 'lucide-react';

interface Props {
  src?: string | null;
  alt?: string;
}

/**
 * Renders a product image if a URL is provided, otherwise a clean placeholder.
 *
 * External image URLs are routed through /api/image-proxy so they:
 *  - Aren't blocked by CDN hot-link protection
 *  - Are same-origin from the browser's POV → render cleanly in PDF/PNG exports
 */
export function ProductImageCell({ src, alt }: Props) {
  const valid = src && /^https?:\/\//i.test(src);
  if (!valid) {
    return (
      <div className="w-10 h-10 rounded-md bg-ink-50 border border-ink-100 flex items-center justify-center text-ink-300">
        <ImageIcon size={16} />
      </div>
    );
  }
  // Route everything through our same-origin proxy.
  // crossOrigin="anonymous" tells the browser to send CORS headers so the
  // response (which has Access-Control-Allow-Origin: *) is treated as clean,
  // making the image usable by html-to-image / canvas.
  const proxied = `/api/image-proxy?url=${encodeURIComponent(src!)}`;
  return (
    <div className="w-10 h-10 rounded-md overflow-hidden bg-ink-50 border border-ink-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={proxied}
        alt={alt || 'product'}
        className="w-full h-full object-cover"
        crossOrigin="anonymous"
        loading="eager"
        decoding="async"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = 'none';
        }}
      />
    </div>
  );
}
