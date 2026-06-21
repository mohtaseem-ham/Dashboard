// Order-level KPIs (use Order DetailsV2)
import type { OrderRow } from '@/lib/sheets/types';
import {
  sumBy,
  distinctCount,
  calculatePercentage,
  groupByDate,
  groupByMonth,
  safeDivide,
} from '@/lib/utils/format';
import { isCancelledOrder } from '@/lib/filters/paymentStatus';

export interface OrderKpis {
  totalSales: number;        // Gross sales — incl. cancellations, excl. payment-failed
  totalRefunds: number;
  netSales: number;          // Total Sales − Cancelled Sales
  cancelledOrders: number;   // count of distinct cancelled orders
  cancelledSales: number;    // sum of Total Sales for cancelled orders
  totalOrders: number;       // distinct, incl. cancellations
  totalCustomers: number;
  aov: number;               // Net Sales / Net Orders (excl. cancellations)
  refundPct: number;
}

export function calcOrderKpis(orders: OrderRow[]): OrderKpis {
  const totalSales = sumBy(orders, (o) => o.totalSales);
  const totalRefunds = sumBy(orders, (o) => o.totalRefunded);
  const totalOrders = distinctCount(orders, (o) => o.orderNumber);
  const totalCustomers = distinctCount(orders, (o) => o.customerEmail || o.customerName);

  // Cancellations — bucket strictly by Order Fulfillment status containing "cancel".
  const cancelled = orders.filter((o) => isCancelledOrder(o));
  const cancelledOrders = distinctCount(cancelled, (o) => o.orderNumber);
  const cancelledSales = sumBy(cancelled, (o) => o.totalSales);

  const netSales = totalSales - cancelledSales;
  const netOrders = Math.max(0, totalOrders - cancelledOrders);

  return {
    totalSales,
    totalRefunds,
    netSales,
    cancelledOrders,
    cancelledSales,
    totalOrders,
    totalCustomers,
    aov: safeDivide(netSales, netOrders),
    refundPct: calculatePercentage(totalRefunds, totalSales),
  };
}

// ---- Time-series ----

export interface TimePoint {
  key: string;
  label: string;
  sales: number;
  orders: number;
  refunds: number;
}

export function dailySalesTrend(orders: OrderRow[]): TimePoint[] {
  const grouped = groupByDate(orders, (o) => o.purchaseDate);
  const points: TimePoint[] = [];
  for (const [key, rows] of grouped) {
    points.push({
      key,
      label: key,
      sales: sumBy(rows, (r) => r.totalSales),
      orders: distinctCount(rows, (r) => r.orderNumber),
      refunds: sumBy(rows, (r) => r.totalRefunded),
    });
  }
  return points.sort((a, b) => a.key.localeCompare(b.key));
}

export function monthlySalesTrend(orders: OrderRow[]): TimePoint[] {
  const grouped = groupByMonth(orders, (o) => o.purchaseDate);
  const points: TimePoint[] = [];
  for (const [key, rows] of grouped) {
    points.push({
      key,
      label: key,
      sales: sumBy(rows, (r) => r.totalSales),
      orders: distinctCount(rows, (r) => r.orderNumber),
      refunds: sumBy(rows, (r) => r.totalRefunded),
    });
  }
  return points.sort((a, b) => a.key.localeCompare(b.key));
}

// ---- Breakdowns ----

export interface Breakdown {
  label: string;
  sales: number;
  orders: number;
  share: number;
}

function genericBreakdown(orders: OrderRow[], pick: (o: OrderRow) => string): Breakdown[] {
  const m = new Map<string, { sales: number; orderSet: Set<string> }>();
  for (const o of orders) {
    const k = (pick(o) || 'Unknown').trim() || 'Unknown';
    const cur = m.get(k) ?? { sales: 0, orderSet: new Set<string>() };
    cur.sales += o.totalSales || 0;
    if (o.orderNumber) cur.orderSet.add(o.orderNumber);
    m.set(k, cur);
  }
  const total = Array.from(m.values()).reduce((a, b) => a + b.sales, 0) || 1;
  return Array.from(m.entries())
    .map(([label, v]) => ({ label, sales: v.sales, orders: v.orderSet.size, share: (v.sales / total) * 100 }))
    .sort((a, b) => b.sales - a.sales);
}

export const salesByPurchasePoint = (o: OrderRow[]) => genericBreakdown(o, (r) => r.purchasePoint);
export const salesBySource = (o: OrderRow[]) => genericBreakdown(o, (r) => r.source || 'Direct');
export const salesByCampaign = (o: OrderRow[]) => genericBreakdown(o, (r) => r.campaign || 'No campaign');
export const salesByDevice = (o: OrderRow[]) => genericBreakdown(o, (r) => r.device || 'Unknown');
export const salesByCity = (o: OrderRow[]) => genericBreakdown(o, (r) => r.city);
export const salesByPaymentMethod = (o: OrderRow[]) => genericBreakdown(o, (r) => r.paymentMethod);
export const salesByDeliveryMethod = (o: OrderRow[]) => genericBreakdown(o, (r) => r.deliveryMethod);
export const salesByCustomerGroup = (o: OrderRow[]) => genericBreakdown(o, (r) => r.customerGroup);
export const salesByFulfillment = (o: OrderRow[]) => genericBreakdown(o, (r) => r.orderFulfillment);
export const salesByDeliveryStatus = (o: OrderRow[]) => genericBreakdown(o, (r) => r.deliveryStatus);

// ---- Operations buckets ----
export interface OperationsCounts {
  total: number;
  pending: number;
  fulfilled: number;
  cancelled: number;
  refunded: number;
  storePickup: number;
}

const matches = (val: string, kw: string[]) => kw.some((k) => val.toLowerCase().includes(k));

export function operationsCounts(orders: OrderRow[]): OperationsCounts {
  let pending = 0, fulfilled = 0, cancelled = 0, refunded = 0, storePickup = 0;
  for (const o of orders) {
    const ful = (o.orderFulfillment || '').toLowerCase();
    const del = (o.deliveryStatus || '').toLowerCase();
    const dm = (o.deliveryMethod || '').toLowerCase();
    if (matches(ful, ['pending', 'processing', 'open', 'new'])) pending++;
    if (matches(ful, ['complete', 'fulfilled', 'delivered'])) fulfilled++;
    if (isCancelledOrder(o)) cancelled++;
    if ((o.totalRefunded || 0) > 0 || matches(ful, ['refund'])) refunded++;
    if (matches(dm, ['pickup', 'store pickup', 'collect'])) storePickup++;
  }
  return { total: orders.length, pending, fulfilled, cancelled, refunded, storePickup };
}

export function pendingOrders(orders: OrderRow[]): OrderRow[] {
  return orders.filter((o) => matches((o.orderFulfillment || '').toLowerCase(), ['pending', 'processing', 'open', 'new']));
}
