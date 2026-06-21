'use client';

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LabelList } from 'recharts';
import { palette } from './palette';
import { formatAEDCurrency, formatCurrencyCompact, formatNumber, formatPct, monthKeyToLabel } from '@/lib/utils/format';

interface Series {
  key: string;
  label: string;
  color?: string;
  type?: 'currency' | 'number' | 'percent';
  axis?: 'left' | 'right';
  /** Override the global show-labels default for this series. */
  showLabels?: boolean;
}

interface Props<T> {
  data: T[];
  xKey: keyof T & string;
  series: Series[];
  monthMode?: boolean;
  showLegend?: boolean;
  /** Permanent value labels above each bar. Default true. */
  showLabels?: boolean;
}

export function GroupedBarChart<T>({
  data, xKey, series, monthMode,
  showLegend = true, showLabels = true,
}: Props<T>) {
  if (!data || data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-ink-400">
        No data to display
      </div>
    );
  }
  const safeData = (data as Array<Record<string, unknown>>).map((row) => {
    const out: Record<string, unknown> = { ...row };
    for (const s of series) {
      const v = out[s.key];
      out[s.key] = (typeof v === 'number' && Number.isFinite(v)) ? v : 0;
    }
    return out;
  }) as unknown as T[];

  const resolved = series.map((s): Required<Pick<Series, 'axis' | 'showLabels'>> & Series => ({
    ...s,
    axis: s.axis ?? (s.type === 'currency' ? 'left' : 'right'),
    showLabels: s.showLabels ?? showLabels,
  }));
  const usesRight = resolved.some((s) => s.axis === 'right');

  // Skip labels on points where they'd overlap when there are many X positions.
  const pointCount = safeData.length;
  const labelEveryN = pointCount <= 12 ? 1 : Math.ceil(pointCount / 10);

  const fmtLabel = (type: Series['type'], v: number) =>
    type === 'currency' ? formatCurrencyCompact(v).replace('AED ', '') :
    type === 'percent'  ? formatPct(v) :
                          formatNumber(v, { compact: pointCount > 8 });

  const fmtTooltip = (type: Series['type'], v: number) =>
    type === 'currency' ? formatAEDCurrency(v) :
    type === 'percent'  ? formatPct(v) :
                          formatNumber(v);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={safeData} margin={{ top: 28, right: usesRight ? 16 : 24, left: 0, bottom: 8 }}>
        <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey={xKey}
          tickLine={false}
          axisLine={{ stroke: palette.grid }}
          tickFormatter={(v) => (monthMode ? monthKeyToLabel(String(v)) : String(v))}
          minTickGap={20}
          tick={{ fontSize: 11 }}
        />
        <YAxis
          yAxisId="left"
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => formatCurrencyCompact(Number(v)).replace('AED ', '')}
          width={56}
          tick={{ fontSize: 11 }}
          domain={[0, (dataMax: number) => (Number.isFinite(dataMax) && dataMax > 0 ? dataMax * 1.15 : 1)]}
          allowDecimals={false}
        />
        {usesRight && (
          <YAxis
            yAxisId="right"
            orientation="right"
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => formatNumber(Number(v), { compact: true })}
            width={42}
            tick={{ fontSize: 11 }}
            domain={[0, (dataMax: number) => (Number.isFinite(dataMax) && dataMax > 0 ? dataMax * 1.15 : 1)]}
            allowDecimals={false}
          />
        )}
        <Tooltip
          cursor={{ fill: 'rgba(31,151,132,0.06)' }}
          formatter={(value: number, _name, ctx) => {
            const s = resolved.find((x) => x.key === ctx.dataKey);
            return fmtTooltip(s?.type, Number(value));
          }}
          labelFormatter={(v) => (monthMode ? monthKeyToLabel(String(v)) : String(v))}
        />
        {showLegend && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {resolved.map((s, i) => {
          const color = s.color || (i === 0 ? palette.teal : i === 1 ? palette.tealDk : palette.gold);
          return (
            <Bar
              key={s.key}
              yAxisId={s.axis}
              dataKey={s.key}
              name={s.label}
              fill={color}
              radius={[4, 4, 0, 0]}
              maxBarSize={36}
              isAnimationActive={false}
            >
              {s.showLabels && (
                <LabelList
                  dataKey={s.key}
                  position="top"
                  content={(props) => {
                    const idx = props.index ?? 0;
                    if (idx % labelEveryN !== 0 && idx !== pointCount - 1) return null;
                    const v = Number(props.value ?? 0);
                    if (!Number.isFinite(v) || v === 0) return null;
                    return (
                      <text
                        x={Number(props.x ?? 0) + Number(props.width ?? 0) / 2}
                        y={Number(props.y ?? 0) - 5}
                        textAnchor="middle"
                        fill={color}
                        fontSize={10}
                        fontWeight={600}
                      >
                        {fmtLabel(s.type, v)}
                      </text>
                    );
                  }}
                />
              )}
            </Bar>
          );
        })}
      </BarChart>
    </ResponsiveContainer>
  );
}
