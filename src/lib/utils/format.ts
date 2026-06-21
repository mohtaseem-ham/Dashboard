// =============================================
// Formatting + parsing + math helpers
// =============================================

export const CURRENCY = 'AED';

// ----- parsers ------------------------------------------------------------

export function parseNumber(input: unknown): number {
  if (input == null) return 0;
  if (typeof input === 'number' && Number.isFinite(input)) return input;
  if (typeof input !== 'string') return 0;
  const s = input.trim();
  if (!s) return 0;
  let neg = false;
  let cleaned = s;
  if (/^\(.*\)$/.test(cleaned)) { neg = true; cleaned = cleaned.slice(1, -1); }
  cleaned = cleaned.replace(/[^\d.\-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return 0;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return 0;
  return neg ? -n : n;
}

export const parseCurrency = parseNumber;

/**
 * Inspect a column of raw cell values and infer whether they're in
 * D/M/YYYY or M/D/YYYY format by looking for unambiguous samples.
 *
 *  - Rows where the first number > 12 prove D/M
 *  - Rows where the second number > 12 prove M/D
 *  - If no evidence either way, defaults to M/D (matches Google Sheets US locale default)
 */
export function detectDateFormat(samples: unknown[]): 'MDY' | 'DMY' {
  let mdy = 0;
  let dmy = 0;
  for (const s of samples) {
    if (s == null || typeof s === 'number') continue;
    const raw = String(s).replace(/^'/, '').trim();
    const m = raw.match(/^(\d{1,2})[-./](\d{1,2})[-./]\d{2,4}/);
    if (!m) continue;
    const a = +m[1], b = +m[2];
    if (a > 12 && b <= 12) dmy++;
    if (b > 12 && a <= 12) mdy++;
  }
  if (mdy > dmy) return 'MDY';
  if (dmy > mdy) return 'DMY';
  return 'MDY';
}

/** Tolerant date parser. Accepts JS Date, ISO, YYYY-MM-DD, DD/MM/YYYY, MM/DD/YYYY, "May 15 2026", Excel serial. */
export function parseDate(input: unknown, format: 'MDY' | 'DMY' = 'MDY'): Date | null {
  if (input == null || input === '') return null;
  if (input instanceof Date) return Number.isNaN(input.getTime()) ? null : input;
  if (typeof input === 'number' && Number.isFinite(input)) {
    if (input > 20000 && input < 80000) {
      const epoch = Date.UTC(1899, 11, 30);
      return new Date(epoch + input * 86400000);
    }
    return null;
  }
  // Strip leading single-quote that Google Sheets prepends to text-formatted cells.
  const raw = String(input).replace(/^'/, '').trim();
  if (!raw) return null;

  // ISO YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD, with optional time after
  let m = raw.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?:[T\s]\d{1,2}:\d{1,2})?/);
  if (m) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Two short numbers + a 4-digit year — could be D/M/YYYY or M/D/YYYY.
  // Use unambiguous samples (a>12 forces D/M, b>12 forces M/D) and fall back
  // to the supplied `format` hint when the row itself is ambiguous.
  m = raw.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4})(?:[T\s]\d{1,2}:\d{1,2})?/);
  if (m) {
    const a = +m[1], b = +m[2], y = +m[3];
    if (a > 12) return new Date(Date.UTC(y, b - 1, a));    // a is day  → D/M
    if (b > 12) return new Date(Date.UTC(y, a - 1, b));    // b is day  → M/D
    if (format === 'MDY')      return new Date(Date.UTC(y, a - 1, b));    // a is month
    return new Date(Date.UTC(y, b - 1, a));                // a is day
  }

  // Two-digit year variant
  m = raw.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{2})$/);
  if (m) {
    const a = +m[1], b = +m[2];
    const y = 2000 + +m[3];
    if (a > 12) return new Date(Date.UTC(y, b - 1, a));
    if (b > 12) return new Date(Date.UTC(y, a - 1, b));
    if (format === 'MDY')      return new Date(Date.UTC(y, a - 1, b));
    return new Date(Date.UTC(y, b - 1, a));
  }

  // "15 May 2026" or "May 15, 2026"
  const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  m = raw.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,})[\s,-]+(\d{2,4})$/);
  if (m) {
    const mi = months.indexOf(m[2].slice(0, 3).toLowerCase());
    if (mi >= 0) {
      let y = +m[3]; if (y < 100) y += 2000;
      return new Date(Date.UTC(y, mi, +m[1]));
    }
  }
  m = raw.match(/^([A-Za-z]{3,})[\s,-]+(\d{1,2})[\s,-]+(\d{2,4})$/);
  if (m) {
    const mi = months.indexOf(m[1].slice(0, 3).toLowerCase());
    if (mi >= 0) {
      let y = +m[3]; if (y < 100) y += 2000;
      return new Date(Date.UTC(y, mi, +m[2]));
    }
  }

  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Reverse common UTF-8 → Windows-1252 mojibake patterns that show up when a
 * Magento export was re-encoded by Excel/Sheets at some point along the way.
 * Only triggers if the text contains one of the giveaway sequences, so legit
 * "â" characters in product names aren't affected.
 */
function fixMojibake(s: string): string {
  if (!s.includes('â') && !s.includes('Ã') && !s.includes('Â')) return s;
  return s
    .replace(/â€"/g, '—')      // em dash
    .replace(/â€"/g, '–')      // en dash  (visually identical to above in some fonts)
    .replace(/â€™/g, '’') // right single quote
    .replace(/â€˜/g, '‘') // left single quote
    .replace(/â€œ/g, '“') // left double quote
    .replace(/â€/g, '”')
    .replace(/â€¦/g, '…')
    .replace(/Ã©/g, 'é')
    .replace(/Ã¨/g, 'è')
    .replace(/Ã /g, 'à')
    .replace(/Ã¢/g, 'â')
    .replace(/Ã®/g, 'î')
    .replace(/Ã´/g, 'ô')
    .replace(/Ã¼/g, 'ü')
    .replace(/Ã¶/g, 'ö')
    .replace(/Ã±/g, 'ñ')
    .replace(/Â£/g, '£')
    .replace(/Â°/g, '°')
    .replace(/Â /g, ' ');
}

export function normalizeText(input: unknown): string {
  if (input == null) return '';
  const raw = String(input).trim().replace(/\s+/g, ' ');
  return fixMojibake(raw);
}

// ----- math + aggregation -------------------------------------------------

export function safeDivide(a: number, b: number, fallback = 0): number {
  if (!b || !Number.isFinite(a) || !Number.isFinite(b)) return fallback;
  return a / b;
}

export function calculatePercentage(numerator: number, denominator: number): number {
  return safeDivide(numerator, denominator) * 100;
}

/** YoY = (current − previous) / previous, expressed as %. */
export function calculateYoYGrowth(current: number, previous: number): number {
  if (!previous) return current > 0 ? 100 : 0;
  return ((current - previous) / Math.abs(previous)) * 100;
}

/** Same shape as YoY but generic — used for prev-period deltas on KPIs. */
export const calculatePreviousPeriodGrowth = calculateYoYGrowth;

export function sumBy<T>(arr: T[], pick: (t: T) => number): number {
  let total = 0;
  for (const t of arr) total += pick(t) || 0;
  return total;
}

export function distinctCount<T>(arr: T[], pick: (t: T) => string): number {
  const set = new Set<string>();
  for (const t of arr) {
    const v = pick(t);
    if (v) set.add(v);
  }
  return set.size;
}

export function groupByMonth<T>(arr: T[], pick: (t: T) => Date | null): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const t of arr) {
    const d = pick(t);
    if (!d) continue;
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const bucket = out.get(key);
    if (bucket) bucket.push(t); else out.set(key, [t]);
  }
  return out;
}

export function groupByDate<T>(arr: T[], pick: (t: T) => Date | null): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const t of arr) {
    const d = pick(t);
    if (!d) continue;
    const key = d.toISOString().slice(0, 10);
    const bucket = out.get(key);
    if (bucket) bucket.push(t); else out.set(key, [t]);
  }
  return out;
}

export function groupByCategory<T>(arr: T[], pick: (t: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const t of arr) {
    const key = (pick(t) || 'Unknown').trim() || 'Unknown';
    const bucket = out.get(key);
    if (bucket) bucket.push(t); else out.set(key, [t]);
  }
  return out;
}

// ----- month ordering -----------------------------------------------------

export const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'] as const;
export const MONTH_NAMES_LONG = ['January','February','March','April','May','June','July','August','September','October','November','December'] as const;

/** Returns 0–11 for any month string we can detect, or -1 if unknown. */
export function getMonthOrder(month: string): number {
  if (!month) return -1;
  const m = month.trim().toLowerCase().slice(0, 3);
  return MONTH_NAMES.findIndex((n) => n.toLowerCase() === m);
}

/** Sort an array of items by `monthKey` (YYYY-MM) in calendar order. */
export function sortMonthsCalendarOrder<T extends { monthKey: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.monthKey.localeCompare(b.monthKey));
}

// ----- formatters ---------------------------------------------------------

/** Full AED format: "AED 1,700,000". Never compact, never compressed. */
export function formatAEDCurrency(n: number, opts?: { decimals?: number; currency?: string }) {
  if (!Number.isFinite(n)) return `${opts?.currency ?? CURRENCY} 0`;
  const decimals = opts?.decimals ?? 0;
  return `${opts?.currency ?? CURRENCY} ${n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

/** Back-compat alias. Currency always renders full AED format now. */
export const formatCurrency = (n: number, _opts?: { compact?: boolean; currency?: string; decimals?: number }) =>
  formatAEDCurrency(n, _opts);

/** Compact AED — ONLY use when axis ticks would otherwise overlap (e.g. chart Y-axes). */
export function formatCurrencyCompact(n: number) {
  if (!Number.isFinite(n)) return 'AED 0';
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `AED ${(n / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000)    return `AED ${(n / 1_000).toFixed(0)}K`;
  return `AED ${n.toFixed(0)}`;
}

export function formatNumber(n: number, opts?: { compact?: boolean; decimals?: number }) {
  if (!Number.isFinite(n)) return '0';
  if (opts?.compact) {
    const abs = Math.abs(n);
    if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  }
  return n.toLocaleString('en-US', {
    maximumFractionDigits: opts?.decimals ?? 0,
    minimumFractionDigits: opts?.decimals ?? 0,
  });
}

export const formatPct = (n: number, decimals = 1) =>
  Number.isFinite(n) ? `${n.toFixed(decimals)}%` : '0%';

export const formatPercentage = formatPct;

export function monthKeyToLabel(key: string, opts?: { withYear?: boolean }) {
  const [y, m] = key.split('-').map(Number);
  if (!y || !m) return key;
  const name = MONTH_NAMES[m - 1];
  return opts?.withYear === false ? name : `${name} ${y}`;
}

export function monthKeyToShort(key: string) {
  const [, m] = key.split('-').map(Number);
  if (!m) return key;
  return MONTH_NAMES[m - 1];
}

export function dateToISO(d: Date | null): string {
  return d ? d.toISOString().slice(0, 10) : '';
}

export function monthLabelToKey(label: string): string {
  if (!label) return '';
  const trimmed = label.trim();
  if (/^\d{4}-\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 7);
  const d = new Date(trimmed);
  if (!Number.isNaN(d.getTime())) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
  // Jan-26 / Jan 2026 / January 2026 / Jan-2026
  const m = trimmed.match(/^([A-Za-z]{3,})[-\s,]*(\d{2,4})$/);
  if (m) {
    const mi = MONTH_NAMES.findIndex((n) => n.toLowerCase() === m[1].slice(0, 3).toLowerCase());
    if (mi >= 0) {
      let y = +m[2];
      if (y < 100) y += 2000;
      return `${y}-${String(mi + 1).padStart(2, '0')}`;
    }
  }
  return trimmed;
}
