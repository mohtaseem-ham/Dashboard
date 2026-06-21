// =============================================
// Period comparison helpers — split a dataset into "current" and
// "previous" windows of equal length so KPI cards can show growth/fall.
// =============================================

import type { OrderRow, OrderItemRow } from '@/lib/sheets/types';
import type { DashboardFilters } from '@/lib/filters/apply';

export interface PeriodWindow {
  from: Date;
  to: Date;
}

/**
 * Derive current + previous windows from active filters.
 *
 *  - Explicit date range  → previous = same length immediately before
 *  - Explicit month       → previous = previous calendar month
 *  - Explicit year        → previous = previous calendar year
 *  - No date filters      → fall back to the full data range vs the
 *                            equal-length window immediately before it.
 */
export function deriveWindows(orders: OrderRow[], filters: DashboardFilters): { current?: PeriodWindow; previous?: PeriodWindow } {
  // Explicit range
  if (filters.dateFrom && filters.dateTo) {
    const from = new Date(filters.dateFrom + 'T00:00:00Z');
    const to   = new Date(filters.dateTo + 'T23:59:59Z');
    const ms = to.getTime() - from.getTime();
    return {
      current: { from, to },
      previous: {
        from: new Date(from.getTime() - ms - 86400000),
        to:   new Date(from.getTime() - 86400000),
      },
    };
  }

  // Single month
  if (filters.month) {
    const [y, m] = filters.month.split('-').map(Number);
    if (y && m) {
      const from = new Date(Date.UTC(y, m - 1, 1));
      const to   = new Date(Date.UTC(y, m, 0, 23, 59, 59));
      const pFrom = new Date(Date.UTC(m === 1 ? y - 1 : y, m === 1 ? 11 : m - 2, 1));
      const pTo   = new Date(Date.UTC(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1, 0, 23, 59, 59));
      return { current: { from, to }, previous: { from: pFrom, to: pTo } };
    }
  }

  // Single year
  if (filters.year) {
    const y = Number(filters.year);
    if (y) {
      const from = new Date(Date.UTC(y, 0, 1));
      const to   = new Date(Date.UTC(y, 11, 31, 23, 59, 59));
      const pFrom = new Date(Date.UTC(y - 1, 0, 1));
      const pTo   = new Date(Date.UTC(y - 1, 11, 31, 23, 59, 59));
      return { current: { from, to }, previous: { from: pFrom, to: pTo } };
    }
  }

  // Implicit — derive from the orders dataset itself
  const dates = orders.map((o) => o.purchaseDate).filter((d): d is Date => d != null);
  if (!dates.length) return {};
  const minMs = Math.min(...dates.map((d) => d.getTime()));
  const maxMs = Math.max(...dates.map((d) => d.getTime()));
  const span  = maxMs - minMs;
  const half  = span / 2;
  return {
    current:  { from: new Date(minMs + half),         to: new Date(maxMs) },
    previous: { from: new Date(minMs),                to: new Date(minMs + half - 1) },
  };
}

function inWindow(d: Date | null, w: PeriodWindow | undefined): boolean {
  if (!d || !w) return false;
  return d >= w.from && d <= w.to;
}

export function splitOrdersByWindow(orders: OrderRow[], windows: { current?: PeriodWindow; previous?: PeriodWindow }) {
  const current: OrderRow[] = [];
  const previous: OrderRow[] = [];
  for (const o of orders) {
    if (inWindow(o.purchaseDate, windows.current)) current.push(o);
    if (inWindow(o.purchaseDate, windows.previous)) previous.push(o);
  }
  return { current, previous };
}

export function splitItemsByWindow(items: OrderItemRow[], windows: { current?: PeriodWindow; previous?: PeriodWindow }) {
  const current: OrderItemRow[] = [];
  const previous: OrderItemRow[] = [];
  for (const i of items) {
    if (inWindow(i.purchaseDate, windows.current)) current.push(i);
    if (inWindow(i.purchaseDate, windows.previous)) previous.push(i);
  }
  return { current, previous };
}
