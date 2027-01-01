// =============================================
// Tab-by-tab parsers: take a 2-D array of cells (row 0 = headers)
// and yield typed rows. Header lookup is normalized (case + spaces).
// =============================================

import {
  parseNumber,
  parseCurrency,
  parseDate,
  detectDateFormat,
  normalizeText,
  monthLabelToKey,
} from '@/lib/utils/format';
import type {
  OrderItemRow,
  OrderRow,
  TargetRow,
  ChatSaleRow,
  TotalChatRow,
  ChatTargetRow,
  MissedChatRow,
} from './types';

type Cell = string | number | null | undefined;
type Grid = Cell[][];

const MONTH_INDEX_BY_PREFIX: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function headerKey(s: unknown): string {
  return String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function indexHeaders(headerRow: Cell[]): Map<string, number> {
  const idx = new Map<string, number>();
  headerRow.forEach((h, i) => {
    const k = headerKey(h);
    if (k && !idx.has(k)) idx.set(k, i);
  });
  return idx;
}

function cell(row: Cell[], idx: Map<string, number>, ...names: string[]): Cell {
  for (const n of names) {
    const i = idx.get(headerKey(n));
    if (i != null && i < row.length) return row[i];
  }
  return '';
}

function isRowEmpty(row: Cell[]): boolean {
  return row.every((c) => c == null || String(c).trim() === '');
}

// ----------------------------------------------------------------
// Order Details Dump  (item/SKU level)
// ----------------------------------------------------------------
export function parseOrderItems(grid: Grid): OrderItemRow[] {
  if (!grid || grid.length < 2) return [];
  const idx = indexHeaders(grid[0]);
  const dateIdx = idx.get('purchase date') ?? -1;
  const dateFmt = dateIdx >= 0
    ? detectDateFormat(grid.slice(1).map((r) => r[dateIdx]))
    : 'MDY';
  const rows: OrderItemRow[] = [];
  for (let i = 1; i < grid.length; i++) {
    const row = grid[i];
    if (!row || isRowEmpty(row)) continue;
    const orderNumber = normalizeText(cell(row, idx, 'Order Number', 'Order #'));
    if (!orderNumber) continue;
    rows.push({
      orderNumber,
      uniqueOrder: normalizeText(cell(row, idx, 'Unique Order')),
      sku: normalizeText(cell(row, idx, 'SKU')),
      brand: normalizeText(cell(row, idx, 'Brand')),
      productName: normalizeText(cell(row, idx, 'Product Name')),
      quantity: parseNumber(cell(row, idx, 'Quantity', 'Qty')),
      amount: parseCurrency(cell(row, idx, 'Amount')),
      source: normalizeText(cell(row, idx, 'Source')),
      campaign: normalizeText(cell(row, idx, 'Campaign')),
      device: normalizeText(cell(row, idx, 'Device')),
      productCategory: normalizeText(cell(row, idx, 'Product Category')),
      subCategory1: normalizeText(cell(row, idx, 'Sub Category 1')),
      subCategory2: normalizeText(cell(row, idx, 'Sub Category 2')),
      purchasePoint: normalizeText(cell(row, idx, 'Purchase Point')),
      purchaseDate: parseDate(cell(row, idx, 'Purchase Date'), dateFmt),
      billToName: normalizeText(cell(row, idx, 'Bill-to Name')),
      shipToName: normalizeText(cell(row, idx, 'Ship-to Name')),
      amountPaidPayable: parseCurrency(cell(row, idx, 'Amount Paid/Payable')),
      finalPayment: parseCurrency(cell(row, idx, 'Final Payment')),
      deliveryMethod: normalizeText(cell(row, idx, 'Delivery Method')),
      orderFulfillment: normalizeText(cell(row, idx, 'Order Fulfillment')),
      deliveryStatus: normalizeText(cell(row, idx, 'Delivery Status')),
      city: normalizeText(cell(row, idx, 'City')),
      customerEmail: normalizeText(cell(row, idx, 'Customer Email')),
      customerGroup: normalizeText(cell(row, idx, 'Customer Group')),
      paymentMethod: normalizeText(cell(row, idx, 'Payment Method')),
      couponCode: normalizeText(cell(row, idx, 'Coupon Code')),
    });
  }
  return rows;
}

// ----------------------------------------------------------------
// Order DetailsV2 (order level)  — distinct on Order Number
// ----------------------------------------------------------------
export function parseOrders(grid: Grid): OrderRow[] {
  if (!grid || grid.length < 2) return [];
  const idx = indexHeaders(grid[0]);
  const dateIdx = idx.get('purchase date') ?? -1;
  const dateFmt = dateIdx >= 0
    ? detectDateFormat(grid.slice(1).map((r) => r[dateIdx]))
    : 'MDY';
  const seen = new Set<string>();
  const rows: OrderRow[] = [];
  for (let i = 1; i < grid.length; i++) {
    const row = grid[i];
    if (!row || isRowEmpty(row)) continue;
    const orderNumber = normalizeText(cell(row, idx, 'Order Number'));
    if (!orderNumber || seen.has(orderNumber)) continue;
    seen.add(orderNumber);
    rows.push({
      orderNumber,
      purchasePoint: normalizeText(cell(row, idx, 'Purchase Point')),
      purchaseDate: parseDate(cell(row, idx, 'Purchase Date'), dateFmt),
      billToName: normalizeText(cell(row, idx, 'Bill-to Name')),
      shipToName: normalizeText(cell(row, idx, 'Ship-to Name')),
      totalSales: parseCurrency(cell(row, idx, 'Total Sales')),
      amountPaidPayable: parseCurrency(cell(row, idx, 'Amount Paid/Payable')),
      orderFulfillment: normalizeText(cell(row, idx, 'Order Fulfillment')),
      customerEmail: normalizeText(cell(row, idx, 'Customer Email')),
      customerGroup: normalizeText(cell(row, idx, 'Customer Group')),
      subtotal: parseCurrency(cell(row, idx, 'Subtotal')),
      shippingHandling: parseCurrency(cell(row, idx, 'Shipping and Handling')),
      customerName: normalizeText(cell(row, idx, 'Customer Name')),
      paymentMethod: normalizeText(cell(row, idx, 'Payment Method')),
      totalRefunded: parseCurrency(cell(row, idx, 'Total Refunded')),
      allocatedSources: normalizeText(cell(row, idx, 'Allocated Sources')),
      pickupLocationCode: normalizeText(cell(row, idx, 'Pickup Location Code')),
      giftWrap: normalizeText(cell(row, idx, 'Gift Wrap')),
      phone: normalizeText(cell(row, idx, 'Phone')),
      storeCredit: parseCurrency(cell(row, idx, 'Store Credit')),
      discountAmount: parseCurrency(cell(row, idx, 'Discount Amount')),
      couponCode: normalizeText(cell(row, idx, 'Coupon Code')),
      city: normalizeText(cell(row, idx, 'City')),
      deliveryStatus: normalizeText(cell(row, idx, 'Delivery Status')),
      deliveryMethod: normalizeText(cell(row, idx, 'Delivery Method')),
    });
  }
  return rows;
}

/** Enrich order-level rows with source/campaign/device from item-level dump. */
export function enrichOrdersWithAttribution(orders: OrderRow[], items: OrderItemRow[]): OrderRow[] {
  if (!items.length) return orders;
  const byOrder = new Map<string, OrderItemRow>();
  for (const it of items) {
    if (!byOrder.has(it.orderNumber) && (it.source || it.campaign || it.device)) {
      byOrder.set(it.orderNumber, it);
    }
  }
  return orders.map((o) => {
    const it = byOrder.get(o.orderNumber);
    if (!it) return o;
    return { ...o, source: it.source || o.source, campaign: it.campaign || o.campaign, device: it.device || o.device };
  });
}

// ----------------------------------------------------------------
// Direct Target 2026
// ----------------------------------------------------------------
/**
 * Parse a "Direct Target YYYY" tab into TargetRow[].
 *
 * @param grid      Raw cell grid from the sheet.
 * @param hintYear  Year taken from the tab name (e.g. 2027 for "Direct Target 2027").
 *                  Used as a fallback when a row has a bare month label ("Jan") and
 *                  no explicit Year column, so the row gets the right monthKey.
 */
export function parseTargets(grid: Grid, hintYear?: number): TargetRow[] {
  if (!grid || grid.length < 2) return [];
  const idx = indexHeaders(grid[0]);
  const rows: TargetRow[] = [];

  // Discover any "Previous Year Achieved(YYYY)" style header dynamically so
  // every yearly tab picks up its own prior-year column without code edits.
  let prevYearHeader: string | null = null;
  for (const key of idx.keys()) {
    if (key.startsWith('previous year achieved')) {
      prevYearHeader = key;
      break;
    }
  }

  for (let i = 1; i < grid.length; i++) {
    const row = grid[i];
    if (!row || isRowEmpty(row)) continue;
    const monthRaw = normalizeText(cell(row, idx, 'Month'));
    if (!monthRaw) continue;
    // Prefer the tab-name year (hintYear) over an in-sheet Year column —
    // the tab name is unambiguous, while the Year column is often the
    // comparison/previous year in a YoY sheet. Fall back to the column
    // only if we don't have a hint.
    const yearVal = hintYear ?? parseNumber(cell(row, idx, 'Year'));
    // Accept plain "Target"/"Achieved" OR year-suffixed variants like "Target 2026"
    const target = parseCurrency(
      cell(row, idx, 'Target', 'Target 2026', 'Target 2025', 'Target 2027', 'Target 2028')
    );
    const achieved = parseCurrency(
      cell(row, idx, 'Achieved', 'Achieved 2026', 'Achieved 2025', 'Achieved 2027', 'Achieved 2028')
    );
    const previousYearAchieved = prevYearHeader
      ? parseCurrency(row[idx.get(prevYearHeader)!])
      : parseCurrency(
          cell(row, idx, 'Previous Year Achieved(2025)', 'Previous Year Achieved(2026)', 'Previous Year Achieved', 'Previous Year Achieved (2025)', 'Previous Year Achieved (2026)', 'Achieved 2025', 'Achieved 2026')
        );
    const yoy = parseNumber(cell(row, idx, 'YoY %'));
    const pct = parseNumber(cell(row, idx, 'Achieved %'));

    let monthKey = monthLabelToKey(monthRaw);
    // Compose YYYY-MM from explicit Year column when month-only text is supplied
    if (!/^\d{4}-\d{2}$/.test(monthKey)) {
      const monthIdx = MONTH_INDEX_BY_PREFIX[monthRaw.trim().slice(0, 3).toLowerCase()];
      if (yearVal && monthIdx != null) {
        monthKey = `${yearVal}-${String(monthIdx + 1).padStart(2, '0')}`;
      }
    }

    rows.push({
      month: monthRaw,
      monthKey,
      target,
      achieved,
      year: yearVal || null,
      previousYearAchieved,
      yoyPct: yoy,
      achievedPct: pct,
    });
  }
  return inferYearsFromContext(rows, hintYear);
}

// ----------------------------------------------------------------
// Chat Sale
// ----------------------------------------------------------------
export function parseChatSales(grid: Grid): ChatSaleRow[] {
  if (!grid || grid.length < 2) return [];
  const idx = indexHeaders(grid[0]);
  const dateIdx = idx.get('date') ?? -1;
  const dateFmt = dateIdx >= 0
    ? detectDateFormat(grid.slice(1).map((r) => r[dateIdx]))
    : 'MDY';
  const rows: ChatSaleRow[] = [];
  for (let i = 1; i < grid.length; i++) {
    const row = grid[i];
    if (!row || isRowEmpty(row)) continue;
    const contact = normalizeText(cell(row, idx, 'Contact'));
    const date = parseDate(cell(row, idx, 'Date'), dateFmt);
    const value = parseCurrency(cell(row, idx, 'Value'));
    const month = normalizeText(cell(row, idx, 'Month'));
    if (!contact && !date && !value) continue;
    // ALWAYS prefer the parsed date for the monthKey so calendar order is correct.
    // Fall back to month label only when there's no date.
    let monthKey = '';
    if (date) {
      monthKey = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    } else if (month) {
      monthKey = monthLabelToKey(month);
    }
    rows.push({ contact, date, value, month, monthKey });
  }
  return rows;
}

// ----------------------------------------------------------------
// Total Chats
// ----------------------------------------------------------------
export function parseTotalChats(grid: Grid): TotalChatRow[] {
  if (!grid || grid.length < 2) return [];
  const idx = indexHeaders(grid[0]);
  const dateIdx = idx.get('date') ?? -1;
  const dateFmt = dateIdx >= 0
    ? detectDateFormat(grid.slice(1).map((r) => r[dateIdx]))
    : 'MDY';
  const rows: TotalChatRow[] = [];
  for (let i = 1; i < grid.length; i++) {
    const row = grid[i];
    if (!row || isRowEmpty(row)) continue;
    const date = parseDate(cell(row, idx, 'Date'), dateFmt);
    const count = parseNumber(cell(row, idx, 'Count of Chats', 'Count'));
    const month = normalizeText(cell(row, idx, 'Month'));
    if (!date && !count) continue;
    let monthKey = '';
    if (date) {
      monthKey = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    } else if (month) {
      monthKey = monthLabelToKey(month);
    }
    rows.push({ date, count, month, monthKey });
  }
  return rows;
}

// ----------------------------------------------------------------
// Chat Target
//
// Supports both schemas:
//   1. Month | Target | Achieved          (single year, year inferred from context)
//   2. Month | Target 2025 | Achieved 2025 | Target 2026 | Achieved 2026 | …
//      (year baked into header; we emit one row per (month × year) pair)
// ----------------------------------------------------------------
export function parseChatTargets(grid: Grid): ChatTargetRow[] {
  if (!grid || grid.length < 2) return [];
  const headers = grid[0].map((h) => String(h ?? '').trim());
  const monthIdx = headers.findIndex((h) => h.toLowerCase() === 'month');
  if (monthIdx < 0) return [];

  // Find every Target/Achieved column, optionally with a 4-digit year suffix.
  const yearCols: Array<{ year: number | null; targetIdx: number; achievedIdx: number }> = [];
  const targetCols = new Map<string, number>(); // year-key → col idx
  const achievedCols = new Map<string, number>();
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i].toLowerCase().replace(/\s+/g, ' ').trim();
    const tm = h.match(/^target\s*(\d{4})?$/);
    const am = h.match(/^achieved\s*(\d{4})?$/);
    if (tm) targetCols.set(tm[1] || '_', i);
    else if (am) achievedCols.set(am[1] || '_', i);
  }
  for (const [yearKey, tIdx] of targetCols.entries()) {
    const aIdx = achievedCols.get(yearKey) ?? -1;
    yearCols.push({
      year: yearKey === '_' ? null : Number(yearKey),
      targetIdx: tIdx,
      achievedIdx: aIdx,
    });
  }
  if (yearCols.length === 0) return [];

  const rows: ChatTargetRow[] = [];
  for (let i = 1; i < grid.length; i++) {
    const row = grid[i];
    if (!row || isRowEmpty(row)) continue;
    const monthText = normalizeText(row[monthIdx]);
    if (!monthText) continue;
    const mIdx = MONTH_INDEX_BY_PREFIX[monthText.trim().slice(0, 3).toLowerCase()];
    for (const col of yearCols) {
      const target   = parseCurrency(row[col.targetIdx]);
      const achieved = col.achievedIdx >= 0 ? parseCurrency(row[col.achievedIdx]) : 0;
      // Skip rows that have no values at all for this year — keeps the chart clean.
      if (!target && !achieved) continue;
      let monthKey = '';
      if (col.year != null && mIdx != null) {
        monthKey = `${col.year}-${String(mIdx + 1).padStart(2, '0')}`;
      } else {
        monthKey = monthLabelToKey(monthText);
      }
      rows.push({ month: monthText, monthKey, target, achieved });
    }
  }
  // Year-typed schema is already authoritative; only fall back to inference
  // for the single-year ("Target"/"Achieved") schema.
  return yearCols.every((c) => c.year != null) ? rows : inferYearsFromContext(rows);
}

// ----------------------------------------------------------------
// Missed Chats
// ----------------------------------------------------------------
export function parseMissedChats(grid: Grid): MissedChatRow[] {
  if (!grid || grid.length < 2) return [];
  const idx = indexHeaders(grid[0]);
  const rows: MissedChatRow[] = [];
  for (let i = 1; i < grid.length; i++) {
    const row = grid[i];
    if (!row || isRowEmpty(row)) continue;
    const month = normalizeText(cell(row, idx, 'Month'));
    if (!month) continue;
    rows.push({
      month,
      monthKey: monthLabelToKey(month),
      missed: parseNumber(cell(row, idx, 'Missed Chats')),
      total: parseNumber(cell(row, idx, 'Total Chat', 'Total Chats')),
      attended: parseNumber(cell(row, idx, 'Attended Chat', 'Attended Chats')),
      converted: parseNumber(cell(row, idx, 'Converted Chats')),
    });
  }
  return inferYearsFromContext(rows);
}

/**
 * If some rows have a proper "YYYY-MM" monthKey and others have just a month
 * label (e.g. "Jan"), assume the bare months belong to the latest year already
 * present in the sheet. If NO row has a year, default to the current calendar
 * year so the chart still renders + sorts correctly.
 */
function inferYearsFromContext<T extends { monthKey: string; month: string }>(
  rows: T[],
  hintYear?: number
): T[] {
  // If the caller tells us which year this tab is (e.g. "Direct Target 2027"),
  // always honor that hint for bare-month rows — more reliable than guessing
  // from sibling rows.
  let assumed = hintYear ?? 0;
  if (!assumed) {
    const years = new Set<number>();
    for (const r of rows) {
      const m = r.monthKey.match(/^(\d{4})-\d{2}$/);
      if (m) years.add(+m[1]);
    }
    assumed = Math.max(...Array.from(years), 0);
    if (!assumed) assumed = new Date().getFullYear();
  }

  // We want each bare-month row to inherit the hinted year.
  return rows.map((r) => {
    if (/^\d{4}-\d{2}$/.test(r.monthKey)) return r;
    // monthLabelToKey returned something other than YYYY-MM (e.g., just "Jan" or the raw label)
    const idx = MONTH_INDEX_BY_PREFIX[r.month.trim().slice(0, 3).toLowerCase()];
    if (idx == null) return r;
    return { ...r, monthKey: `${assumed}-${String(idx + 1).padStart(2, '0')}` };
  });
}
