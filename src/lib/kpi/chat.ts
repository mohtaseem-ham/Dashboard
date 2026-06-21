import type {
  ChatSaleRow,
  TotalChatRow,
  ChatTargetRow,
  MissedChatRow,
} from '@/lib/sheets/types';
import { sumBy, calculatePercentage, safeDivide, calculateYoYGrowth, sortMonthsCalendarOrder } from '@/lib/utils/format';

export interface ChatKpis {
  // ── Funnel ──
  totalChats: number;
  attendedChats: number;
  missedChats: number;
  missedPct: number;
  convertedChats: number;
  conversionPct: number;
  // ── Money ──
  chatSales: number;          // Sum of Chat Sale `Value` in filter window
  chatTarget: number;         // Sum of Chat Target `Target` in filter window
  chatAchieved: number;       // Sum of Chat Target `Achieved` in filter window
  chatTargetAchievedPct: number;
  chatTargetGap: number;
  avgChatOrderValue: number;
  // ── YoY ──
  chatYoYPct: number;
  prevYearChatAchieved: number;
}

/**
 * Filtered KPIs come from `filtered*` rows (date/month/year-aware).
 * YoY needs both years, so it takes the raw rows.
 */
export function calcChatKpis(
  filteredChatSales: ChatSaleRow[],
  filteredTotalChats: TotalChatRow[],
  filteredChatTargets: ChatTargetRow[],
  filteredMissedChats: MissedChatRow[],
  rawChatTargets?: ChatTargetRow[],
): ChatKpis {
  const chatSalesValue = sumBy(filteredChatSales, (r) => r.value);
  const convertedFromSales = filteredChatSales.filter((r) => r.value > 0).length;

  // Funnel — prefer the Missed Chats sheet (monthly summary) over raw count.
  const totalFromMissed    = sumBy(filteredMissedChats, (r) => r.total);
  const attendedFromMissed = sumBy(filteredMissedChats, (r) => r.attended);
  const missedFromMissed   = sumBy(filteredMissedChats, (r) => r.missed);
  const convertedFromMissed= sumBy(filteredMissedChats, (r) => r.converted);

  const totalChatsCount = totalFromMissed || sumBy(filteredTotalChats, (r) => r.count);
  const attended  = attendedFromMissed || Math.max(0, totalChatsCount - missedFromMissed);
  const missed    = missedFromMissed;
  const converted = convertedFromMissed || convertedFromSales;

  // Chat target — from the Chat Target sheet for the filtered window.
  // Achieved: prefer Chat Target sheet's pre-recorded Achieved column when
  // it has a value, otherwise fall back to the sum of actual transactions
  // from the Chat Sale sheet. This keeps the KPI populated even when the
  // Target sheet's Achieved column is left blank.
  const target               = sumBy(filteredChatTargets, (r) => r.target);
  const targetSheetAchieved  = sumBy(filteredChatTargets, (r) => r.achieved);
  const achieved             = targetSheetAchieved > 0 ? targetSheetAchieved : chatSalesValue;

  // YoY — find the months present in the FILTERED slice, then look up the same
  // months in the prior year from the RAW rows. That makes the YoY honour the
  // user's date filter: filter May → compare May 2026 vs May 2025.
  const raw = rawChatTargets ?? filteredChatTargets;
  const lookup = new Map<string, number>(); // monthKey → achieved
  for (const r of raw) {
    if (!/^\d{4}-\d{2}$/.test(r.monthKey)) continue;
    lookup.set(r.monthKey, (lookup.get(r.monthKey) || 0) + (r.achieved || 0));
  }

  // Months to compare = months in the filtered slice, OR if filtered is empty,
  // fall back to the most-recent year present in raw vs the year before it.
  let curMonthKeys: string[] = filteredChatTargets
    .map((r) => r.monthKey)
    .filter((k) => /^\d{4}-\d{2}$/.test(k));
  if (curMonthKeys.length === 0) {
    const years = new Set<number>();
    for (const k of lookup.keys()) years.add(Number(k.slice(0, 4)));
    const yrs = Array.from(years).sort((a, b) => a - b);
    const latest = yrs.at(-1);
    if (latest) {
      curMonthKeys = Array.from(lookup.keys()).filter((k) => k.startsWith(`${latest}-`));
    }
  }

  let curAch = 0;
  let prevAch = 0;
  for (const mk of curMonthKeys) {
    curAch += lookup.get(mk) || 0;
    const [yy, mm] = mk.split('-');
    const prevKey = `${Number(yy) - 1}-${mm}`;
    prevAch += lookup.get(prevKey) || 0;
  }

  return {
    totalChats: totalChatsCount,
    attendedChats: attended,
    missedChats: missed,
    missedPct: calculatePercentage(missed, totalChatsCount),
    convertedChats: converted,
    conversionPct: calculatePercentage(converted, totalChatsCount),
    chatSales: chatSalesValue,
    chatTarget: target,
    chatAchieved: achieved,
    chatTargetAchievedPct: calculatePercentage(achieved, target),
    chatTargetGap: target - achieved,
    avgChatOrderValue: safeDivide(chatSalesValue, converted),
    chatYoYPct: calculateYoYGrowth(curAch, prevAch),
    prevYearChatAchieved: prevAch,
  };
}

// ── Trends (unchanged) ──
export function chatSalesByMonth(rows: ChatSaleRow[]) {
  const m = new Map<string, { sales: number; converted: number }>();
  for (const r of rows) {
    if (!r.monthKey) continue;
    const cur = m.get(r.monthKey) ?? { sales: 0, converted: 0 };
    cur.sales += r.value || 0;
    if (r.value > 0) cur.converted += 1;
    m.set(r.monthKey, cur);
  }
  return sortMonthsCalendarOrder(
    Array.from(m.entries()).map(([key, v]) => ({ monthKey: key, key, label: key, sales: v.sales, converted: v.converted }))
  );
}

export function totalChatsByMonth(rows: TotalChatRow[]) {
  const m = new Map<string, number>();
  for (const r of rows) {
    if (!r.monthKey) continue;
    m.set(r.monthKey, (m.get(r.monthKey) || 0) + (r.count || 0));
  }
  return sortMonthsCalendarOrder(
    Array.from(m.entries()).map(([key, count]) => ({ monthKey: key, key, label: key, count }))
  );
}

export function chatTargetVsAchieved(rows: ChatTargetRow[]) {
  return sortMonthsCalendarOrder(
    rows.map((r) => ({
      monthKey: r.monthKey,
      key: r.monthKey,
      label: r.month,
      target: r.target,
      achieved: r.achieved,
      achievedPct: calculatePercentage(r.achieved, r.target),
      gap: r.target - r.achieved,
    }))
  );
}

export function chatYoYByMonth(rows: ChatTargetRow[]) {
  const yearsByMonthIdx = new Map<number, Map<number, number>>();
  for (const r of rows) {
    const y = Number(r.monthKey.slice(0, 4));
    const m = Number(r.monthKey.slice(5, 7));
    if (!y || !m) continue;
    const bucket = yearsByMonthIdx.get(m) ?? new Map<number, number>();
    bucket.set(y, (bucket.get(y) || 0) + (r.achieved || 0));
    yearsByMonthIdx.set(m, bucket);
  }
  const allYears = new Set<number>();
  for (const inner of yearsByMonthIdx.values()) for (const y of inner.keys()) allYears.add(y);
  const yearList = Array.from(allYears).sort((a, b) => a - b);
  const months = Array.from(yearsByMonthIdx.keys()).sort((a, b) => a - b);
  return months.map((m) => {
    const row: Record<string, number | string> = {
      monthKey: `0000-${String(m).padStart(2, '0')}`,
      label: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m - 1],
    };
    const inner = yearsByMonthIdx.get(m)!;
    for (const y of yearList) row[`y${y}`] = inner.get(y) || 0;
    return row;
  });
}

export function missedChatsByMonth(rows: MissedChatRow[]) {
  return sortMonthsCalendarOrder(
    rows.map((r) => ({
      monthKey: r.monthKey,
      key: r.monthKey,
      label: r.month,
      total: r.total,
      attended: r.attended,
      missed: r.missed,
      converted: r.converted,
      missedPct: calculatePercentage(r.missed, r.total),
      attendedPct: calculatePercentage(r.attended, r.total),
      conversionPct: calculatePercentage(r.converted, r.total),
    }))
  );
}
