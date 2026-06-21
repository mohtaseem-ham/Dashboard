import type { TargetRow } from '@/lib/sheets/types';
import { calculatePercentage, calculateYoYGrowth, sortMonthsCalendarOrder } from '@/lib/utils/format';

export interface TargetKpis {
  totalTarget: number;
  totalAchieved: number;
  totalPrevYear: number;
  achievedPct: number;
  gap: number;
  yoyPct: number;
}

export function calcTargetKpis(rows: TargetRow[]): TargetKpis {
  let totalTarget = 0, totalAchieved = 0, totalPrev = 0;
  for (const r of rows) {
    totalTarget += r.target || 0;
    totalAchieved += r.achieved || 0;
    totalPrev += r.previousYearAchieved || 0;
  }
  return {
    totalTarget,
    totalAchieved,
    totalPrevYear: totalPrev,
    achievedPct: calculatePercentage(totalAchieved, totalTarget),
    gap: totalTarget - totalAchieved,
    yoyPct: calculateYoYGrowth(totalAchieved, totalPrev),
  };
}

export function monthlyTargetPoints(rows: TargetRow[]) {
  const mapped = rows.map((r) => ({
    monthKey: r.monthKey,
    key: r.monthKey,
    label: r.month,
    target: r.target,
    achieved: r.achieved,
    prevYear: r.previousYearAchieved,
    gap: r.target - r.achieved,
    achievedPct: calculatePercentage(r.achieved, r.target),
    yoyPct: calculateYoYGrowth(r.achieved, r.previousYearAchieved),
  }));
  return sortMonthsCalendarOrder(mapped);
}
