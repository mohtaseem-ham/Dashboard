'use client';

import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LabelList } from 'recharts';
import { palette } from './palette';
import { formatAEDCurrency, formatCurrencyCompact, formatNumber, formatPct, monthKeyToLabel } from '@/lib/utils/format';

type Series = {
  key: string;
  label: string;
  color?: string;
  type?: 'currency' | 'number' | 'percent';
  axis?: 'left' | 'right';
  /** Show permanent data labels on this series. */
  showLabels?: boolean;
};

interface Props<T> {
  data: T[];
  xKey: keyof T & string;
  series: Series[];
  monthMode?: boolean;
}

export function TrendLineChart<T>({ data, xKey, series, monthMode }: Props<T>) {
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

  // Default: show labels only on the FIRST currency series (so the chart isn't
  // cluttered when a second 'orders' line shares the X axis). Explicit
  // showLabels on a series wins.
  const firstCurrencyKey = series.find((s) => s.type === 'currency')?.key;
  const resolved = series.map((s): Required<Pick<Series, 'axis' | 'showLabels'>> & Series => ({
    ...s,
    axis: s.axis ?? (s.type === 'currency' ? 'left' : 'right'),
    showLabels: s.showLabels ?? (s.key === firstCurrencyKey),
  }));
  const usesRight = resolved.some((s) => s.axis === 'right');

  // Show data labels on at most 12 points to prevent overlap;
  // pick evenly-spaced indices when the dataset is larger.
  const pointCount = safeData.length;
  const showIndices = new Set<number>();
  const targetLabels = pointCount <= 12 ? pointCount : 8;
  const step = Math.max(1, Math.round(pointCount / targetLabels));
  for (let i = 0; i < pointCount; i += step) showIndices.add(i);
  showIndices.add(pointCount - 1); // always label the last point

  const fmtForType = (type: Series['type'], v: number) =>
    type === 'currency' ? formatCurrencyCompact(v).replace('AED ', '') :
    type === 'percent'  ? formatPct(v) :
                          formatNumber(v, { compact: pointCount > 8 });

  const fmtTooltip = (type: Series['type'], v: number) =>
    type === 'currency' ? formatAEDCurrency(v) :
    type === 'percent'  ? formatPct(v) :
                          formatNumber(v);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={safeData} margin={{ top: 28, right: usesRight ? 28 : 36, left: 0, bottom: 8 }}>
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
          domain={[0, (dataMax: number) => (Number.isFinite(dataMax) && dataMax > 0 ? dataMax * 1.1 : 1)]}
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
            domain={[0, (dataMax: number) => (Number.isFinite(dataMax) && dataMax > 0 ? dataMax * 1.1 : 1)]}
            allowDecimals={false}
          />
        )}
        <Tooltip
          cursor={{ stroke: palette.teal, strokeWidth: 1, strokeOpacity: 0.4 }}
          formatter={(value: number, _name, ctx) => {
            const s = resolved.find((x) => x.key === ctx.dataKey);
            return fmtTooltip(s?.type, Number(value));
          }}
          labelFormatter={(v) => (monthMode ? monthKeyToLabel(String(v)) : String(v))}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {resolved.map((s, i) => {
          const color = s.color || (i === 0 ? palette.teal : i === 1 ? palette.gold : palette.tealDk);
          return (
            <Line
              key={s.key}
              yAxisId={s.axis}
              dataKey={s.key}
              name={s.label}
              type="monotone"
              stroke={color}
              strokeWidth={2.4}
              dot={{ r: 2.5, strokeWidth: 0, fill: color }}
              activeDot={{ r: 4 }}
            >
              {s.showLabels && (
                <LabelList
                  dataKey={s.key}
                  position="top"
                  content={(props) => {
                    const idx = props.index ?? 0;
                    if (!showIndices.has(idx)) return null;
                    const v = Number(props.value ?? 0);
                    if (!Number.isFinite(v) || v === 0) return null;
                    return (
                      <text
                        x={Number(props.x ?? 0)}
                        y={Number(props.y ?? 0) - 6}
                        textAnchor="middle"
                        fill={color}
                        fontSize={10}
                        fontWeight={600}
                      >
                        {fmtForType(s.type, v)}
                      </text>
                    );
                  }}
                />
              )}
            </Line>
          );
        })}
      </LineChart>
    </ResponsiveContainer>
  );
}
