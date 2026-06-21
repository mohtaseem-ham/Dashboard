'use client';

import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';
import { categoricalPalette } from './palette';
import { formatAEDCurrency, formatNumber, formatPct } from '@/lib/utils/format';

interface Props {
  data: Array<{ label: string; value: number }>;
  type?: 'currency' | 'number' | 'percent';
  /** Display value in the centre of the donut. */
  centerValue?: string;
  centerLabel?: string;
}

const renderLabel = ({ percent, value, type }: { percent?: number; value?: number; type: 'currency' | 'number' | 'percent' }) => {
  if (!percent || percent < 0.05) return null; // hide tiny slices to avoid overlap
  const p = `${Math.round(percent * 100)}%`;
  const v = value ?? 0;
  if (type === 'currency') return `${p}`;
  if (type === 'percent') return formatPct(v);
  return `${p}`;
};

export function DonutChart({ data, type = 'currency', centerValue, centerLabel }: Props) {
  const rows = data
    .filter((d) => Number.isFinite(d.value) && d.value > 0)
    .map((d) => ({ label: d.label || 'Unknown', value: Number(d.value) }));
  if (rows.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-ink-400">
        No data to display
      </div>
    );
  }
  return (
    <div className="relative h-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart margin={{ top: 20, right: 16, bottom: 8, left: 16 }}>
          <Pie
            data={rows}
            dataKey="value"
            nameKey="label"
            innerRadius="48%"
            outerRadius="72%"
            paddingAngle={2}
            stroke="#fff"
            strokeWidth={2}
            label={(props) => renderLabel({ percent: props.percent, value: props.value as number, type })}
            labelLine={false}
          >
            {rows.map((_, i) => (
              <Cell key={i} fill={categoricalPalette[i % categoricalPalette.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(v: number, name) => {
              const fmt =
                type === 'currency' ? formatAEDCurrency(Number(v)) :
                type === 'percent'  ? formatPct(Number(v)) :
                                      formatNumber(Number(v));
              return [fmt, String(name)];
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
      {centerValue && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none" style={{ top: '-8%' }}>
          <div className="font-num text-lg font-semibold text-ink-900">{centerValue}</div>
          {centerLabel && <div className="text-[11px] text-ink-500 uppercase tracking-wider">{centerLabel}</div>}
        </div>
      )}
    </div>
  );
}
