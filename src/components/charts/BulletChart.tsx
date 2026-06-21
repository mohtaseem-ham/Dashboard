'use client';

import { palette } from './palette';
import {
  formatAEDCurrency,
  formatPct,
  calculatePercentage,
  monthKeyToLabel,
} from '@/lib/utils/format';

export interface BulletRow {
  /** Row identifier — e.g. "Jun 2026" or "Direct". */
  label: string;
  target: number;
  achieved: number;
  /** Optional benchmark (e.g. previous year) — rendered as a thin marker. */
  benchmark?: number;
  /** Override the period label if `label` isn't already display-ready. */
  monthMode?: boolean;
}

interface Props {
  rows: BulletRow[];
  /** Width of the leftmost label column. */
  labelWidth?: number;
}

/**
 * Bullet chart — the textbook "actual vs target" visualization.
 *
 *   Period     [████████░░░░░░░░░░░░░░░░░░]│ 30%
 *              AED 119,931 / AED 400,000     prev: AED 150,000
 *
 *   - Filled bar = achieved (colour-coded vs target %)
 *   - Vertical mark at the right edge of the bar area = 100% target
 *   - Optional dashed mark inside = benchmark (e.g. prior year)
 */
export function BulletChart({ rows, labelWidth = 90 }: Props) {
  if (rows.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-ink-400">
        No data to display
      </div>
    );
  }

  // Each row's max display value lets each row scale to its own target so a
  // small month doesn't get dwarfed by a big one. The bar width itself is
  // capped at 100% of (target × 1.2) so we still see overruns clearly.
  return (
    <div className="h-full overflow-y-auto pr-1">
      <div className="flex flex-col gap-3 py-2">
        {rows.map((r, i) => {
          const achievedPct = calculatePercentage(r.achieved, r.target);
          const widthScale = Math.max(r.target * 1.2, r.achieved, r.benchmark ?? 0, 1);
          const achievedW = Math.min(100, (r.achieved / widthScale) * 100);
          const targetMarkerX = Math.min(100, (r.target / widthScale) * 100);
          const benchmarkW = r.benchmark != null ? Math.min(100, (r.benchmark / widthScale) * 100) : null;

          const tone =
            achievedPct >= 100 ? palette.success :
            achievedPct >= 70  ? palette.warn :
                                 palette.danger;
          const toneTextCls =
            achievedPct >= 100 ? 'text-success-700' :
            achievedPct >= 70  ? 'text-warn-700' :
                                 'text-danger-700';

          const periodLabel = r.monthMode ? monthKeyToLabel(r.label) : r.label;

          return (
            <div key={r.label + i} className="text-sm">
              <div className="flex items-baseline gap-3 mb-1">
                <div className="font-semibold text-ink-800 truncate" style={{ width: labelWidth }}>
                  {periodLabel}
                </div>
                <div className={`text-xs font-bold tabular-nums ${toneTextCls}`}>
                  {formatPct(achievedPct)}
                </div>
                <div className="ml-auto text-xs text-ink-500 tabular-nums">
                  {formatAEDCurrency(r.achieved)} / {formatAEDCurrency(r.target)}
                </div>
              </div>

              <div className="relative h-6 bg-ink-100 rounded-md overflow-hidden ml-[calc(0px)]" style={{ marginLeft: 0 }}>
                {/* Achieved fill */}
                <div
                  className="absolute left-0 top-0 h-full rounded-md transition-all"
                  style={{ width: `${achievedW}%`, background: tone, opacity: 0.92 }}
                />
                {/* Target marker (solid, full-height) at 100% of target */}
                <div
                  className="absolute top-0 h-full w-[3px] bg-ink-900 rounded-sm"
                  style={{ left: `calc(${targetMarkerX}% - 1.5px)` }}
                  title={`Target: ${formatAEDCurrency(r.target)}`}
                />
                {/* Benchmark marker (dashed grey) */}
                {benchmarkW != null && (
                  <div
                    className="absolute top-1 h-4 w-[2px] bg-gold-500 rounded-sm opacity-90"
                    style={{ left: `calc(${benchmarkW}% - 1px)` }}
                    title={`Prev year: ${r.benchmark != null ? formatAEDCurrency(r.benchmark) : ''}`}
                  />
                )}
              </div>

              {r.benchmark != null && (
                <div className="flex items-center gap-2 mt-1 text-[11px] text-ink-500">
                  <span className="inline-block w-2 h-2 rounded-sm bg-ink-900"></span> Target
                  <span className="inline-block w-2 h-2 rounded-sm bg-gold-500 ml-2"></span> Prev year ({formatAEDCurrency(r.benchmark)})
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
