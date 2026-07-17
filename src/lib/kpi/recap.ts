// =============================================
// Recap helpers — records/milestones for newsletter-style summaries.
// All functions treat cancellations as removed so numbers can be quoted safely.
// =============================================

import type { OrderRow, OrderItemRow, ChatSaleRow } from '@/lib/sheets/types';
import { isCancelledOrder } from '@/lib/filters/paymentStatus';

export interface DateRecord { date: string; sales: number; orders: number; }
export interface WeekRecord { weekStart: string; weekEnd: string; sales: number; orders: number; }
export interface MonthRecord { monthKey: string; sales: number; orders: number; }
export interface RankRow { label: string; sales: number; orders: number; }
export interface ProductRank { label: string; qty: number; revenue: number; }
export interface OrderRecord {
  orderNumber: string;
  customer: string;
  date: string;
  sales: number;
  city: string;
  paymentMethod: string;
}
export interface ChatRecord { date: string; sales: number; contacts: number; }

const isoDate = (d: Date): string => d.toISOString().slice(0, 10);
const monthKeyOf = (d: Date): string =>
  `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

const notCancelled = (orders: OrderRow[]): OrderRow[] =>
  orders.filter((o) => !isCancelledOrder(o));

// ─── Date filter helpers (exported for the page) ─────────────────────────────
export function filterOrdersInRange(orders: OrderRow[], from: Date, to: Date): OrderRow[] {
  return orders.filter((o) => o.purchaseDate && o.purchaseDate >= from && o.purchaseDate <= to);
}
export function filterItemsInRange(items: OrderItemRow[], from: Date, to: Date): OrderItemRow[] {
  return items.filter((i) => i.purchaseDate && i.purchaseDate >= from && i.purchaseDate <= to);
}
export function filterChatsInRange(chats: ChatSaleRow[], from: Date, to: Date): ChatSaleRow[] {
  return chats.filter((c) => c.date && c.date >= from && c.date <= to);
}

// ─── Records ────────────────────────────────────────────────────────────────
export function bestSalesDay(orders: OrderRow[]): DateRecord | null {
  const clean = notCancelled(orders);
  const bucket = new Map<string, { sales: number; orders: number }>();
  for (const o of clean) {
    if (!o.purchaseDate) continue;
    const k = isoDate(o.purchaseDate);
    const cur = bucket.get(k) ?? { sales: 0, orders: 0 };
    cur.sales += o.totalSales;
    cur.orders += 1;
    bucket.set(k, cur);
  }
  let best: DateRecord | null = null;
  for (const [date, v] of bucket) {
    if (!best || v.sales > best.sales) best = { date, sales: v.sales, orders: v.orders };
  }
  return best;
}

export function bestOrdersDay(orders: OrderRow[]): DateRecord | null {
  const clean = notCancelled(orders);
  const bucket = new Map<string, { sales: number; orders: number }>();
  for (const o of clean) {
    if (!o.purchaseDate) continue;
    const k = isoDate(o.purchaseDate);
    const cur = bucket.get(k) ?? { sales: 0, orders: 0 };
    cur.sales += o.totalSales;
    cur.orders += 1;
    bucket.set(k, cur);
  }
  let best: DateRecord | null = null;
  for (const [date, v] of bucket) {
    if (!best || v.orders > best.orders) best = { date, sales: v.sales, orders: v.orders };
  }
  return best;
}

// ISO week (Monday–Sunday)
function isoWeekOf(d: Date): { key: string; endKey: string } {
  const day = d.getUTCDay();
  const diff = (day === 0 ? -6 : 1) - day;
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diff));
  const sunday = new Date(Date.UTC(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate() + 6));
  return { key: isoDate(monday), endKey: isoDate(sunday) };
}

export function bestWeek(orders: OrderRow[]): WeekRecord | null {
  const clean = notCancelled(orders);
  const bucket = new Map<string, { sales: number; orders: number; end: string }>();
  for (const o of clean) {
    if (!o.purchaseDate) continue;
    const { key, endKey } = isoWeekOf(o.purchaseDate);
    const cur = bucket.get(key) ?? { sales: 0, orders: 0, end: endKey };
    cur.sales += o.totalSales;
    cur.orders += 1;
    bucket.set(key, cur);
  }
  let best: WeekRecord | null = null;
  for (const [k, v] of bucket) {
    if (!best || v.sales > best.sales) {
      best = { weekStart: k, weekEnd: v.end, sales: v.sales, orders: v.orders };
    }
  }
  return best;
}

export function bestMonth(orders: OrderRow[]): MonthRecord | null {
  const clean = notCancelled(orders);
  const bucket = new Map<string, { sales: number; orders: number }>();
  for (const o of clean) {
    if (!o.purchaseDate) continue;
    const k = monthKeyOf(o.purchaseDate);
    const cur = bucket.get(k) ?? { sales: 0, orders: 0 };
    cur.sales += o.totalSales;
    cur.orders += 1;
    bucket.set(k, cur);
  }
  let best: MonthRecord | null = null;
  for (const [monthKey, v] of bucket) {
    if (!best || v.sales > best.sales) best = { monthKey, sales: v.sales, orders: v.orders };
  }
  return best;
}

export function biggestOrder(orders: OrderRow[]): OrderRecord | null {
  const clean = notCancelled(orders);
  let biggest: OrderRow | null = null;
  for (const o of clean) if (!biggest || o.totalSales > biggest.totalSales) biggest = o;
  if (!biggest) return null;
  return {
    orderNumber: biggest.orderNumber,
    customer: biggest.customerName || biggest.shipToName || biggest.billToName || 'Guest',
    date: biggest.purchaseDate ? isoDate(biggest.purchaseDate) : '—',
    sales: biggest.totalSales,
    city: biggest.city || '—',
    paymentMethod: biggest.paymentMethod || '—',
  };
}

// ─── Top-N rankings ─────────────────────────────────────────────────────────
function rankBy(orders: OrderRow[], pick: (o: OrderRow) => string, limit: number): RankRow[] {
  const bucket = new Map<string, { sales: number; orderSet: Set<string> }>();
  for (const o of orders) {
    const raw = pick(o);
    const label = (raw || '').trim() || 'Unknown';
    const cur = bucket.get(label) ?? { sales: 0, orderSet: new Set<string>() };
    cur.sales += o.totalSales;
    cur.orderSet.add(o.orderNumber);
    bucket.set(label, cur);
  }
  return Array.from(bucket.entries())
    .map(([label, v]) => ({ label, sales: v.sales, orders: v.orderSet.size }))
    .sort((a, b) => b.sales - a.sales)
    .slice(0, limit);
}

export function topCustomers(orders: OrderRow[], limit = 5): RankRow[] {
  return rankBy(notCancelled(orders), (o) => o.customerName || o.shipToName || o.customerEmail || 'Guest', limit);
}
export function topCities(orders: OrderRow[], limit = 5): RankRow[] {
  return rankBy(notCancelled(orders), (o) => o.city, limit);
}
export function topSources(orders: OrderRow[], limit = 5): RankRow[] {
  return rankBy(notCancelled(orders), (o) => o.source || '', limit);
}
export function topPaymentMethods(orders: OrderRow[], limit = 5): RankRow[] {
  return rankBy(notCancelled(orders), (o) => o.paymentMethod, limit);
}

export function topProducts(items: OrderItemRow[], limit = 5): ProductRank[] {
  const bucket = new Map<string, { qty: number; revenue: number }>();
  for (const it of items) {
    const label = (it.productName || it.sku || 'Unknown').trim() || 'Unknown';
    const cur = bucket.get(label) ?? { qty: 0, revenue: 0 };
    cur.qty += it.quantity;
    cur.revenue += it.amount;
    bucket.set(label, cur);
  }
  return Array.from(bucket.entries())
    .map(([label, v]) => ({ label, qty: v.qty, revenue: v.revenue }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}

export function topCategories(items: OrderItemRow[], limit = 5): ProductRank[] {
  const bucket = new Map<string, { qty: number; revenue: number }>();
  for (const it of items) {
    const label = (it.productCategory || 'Unknown').trim() || 'Unknown';
    const cur = bucket.get(label) ?? { qty: 0, revenue: 0 };
    cur.qty += it.quantity;
    cur.revenue += it.amount;
    bucket.set(label, cur);
  }
  return Array.from(bucket.entries())
    .map(([label, v]) => ({ label, qty: v.qty, revenue: v.revenue }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}

// ─── Chat records ───────────────────────────────────────────────────────────
export function bestChatDay(chats: ChatSaleRow[]): ChatRecord | null {
  const bucket = new Map<string, { sales: number; contacts: number }>();
  for (const c of chats) {
    if (!c.date) continue;
    const k = isoDate(c.date);
    const cur = bucket.get(k) ?? { sales: 0, contacts: 0 };
    cur.sales += c.value || 0;
    cur.contacts += 1;
    bucket.set(k, cur);
  }
  let best: ChatRecord | null = null;
  for (const [date, v] of bucket) {
    if (!best || v.sales > best.sales) best = { date, sales: v.sales, contacts: v.contacts };
  }
  return best;
}

// ─── Quarter helpers ────────────────────────────────────────────────────────
export function quarterRange(year: number, quarter: 1 | 2 | 3 | 4): { from: Date; to: Date } {
  const startMonth = (quarter - 1) * 3;
  const from = new Date(Date.UTC(year, startMonth, 1, 0, 0, 0));
  const to = new Date(Date.UTC(year, startMonth + 3, 0, 23, 59, 59));
  return { from, to };
}

export function currentQuarter(now = new Date()): { year: number; quarter: 1 | 2 | 3 | 4 } {
  const q = (Math.floor(now.getMonth() / 3) + 1) as 1 | 2 | 3 | 4;
  return { year: now.getFullYear(), quarter: q };
}

export function previousQuarter(year: number, quarter: 1 | 2 | 3 | 4): { year: number; quarter: 1 | 2 | 3 | 4 } {
  if (quarter === 1) return { year: year - 1, quarter: 4 };
  return { year, quarter: (quarter - 1) as 1 | 2 | 3 | 4 };
}
