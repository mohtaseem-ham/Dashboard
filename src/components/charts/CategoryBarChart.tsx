'use client';

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, LabelList } from 'recharts';
import { palette, sequentialTeal, categoricalPalette } from './palette';
import { formatAEDCurrency, formatCurrencyCompact, formatNumber, formatPct } from '@/lib/utils/format';

interface Props {
  data: Array<{ label: string; value: number }>;
  type?: 'currency' | 'number' | 'percent';
  horizontal?: boolean;
  colorBy?: 'sequential' | 'categorical' | 'mono';
  max?: number;
  compactAxis?: boolean;
}

export function CategoryBarChart({
  data,
  type = 'currency',
  horizontal = true,
  colorBy = 'sequential',
  max = 10,
  compactAxis = true,
}: Props) {
  const merged = new Map<string, number>();
  for (const d of data) {
    if (!Number.isFinite(d.value)) continue;
    const label = (d.label || 'Unknown').trim() || 'Unknown';
    merged.set(label, (merged.get(label) || 0) + Number(d.value));
  }
  const rows = Array.from(merged.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, max);

  if (rows.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-ink-400">
        No data to display
      </div>
    );
  }

  const colorAt = (i: number) =>
    colorBy === 'mono'        ? palette.teal :
    colorBy === 'categorical' ? categoricalPalette[i % categoricalPalette.length] :
                                sequentialTeal[i % sequentialTeal.length];

  const fmtValue = (v: number) =>
    type === 'currency' ? (compactAxis ? formatCurrencyCompact(v) : formatAEDCurrency(v)) :
    type === 'percent'  ? formatPct(v) :
                          formatNumber(v);

  const fmtTooltip = (v: number) =>
    type === 'currency' ? formatAEDCurrency(v) :
    type === 'percent'  ? formatPct(v) :
                          formatNumber(v);

  if (horizontal) {
    // ── HTML row implementation ───────────────────────────────────────
    // Recharts' horizontal bar chart drops category labels when the dataset
    // has empty strings or duplicate categories.  A native row layout sidesteps
    // every quirk and produces a clear, screenshotable result.
    const maxValue = Math.max(...rows.map((r) => r.value), 1);
    return (
      <div className="h-full overflow-y-auto pr-1">
        <div className="flex flex-col gap-1.5 py-1">
          {rows.map((r, i) => {
            const pct = Math.max(2, (r.value / maxValue) * 100);
            const color = colorAt(i);
            return (
              <div key={r.label + i} className="grid grid-cols-[minmax(120px,170px)_1fr_auto] items-center gap-3 text-xs">
                <div className="truncate text-ink-700 font-medium" title={r.label}>
                  {r.label}
                </div>
                <div className="h-5 bg-ink-50 rounded-md overflow-hidden relative">
                  <div
                    className="h-full rounded-md transition-all"
                    style={{ width: `${pct}%`, background: color }}
                    title={fmtTooltip(r.value)}
                  />
                </div>
                <div className="tabular-nums text-ink-700 font-semibold min-w-[64px] text-right" title={fmtTooltip(r.value)}>
                  {fmtValue(r.value)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ── Vertical bars stay on Recharts ───────────────────────────────────
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} margin={{ top: 28, right: 16, left: 0, bottom: 36 }}>
        <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" horizontal vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: palette.grid }} interval={0} angle={-25} dy={10} height={50} tick={{ fontSize: 11 }} />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => fmtValue(Number(v))}
          domain={[0, (dataMax: number) => (Number.isFinite(dataMax) && dataMax > 0 ? dataMax * 1.1 : 1)]}
          allowDecimals={false}
        />
        <Tooltip cursor={{ fill: 'rgba(31,151,132,0.06)' }} formatter={(v: number) => fmtTooltip(Number(v))} />
        <Bar dataKey="value" fill={palette.teal} radius={[6, 6, 0, 0]} maxBarSize={42} isAnimationActive={false}>
          <LabelList
            dataKey="value"
            position="top"
            formatter={(v: number) => fmtValue(Number(v))}
            style={{ fontSize: 11, fill: palette.muted, fontWeight: 600 }}
          />
          {rows.map((_, i) => <Cell key={i} fill={colorAt(i)} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
