'use client';

import { useEffect, useState } from 'react';
import { PageShell } from '@/components/ui/PageShell';
import { KpiCard } from '@/components/kpi/KpiCard';
import { Grid, SectionTitle } from '@/components/ui/Section';
import { ChartCard } from '@/components/charts/ChartCard';
import { CategoryBarChart } from '@/components/charts/CategoryBarChart';
import { DataTable } from '@/components/tables/DataTable';
import { ProductImageCell } from '@/components/tables/ProductImageCell';
import { FilterBar } from '@/components/filters/FilterBar';
import { useFilteredData } from '@/hooks/useFilteredData';
import {
  calcProductKpis,
  productByProductName,
  productByBrand,
  productByCategory,
  productBySubCat1,
  productBySubCat2,
  productBySku,
} from '@/lib/kpi/products';
import { loadProductImages, isLoaded, diagnoseHitRate } from '@/lib/products/imageLookup';
import { formatAEDCurrency, formatNumber, formatPct, sumBy, safeDivide } from '@/lib/utils/format';

export default function ProductsPage() {
  const filtered = useFilteredData();
  const [imagesReady, setImagesReady] = useState(isLoaded());

  useEffect(() => {
    if (!imagesReady) {
      loadProductImages().then(() => setImagesReady(true));
    }
  }, [imagesReady]);

  return (
    <PageShell title="Products & Categories" subtitle="Item-level performance from Order Details Dump. Payment-failed orders excluded.">
      <FilterBar fields={[
        'dateRange', 'month', 'year',
        'productCategory', 'subCategory1', 'subCategory2',
        'source', 'campaign', 'device', 'city',
      ]} />

      {filtered && (() => {
        // Recompute breakdowns once images are loaded so the rows pick up the URL lookup.
        void imagesReady;
        const k = calcProductKpis(filtered.orderItems);
        // Override Total Product Sales with the canonical order-level Total Sales
        // so this KPI matches the figure shown on Executive Summary / Sales pages.
        const totalProductSales = sumBy(filtered.orders, (o) => o.totalSales);
        const averageSellingPrice = safeDivide(totalProductSales, k.totalQuantity);
        const byName = productByProductName(filtered.orderItems);
        const byBrand = productByBrand(filtered.orderItems);
        const byCategory = productByCategory(filtered.orderItems);
        const bySc1 = productBySubCat1(filtered.orderItems);
        const bySc2 = productBySubCat2(filtered.orderItems);
        const bySku = productBySku(filtered.orderItems);
        const topByQty = [...byName].sort((a, b) => b.quantity - a.quantity);

        // Diagnose how many SKUs from the order data resolve to images.
        const hitInfo = imagesReady
          ? diagnoseHitRate(bySku.slice(0, 200).map((r) => r.label))
          : null;

        return (
          <>
            <Grid cols={4}>
              <KpiCard label="Total Product Sales" hint="Order DetailsV2 · Total Sales" value={formatAEDCurrency(totalProductSales)} tone="teal" />
              <KpiCard label="Total Quantity Sold" value={formatNumber(k.totalQuantity)} />
              <KpiCard label="Total SKUs Sold"     value={formatNumber(k.totalSkus)} />
              <KpiCard label="Average Selling Price" hint="Total Sales / Quantity" value={formatAEDCurrency(averageSellingPrice)} />
              <KpiCard label="Top Selling Product" value={<span className="text-base font-semibold truncate block max-w-full" title={k.topProduct}>{k.topProduct}</span>} />
              <KpiCard label="Top Selling Brand"    value={<span className="text-base font-semibold">{k.topBrand}</span>} />
              <KpiCard label="Top Selling Category" value={<span className="text-base font-semibold">{k.topCategory}</span>} />
            </Grid>

            <SectionTitle>Top selling</SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ChartCard title="Top products by sales" height={340}>
                <CategoryBarChart data={byName.slice(0, 10).map((r) => ({ label: r.label, value: r.sales }))} colorBy="sequential" />
              </ChartCard>
              <ChartCard title="Top products by quantity" height={340}>
                <CategoryBarChart data={topByQty.slice(0, 10).map((r) => ({ label: r.label, value: r.quantity }))} type="number" colorBy="sequential" />
              </ChartCard>
              <ChartCard title="Top brands by sales" height={340}>
                <CategoryBarChart data={byBrand.slice(0, 10).map((r) => ({ label: r.label, value: r.sales }))} />
              </ChartCard>
              <ChartCard title="Category sales" height={340}>
                <CategoryBarChart data={byCategory.slice(0, 10).map((r) => ({ label: r.label, value: r.sales }))} />
              </ChartCard>
              <ChartCard title="Sub Category 1 sales" height={340}>
                <CategoryBarChart data={bySc1.slice(0, 10).map((r) => ({ label: r.label, value: r.sales }))} />
              </ChartCard>
              <ChartCard title="Sub Category 2 sales" height={340}>
                <CategoryBarChart data={bySc2.slice(0, 10).map((r) => ({ label: r.label, value: r.sales }))} />
              </ChartCard>
            </div>

            <SectionTitle>SKU-wise performance</SectionTitle>
            {hitInfo && hitInfo.matched < hitInfo.total * 0.5 && (
              <div className="mb-3 rounded-md bg-warn-50 border border-warn-500/30 px-3 py-2 text-xs text-warn-700">
                Only {hitInfo.matched} of the top {hitInfo.total} SKUs matched a product image — your <code>Order Details Dump</code> SKUs likely don&apos;t use the same format as the product export CSV. Refresh the catalog with <code>node scripts/build-product-images.mjs &lt;new-csv&gt;</code> if the catalog has changed.
              </div>
            )}
            <DataTable
              data={bySku.slice(0, 500)}
              pageSize={15}
              columns={[
                { key: 'image', header: '', width: '60px', sortable: false,
                  render: (r) => <ProductImageCell src={r.image} alt={r.label} /> },
                { key: 'label', header: 'SKU', width: '200px' },
                { key: 'quantity', header: 'Qty', align: 'right', render: (r) => formatNumber(r.quantity) },
                { key: 'sales', header: 'Sales', align: 'right', render: (r) => formatAEDCurrency(r.sales) },
                { key: 'share', header: 'Share', align: 'right', render: (r) => formatPct(r.share) },
              ]}
            />

            <SectionTitle>Product-wise performance</SectionTitle>
            <DataTable
              data={byName.slice(0, 500)}
              pageSize={15}
              columns={[
                { key: 'image', header: '', width: '60px', sortable: false,
                  render: (r) => <ProductImageCell src={r.image} alt={r.label} /> },
                { key: 'label', header: 'Product' },
                { key: 'quantity', header: 'Qty', align: 'right', render: (r) => formatNumber(r.quantity) },
                { key: 'sales', header: 'Sales', align: 'right', render: (r) => formatAEDCurrency(r.sales) },
                { key: 'share', header: 'Share', align: 'right', render: (r) => formatPct(r.share) },
              ]}
            />
          </>
        );
      })()}
    </PageShell>
  );
}
