'use client';

import { PageShell } from '@/components/ui/PageShell';
import { KpiCard } from '@/components/kpi/KpiCard';
import { Grid, SectionTitle } from '@/components/ui/Section';
import { ChartCard } from '@/components/charts/ChartCard';
import { CategoryBarChart } from '@/components/charts/CategoryBarChart';
import { DonutChart } from '@/components/charts/DonutChart';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar } from '@/components/filters/FilterBar';
import { useFilteredData } from '@/hooks/useFilteredData';
import {
  operationsCounts,
  pendingOrders,
  salesByCity,
  salesByDeliveryMethod,
  salesByDeliveryStatus,
  salesByFulfillment,
} from '@/lib/kpi/orders';
import { formatAEDCurrency, formatNumber } from '@/lib/utils/format';

export default function OperationsPage() {
  const filtered = useFilteredData();
  return (
    <PageShell title="Operations & Fulfillment" subtitle="Order status, delivery & pickup performance. Includes payment-failed orders for visibility.">
      <FilterBar fields={['dateRange', 'month', 'year', 'city', 'deliveryMethod', 'deliveryStatus', 'orderFulfillment', 'paymentMethod']} />

      {filtered && (() => {
        const ops = operationsCounts(filtered.ordersAll);
        const fulfilment = salesByFulfillment(filtered.ordersAll);
        const deliveryStatus = salesByDeliveryStatus(filtered.ordersAll);
        const deliveryMethod = salesByDeliveryMethod(filtered.ordersAll);
        const cities = salesByCity(filtered.ordersAll);
        const pending = pendingOrders(filtered.ordersAll);
        return (
          <>
            <Grid cols={6}>
              <KpiCard label="Total Orders"      value={formatNumber(ops.total)} />
              <KpiCard label="Pending Orders"    value={formatNumber(ops.pending)} tone="warn" />
              <KpiCard label="Fulfilled Orders"  value={formatNumber(ops.fulfilled)} tone="success" />
              <KpiCard label="Cancelled Orders"  value={formatNumber(ops.cancelled)} tone="danger" />
              <KpiCard label="Refunded Orders"   value={formatNumber(ops.refunded)} tone="danger" />
              <KpiCard label="Store Pickup Orders" value={formatNumber(ops.storePickup)} tone="teal" />
            </Grid>

            <SectionTitle>Breakdown</SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ChartCard title="Orders by Fulfillment Status">
                <DonutChart data={fulfilment.map((r) => ({ label: r.label || 'Unknown', value: r.orders }))} type="number" />
              </ChartCard>
              <ChartCard title="Orders by Delivery Status">
                <DonutChart data={deliveryStatus.map((r) => ({ label: r.label || 'Unknown', value: r.orders }))} type="number" />
              </ChartCard>
              <ChartCard title="Orders by Delivery Method">
                <CategoryBarChart data={deliveryMethod.map((r) => ({ label: r.label || 'Unknown', value: r.orders }))} type="number" />
              </ChartCard>
              <ChartCard title="Orders by City">
                <CategoryBarChart data={cities.map((r) => ({ label: r.label || 'Unknown', value: r.orders }))} type="number" />
              </ChartCard>
            </div>

            <SectionTitle>Pending orders</SectionTitle>
            <DataTable
              data={pending}
              pageSize={15}
              emptyMessage="No pending orders 🎉"
              columns={[
                { key: 'orderNumber', header: 'Order #', width: '120px' },
                { key: 'purchaseDate', header: 'Date', render: (r) => r.purchaseDate ? r.purchaseDate.toISOString().slice(0, 10) : '—' },
                { key: 'customerName', header: 'Customer' },
                { key: 'city', header: 'City' },
                { key: 'paymentMethod', header: 'Payment' },
                { key: 'deliveryMethod', header: 'Delivery' },
                { key: 'orderFulfillment', header: 'Fulfillment' },
                { key: 'totalSales', header: 'Total', align: 'right', render: (r) => formatAEDCurrency(r.totalSales) },
              ]}
            />
          </>
        );
      })()}
    </PageShell>
  );
}
