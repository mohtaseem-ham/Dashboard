'use client';

import { PageShell } from '@/components/ui/PageShell';
import { KpiCard } from '@/components/kpi/KpiCard';
import { Grid, SectionTitle } from '@/components/ui/Section';
import { ChartCard } from '@/components/charts/ChartCard';
import { TrendLineChart } from '@/components/charts/TrendLineChart';
import { CategoryBarChart } from '@/components/charts/CategoryBarChart';
import { DonutChart } from '@/components/charts/DonutChart';
import { FilterBar } from '@/components/filters/FilterBar';
import { useFilteredData } from '@/hooks/useFilteredData';
import { useFilters } from '@/components/filters/FilterContext';
import {
  calcOrderKpis,
  dailySalesTrend,
  monthlySalesTrend,
  salesByPurchasePoint,
  salesBySource,
  salesByCampaign,
  salesByDevice,
  salesByCity,
  salesByPaymentMethod,
  salesByDeliveryMethod,
  salesByCustomerGroup,
  salesByFulfillment,
  salesByDeliveryStatus,
} from '@/lib/kpi/orders';
import { calcProductKpis } from '@/lib/kpi/products';
import { deriveWindows, splitOrdersByWindow, splitItemsByWindow } from '@/lib/kpi/period';
import { formatAEDCurrency, formatNumber, formatPct, calculatePreviousPeriodGrowth } from '@/lib/utils/format';

export default function SalesPage() {
  const filtered = useFilteredData();
  const { filters } = useFilters();
  return (
    <PageShell title="Ecommerce Sales" subtitle="Order-level KPIs from the Order DetailsV2 sheet. Payment-failed orders excluded.">
      <FilterBar fields={[
        'dateRange', 'month', 'year',
        'source', 'campaign', 'device',
        'productCategory', 'city',
        'paymentMethod', 'deliveryStatus', 'deliveryMethod', 'orderFulfillment',
      ]} />

      {filtered && (() => {
        const k = calcOrderKpis(filtered.orders);
        const prod = calcProductKpis(filtered.orderItems);
        const windows = deriveWindows(filtered.ordersForPeriod, filters);
        const { current, previous } = splitOrdersByWindow(filtered.ordersForPeriod, windows);
        const { current: curItems, previous: prvItems } =
          splitItemsByWindow(filtered.orderItemsForPeriod, windows);
        const cur = calcOrderKpis(current);
        const prv = calcOrderKpis(previous);
        const curProd = calcProductKpis(curItems);
        const prvProd = calcProductKpis(prvItems);
        const dSales  = calculatePreviousPeriodGrowth(cur.totalSales, prv.totalSales);
        const dNet    = calculatePreviousPeriodGrowth(cur.netSales, prv.netSales);
        const dOrders = calculatePreviousPeriodGrowth(cur.totalOrders, prv.totalOrders);
        const dAov    = calculatePreviousPeriodGrowth(cur.aov, prv.aov);
        const dRef    = calculatePreviousPeriodGrowth(cur.totalRefunds, prv.totalRefunds);
        const dQty    = calculatePreviousPeriodGrowth(curProd.totalQuantity, prvProd.totalQuantity);
        return (
          <>
            <Grid cols={5}>
              <KpiCard label="Total Sales"  hint="Excl. cancelled & payment-failed" value={formatAEDCurrency(k.netSales)} tone="teal" delta={dNet}  deltaLabel="vs prev year" />
              <KpiCard label="Gross Sales"  hint="Before cancellation deduction" value={formatAEDCurrency(k.totalSales)} delta={dSales} deltaLabel="vs prev year" />
              <KpiCard label="Total Orders" hint="Distinct, incl. cancellations" value={formatNumber(k.totalOrders)}     delta={dOrders} deltaLabel="vs prev year" />
              <KpiCard label="AOV"          hint="Net Sales / Total Orders" value={formatAEDCurrency(k.aov)} delta={dAov} deltaLabel="vs prev year" />
              <KpiCard label="Quantity Sold" value={formatNumber(prod.totalQuantity)} delta={dQty} deltaLabel="vs prev year" />
              <KpiCard label="Cancelled Orders" value={formatNumber(k.cancelledOrders)} tone="danger" goodWhenPositive={false} />
              <KpiCard label="Cancelled Sales"  value={formatAEDCurrency(k.cancelledSales)} tone="danger" goodWhenPositive={false} />
              <KpiCard label="Total Refunds" value={formatAEDCurrency(k.totalRefunds)} tone="danger" delta={dRef} deltaLabel="vs prev year" goodWhenPositive={false} />
              <KpiCard label="Refund %"      value={formatPct(k.refundPct)} tone={k.refundPct > 5 ? 'danger' : k.refundPct > 2 ? 'warn' : 'success'} />
            </Grid>

            <SectionTitle>Sales trend</SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ChartCard title="Daily Sales" subtitle="By purchase date">
                <TrendLineChart data={dailySalesTrend(filtered.orders)} xKey="key"
                  series={[
                    { key: 'sales', label: 'Sales (AED)', type: 'currency' },
                    { key: 'orders', label: 'Orders', type: 'number' },
                  ]} />
              </ChartCard>
              <ChartCard title="Monthly Sales" subtitle="Calendar-ordered">
                <TrendLineChart data={monthlySalesTrend(filtered.orders)} xKey="key" monthMode
                  series={[
                    { key: 'sales', label: 'Sales (AED)', type: 'currency' },
                    { key: 'orders', label: 'Orders', type: 'number' },
                  ]} />
              </ChartCard>
            </div>

            <SectionTitle>Channel breakdowns</SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ChartCard title="Sales by Source" height={320}>
                <CategoryBarChart data={salesBySource(filtered.orders).map((r) => ({ label: r.label, value: r.sales }))} />
              </ChartCard>
              <ChartCard title="Sales by Campaign" height={320}>
                <CategoryBarChart data={salesByCampaign(filtered.orders).map((r) => ({ label: r.label, value: r.sales }))} />
              </ChartCard>
              <ChartCard title="Sales by City" height={320}>
                <CategoryBarChart data={salesByCity(filtered.orders).map((r) => ({ label: r.label, value: r.sales }))} />
              </ChartCard>
              <ChartCard title="Sales by Purchase Point" height={320}>
                <CategoryBarChart data={salesByPurchasePoint(filtered.orders).map((r) => ({ label: r.label, value: r.sales }))} />
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-4">
              <ChartCard title="Sales by Device">
                <DonutChart data={salesByDevice(filtered.orders).map((r) => ({ label: r.label, value: r.sales }))} />
              </ChartCard>
              <ChartCard title="Sales by Payment Method">
                <DonutChart data={salesByPaymentMethod(filtered.orders).map((r) => ({ label: r.label, value: r.sales }))} />
              </ChartCard>
              <ChartCard title="Sales by Delivery Method">
                <DonutChart data={salesByDeliveryMethod(filtered.orders).map((r) => ({ label: r.label, value: r.sales }))} />
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-4">
              <ChartCard title="Sales by Customer Group" height={320}>
                <CategoryBarChart data={salesByCustomerGroup(filtered.orders).map((r) => ({ label: r.label, value: r.sales }))} max={10} />
              </ChartCard>
              <ChartCard title="Fulfillment Status">
                <DonutChart data={salesByFulfillment(filtered.orders).map((r) => ({ label: r.label || 'Unknown', value: r.orders }))} type="number" />
              </ChartCard>
              <ChartCard title="Delivery Status">
                <DonutChart data={salesByDeliveryStatus(filtered.orders).map((r) => ({ label: r.label || 'Unknown', value: r.orders }))} type="number" />
              </ChartCard>
            </div>
          </>
        );
      })()}
    </PageShell>
  );
}
