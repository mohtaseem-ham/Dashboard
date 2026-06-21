// =============================================
// Apply global filters to order, item, chat, and target data.
// All filters are opt-in: empty value = no filter.
// =============================================

import type {
  OrderItemRow,
  OrderRow,
  TargetRow,
  ChatSaleRow,
  TotalChatRow,
  ChatTargetRow,
  MissedChatRow,
} from '@/lib/sheets/types';

export interface DashboardFilters {
  dateFrom?: string;      // YYYY-MM-DD inclusive
  dateTo?: string;        // YYYY-MM-DD inclusive
  month?: string;         // YYYY-MM
  year?: string;          // YYYY
  source?: string;
  campaign?: string;
  device?: string;
  productCategory?: string;
  subCategory1?: string;
  subCategory2?: string;
  purchasePoint?: string;
  city?: string;
  deliveryMethod?: string;
  deliveryStatus?: string;
  paymentMethod?: string;
  customerGroup?: string;
  orderFulfillment?: string;
}

export const emptyFilters: DashboardFilters = {};

function dateInRange(d: Date | null, f: DashboardFilters): boolean {
  if (!f.dateFrom && !f.dateTo && !f.month && !f.year) return true;
  if (!d) return false;
  if (f.year) {
    if (String(d.getUTCFullYear()) !== f.year) return false;
  }
  if (f.month) {
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    if (key !== f.month) return false;
  }
  if (f.dateFrom) {
    const from = new Date(f.dateFrom + 'T00:00:00Z');
    if (d < from) return false;
  }
  if (f.dateTo) {
    const to = new Date(f.dateTo + 'T23:59:59Z');
    if (d > to) return false;
  }
  return true;
}

function strMatch(value: string | undefined, filter: string | undefined): boolean {
  if (!filter) return true;
  return (value ?? '').trim().toLowerCase() === filter.trim().toLowerCase();
}

export function applyToOrders(orders: OrderRow[], f: DashboardFilters): OrderRow[] {
  return orders.filter((o) =>
    dateInRange(o.purchaseDate, f) &&
    strMatch(o.source, f.source) &&
    strMatch(o.campaign, f.campaign) &&
    strMatch(o.device, f.device) &&
    strMatch(o.purchasePoint, f.purchasePoint) &&
    strMatch(o.city, f.city) &&
    strMatch(o.deliveryMethod, f.deliveryMethod) &&
    strMatch(o.deliveryStatus, f.deliveryStatus) &&
    strMatch(o.paymentMethod, f.paymentMethod) &&
    strMatch(o.customerGroup, f.customerGroup) &&
    strMatch(o.orderFulfillment, f.orderFulfillment)
  );
}

export function applyToOrderItems(items: OrderItemRow[], f: DashboardFilters): OrderItemRow[] {
  return items.filter((o) =>
    dateInRange(o.purchaseDate, f) &&
    strMatch(o.source, f.source) &&
    strMatch(o.campaign, f.campaign) &&
    strMatch(o.device, f.device) &&
    strMatch(o.productCategory, f.productCategory) &&
    strMatch(o.subCategory1, f.subCategory1) &&
    strMatch(o.subCategory2, f.subCategory2) &&
    strMatch(o.purchasePoint, f.purchasePoint) &&
    strMatch(o.city, f.city) &&
    strMatch(o.deliveryMethod, f.deliveryMethod) &&
    strMatch(o.deliveryStatus, f.deliveryStatus) &&
    strMatch(o.paymentMethod, f.paymentMethod) &&
    strMatch(o.customerGroup, f.customerGroup) &&
    strMatch(o.orderFulfillment, f.orderFulfillment)
  );
}

/**
 * Test whether a YYYY-MM monthKey falls inside the user's date-range / month / year filters.
 * A row matches if its month overlaps the filter window at all.
 */
function monthlyRowInRange(monthKey: string, f: DashboardFilters): boolean {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) {
    // unparsed month — let it through so we don't silently drop user data
    return true;
  }
  if (f.month && monthKey !== f.month) return false;
  if (f.year && monthKey.slice(0, 4) !== f.year) return false;
  if (f.dateFrom || f.dateTo) {
    // The row represents the whole month. Build [monthStart, monthEnd] and
    // check overlap with [from, to].
    const [yy, mm] = monthKey.split('-').map(Number);
    const monthStart = new Date(Date.UTC(yy, mm - 1, 1));
    const monthEnd = new Date(Date.UTC(yy, mm, 0, 23, 59, 59));
    const from = f.dateFrom ? new Date(f.dateFrom + 'T00:00:00Z') : null;
    const to   = f.dateTo   ? new Date(f.dateTo + 'T23:59:59Z')   : null;
    if (from && monthEnd < from) return false;
    if (to && monthStart > to) return false;
  }
  return true;
}

// Targets and chat data only respect the time-window filters (date / month / year)
// because they don't carry attribution/product columns.
export function applyToTargets(rows: TargetRow[], f: DashboardFilters): TargetRow[] {
  return rows.filter((r) => monthlyRowInRange(r.monthKey, f));
}

export function applyToChatSales(rows: ChatSaleRow[], f: DashboardFilters): ChatSaleRow[] {
  return rows.filter((r) => {
    if (f.month && r.monthKey !== f.month) return false;
    if (f.year && (r.monthKey || '').slice(0, 4) !== f.year) return false;
    if (f.dateFrom || f.dateTo) {
      // Prefer the row date when present; fall back to monthKey overlap so
      // rows missing a parseable Date column aren't silently dropped.
      if (r.date) return dateInRange(r.date, f);
      return monthlyRowInRange(r.monthKey, f);
    }
    return true;
  });
}

export function applyToTotalChats(rows: TotalChatRow[], f: DashboardFilters): TotalChatRow[] {
  return rows.filter((r) => {
    if (f.month && r.monthKey !== f.month) return false;
    if (f.year && (r.monthKey || '').slice(0, 4) !== f.year) return false;
    if (f.dateFrom || f.dateTo) {
      if (r.date) return dateInRange(r.date, f);
      return monthlyRowInRange(r.monthKey, f);
    }
    return true;
  });
}

export function applyToChatTargets(rows: ChatTargetRow[], f: DashboardFilters): ChatTargetRow[] {
  return rows.filter((r) => monthlyRowInRange(r.monthKey, f));
}

export function applyToMissedChats(rows: MissedChatRow[], f: DashboardFilters): MissedChatRow[] {
  return rows.filter((r) => monthlyRowInRange(r.monthKey, f));
}

// ---- distinct value helpers (for populating filter dropdowns) ----

export function distinctValues<T>(rows: T[], pick: (t: T) => string): string[] {
  const set = new Set<string>();
  for (const r of rows) {
    const v = pick(r);
    if (v && v.trim()) set.add(v.trim());
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}
