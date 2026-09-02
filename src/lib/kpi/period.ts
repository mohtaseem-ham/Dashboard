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

/** Shift a date back by exactly one year, clamping Feb 29 → Feb 28. */
function shiftYear(d: Date): Date {
  const y = d.getUTCFullYear() - 1;
  const m = d.getUTCMonth();
  let day = d.getUTCDate();
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  if (day > lastDay) day = lastDay;
  return new Date(Date.UTC(y, m, day, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()));
}

/**
 * Derive current + previous windows from active filters.
 *
 * Previous window is always **year-over-year** — the same calendar dates one
 * year earlier. Furniture retail is seasonal (weddings, holidays, back-to-
 * school), so comparing Sep 2026 to Aug 2026 is far less meaningful than
 * comparing Sep 2026 to Sep 2025.
 *
 *  - Explicit date range  → previous = same dates, one year earlier
 *  - Explicit month       → previous = same month, one year earlier
 *  - Explicit year        → previous = previous calendar year
 *  - No date filters      → fall back to the second half vs the first half
 *                            of the dataset (period-over-period), since
 *                            there's no meaningful reference date.
 */
export function deriveWindows(orders: OrderRow[], filters: DashboardFilters): { current?: PeriodWindow; previous?: PeriodWindow } {
  // Explicit range → YoY on the same dates
  if (filters.dateFrom && filters.dateTo) {
    const from = new Date(filters.dateFrom + 'T00:00:00Z');
    const to   = new Date(filters.dateTo + 'T23:59:59Z');
    return {
      current:  { from, to },
      previous: { from: shiftYear(from), to: shiftYear(to) },
    };
  }

  // Single month → same month, previous year
  if (filters.month) {
    const [y, m] = filters.month.split('-').map(Number);
    if (y && m) {
      const from  = new Date(Date.UTC(y, m - 1, 1));
      const to    = new Date(Date.UTC(y, m, 0, 23, 59, 59));
      const pFrom = new Date(Date.UTC(y - 1, m - 1, 1));
      const pTo   = new Date(Date.UTC(y - 1, m, 0, 23, 59, 59));
      return { current: { from, to }, previous: { from: pFrom, to: pTo } };
    }
  }

  // Single year → previous calendar year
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

  // Implicit — no reference date, split the dataset in half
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
