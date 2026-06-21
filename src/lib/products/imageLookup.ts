// Client-side product-image lookup. The JSON map (13k SKUs) is fetched once
// from /api/product-images and cached in module-level memory.

type Entry = { name?: string; image?: string };

let cache: Record<string, Entry> | null = null;
let skuLowerIndex: Map<string, Entry> | null = null;
let nameLowerIndex: Map<string, Entry> | null = null;
let loadingPromise: Promise<void> | null = null;

function isHttpUrl(s: string | undefined): s is string {
  return !!s && /^https?:\/\//i.test(s);
}

function buildIndexes(c: Record<string, Entry>) {
  const sku = new Map<string, Entry>();
  const name = new Map<string, Entry>();
  for (const [k, v] of Object.entries(c)) {
    if (!v) continue;
    sku.set(k.trim().toLowerCase(), v);
    if (v.name) name.set(v.name.trim().toLowerCase(), v);
  }
  return { sku, name };
}

export async function loadProductImages(): Promise<void> {
  if (cache) return;
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    try {
      const res = await fetch('/api/product-images', { cache: 'force-cache' });
      const json = await res.json();
      cache = (json?.data ?? {}) as Record<string, Entry>;
      const ix = buildIndexes(cache);
      skuLowerIndex = ix.sku;
      nameLowerIndex = ix.name;
    } catch {
      cache = {};
      skuLowerIndex = new Map();
      nameLowerIndex = new Map();
    }
  })();
  return loadingPromise;
}

/** Strict SKU match — exact key, then case-insensitive. */
export function getProductImage(sku: string | undefined): string | null {
  if (!cache || !sku) return null;
  const trimmed = sku.trim();
  if (!trimmed) return null;
  const hit = cache[trimmed] ?? skuLowerIndex?.get(trimmed.toLowerCase());
  return isHttpUrl(hit?.image) ? hit!.image! : null;
}

/** SKU → name → fallback. Tries both case-insensitive. */
export function findImage(sku?: string, productName?: string): string | null {
  if (!cache) return null;
  const bySku = getProductImage(sku);
  if (bySku) return bySku;
  if (!productName) return null;
  const hit = nameLowerIndex?.get(productName.trim().toLowerCase());
  return isHttpUrl(hit?.image) ? hit!.image! : null;
}

export function isLoaded(): boolean {
  return cache !== null;
}

/**
 * Diagnostic: how many of these SKUs resolved against the catalog?
 * Useful for debugging "no images showing" from the products page.
 */
export function diagnoseHitRate(skus: string[]): { total: number; matched: number; sample: string[] } {
  const sample: string[] = [];
  let matched = 0;
  for (const sku of skus) {
    if (getProductImage(sku)) {
      matched++;
      if (sample.length < 3) sample.push(sku);
    }
  }
  return { total: skus.length, matched, sample };
}
