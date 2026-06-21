// Item-level KPIs (use Order Details Dump)
import type { OrderItemRow } from '@/lib/sheets/types';
import { sumBy, distinctCount, safeDivide } from '@/lib/utils/format';
import { findImage } from '@/lib/products/imageLookup';

export interface ProductKpis {
  totalQuantity: number;
  totalProductSales: number;
  totalSkus: number;
  topProduct: string;
  topBrand: string;
  topCategory: string;
  averageSellingPrice: number;
}

export interface ProductBreakdown {
  label: string;
  sales: number;
  quantity: number;
  share: number;
  /** First non-empty image URL found across rows in this bucket. */
  image?: string | null;
}

/**
 * Per-bucket image: pulled from the bundled product-export CSV.
 * For SKU buckets we lookup by sku directly; for product-name buckets we
 * try the first row's sku, then fall back to a name lookup.
 */
function aggregateBy(
  items: OrderItemRow[],
  pick: (r: OrderItemRow) => string,
  imageBySku = true,
): ProductBreakdown[] {
  const m = new Map<string, { sales: number; qty: number; sampleSku: string; sampleName: string }>();
  for (const r of items) {
    const k = (pick(r) || 'Unknown').trim() || 'Unknown';
    const cur = m.get(k) ?? { sales: 0, qty: 0, sampleSku: r.sku, sampleName: r.productName };
    cur.sales += r.amount || 0;
    cur.qty += r.quantity || 0;
    m.set(k, cur);
  }
  const total = Array.from(m.values()).reduce((a, b) => a + b.sales, 0) || 1;
  return Array.from(m.entries())
    .map(([label, v]) => ({
      label,
      sales: v.sales,
      quantity: v.qty,
      share: (v.sales / total) * 100,
      image: imageBySku
        ? findImage(label, v.sampleName)   // SKU bucket: try label as SKU
        : findImage(v.sampleSku, label),   // Name bucket: try sample SKU, fallback to name
    }))
    .sort((a, b) => b.sales - a.sales);
}

export const productByProductName = (i: OrderItemRow[]) => aggregateBy(i, (r) => r.productName, false);
export const productByBrand       = (i: OrderItemRow[]) => aggregateBy(i, (r) => r.brand, false);
export const productByCategory    = (i: OrderItemRow[]) => aggregateBy(i, (r) => r.productCategory, false);
export const productBySubCat1     = (i: OrderItemRow[]) => aggregateBy(i, (r) => r.subCategory1, false);
export const productBySubCat2     = (i: OrderItemRow[]) => aggregateBy(i, (r) => r.subCategory2, false);
export const productBySku         = (i: OrderItemRow[]) => aggregateBy(i, (r) => r.sku, true);

export function calcProductKpis(items: OrderItemRow[]): ProductKpis {
  const totalQuantity = sumBy(items, (r) => r.quantity);
  const totalProductSales = sumBy(items, (r) => r.amount);
  const totalSkus = distinctCount(items, (r) => r.sku);
  const topByName = productByProductName(items)[0]?.label || '—';
  const topBrand = productByBrand(items)[0]?.label || '—';
  const topCategory = productByCategory(items)[0]?.label || '—';
  return {
    totalQuantity,
    totalProductSales,
    totalSkus,
    topProduct: topByName,
    topBrand,
    topCategory,
    averageSellingPrice: safeDivide(totalProductSales, totalQuantity),
  };
}
