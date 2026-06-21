'use client';

import { palette } from './palette';
import { formatPct } from '@/lib/utils/format';

interface Props {
  /** 0–100+ */
  percentage: number;
  label?: string;
  centerValue?: string;
  centerSubtitle?: string;
  thresholds?: { warn: number; success: number };
  size?: number;
}

/**
 * Compact semi-circular gauge. Reserves top padding for the tick labels so
 * "70%" / "100%" never get clipped by the SVG bounds, and pads horizontally
 * so the leftmost/rightmost tick text doesn't overhang either.
 */
export function GaugeChart({
  percentage,
  label,
  centerValue,
  centerSubtitle,
  thresholds = { warn: 70, success: 100 },
  size = 160,
}: Props) {
  const safePct = Number.isFinite(percentage) ? percentage : 0;
  const pct = Math.max(0, Math.min(safePct, 130));
  const fillColor =
    safePct >= thresholds.success ? palette.success :
    safePct >= thresholds.warn    ? palette.warn :
                                    palette.danger;

  // Reserve room around the arc for the tick labels.
  const padX = size * 0.10;
  const padTop = size * 0.10;
  const arcAreaH = size * 0.55;
  const valueAreaH = size * 0.36;
  const totalW = size + padX * 2;
  const totalH = padTop + arcAreaH + valueAreaH;

  const cx = totalW / 2;
  const cy = padTop + arcAreaH * 0.95;
  const r = (size / 2) * 0.78;
  const stroke = size * 0.11;

  const startAngle = 180;
  const endAngle = 0;
  const sweep = startAngle - endAngle;
  const fillEndAngle = startAngle - (sweep * pct) / 130;

  const polar = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
  };

  const arcPath = (startDeg: number, endDeg: number) => {
    const start = polar(startDeg);
    const end = polar(endDeg);
    const largeArc = Math.abs(startDeg - endDeg) > 180 ? 1 : 0;
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
  };

  const ticks = [thresholds.warn, thresholds.success];

  return (
    <div className="flex flex-col items-center">
      <svg width={totalW} height={totalH} viewBox={`0 0 ${totalW} ${totalH}`}>
        {/* Track */}
        <path d={arcPath(startAngle, endAngle)} stroke={palette.grid} strokeWidth={stroke} fill="none" strokeLinecap="round" />
        {/* Fill */}
        <path d={arcPath(startAngle, fillEndAngle)} stroke={fillColor} strokeWidth={stroke} fill="none" strokeLinecap="round" />

        {/* Tick marks + labels */}
        {ticks.map((tickPct) => {
          const angle = startAngle - (sweep * tickPct) / 130;
          const rad = (angle * Math.PI) / 180;
          const inner = polar(angle);
          const outerR = r + stroke * 0.55;
          const outer = { x: cx + outerR * Math.cos(rad), y: cy - outerR * Math.sin(rad) };
          const labelR = r + stroke * 1.25;
          const lbl = { x: cx + labelR * Math.cos(rad), y: cy - labelR * Math.sin(rad) };
          return (
            <g key={tickPct}>
              <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke={palette.axis} strokeWidth={1.5} />
              <text x={lbl.x} y={lbl.y} textAnchor="middle" dominantBaseline="middle" fontSize={10} fill={palette.muted}>
                {tickPct}%
              </text>
            </g>
          );
        })}

        {/* Value below the arc — never collides with the stroke */}
        <text
          x={cx}
          y={padTop + arcAreaH + valueAreaH * 0.55}
          textAnchor="middle"
          fontWeight={700}
          fontSize={size * 0.20}
          fill={palette.ink}
          fontFamily="Inter, IBM Plex Sans, sans-serif"
        >
          {centerValue ?? formatPct(safePct)}
        </text>
        {centerSubtitle && (
          <text
            x={cx}
            y={padTop + arcAreaH + valueAreaH * 0.92}
            textAnchor="middle"
            fontSize={size * 0.085}
            fill={palette.muted}
          >
            {centerSubtitle}
          </text>
        )}
      </svg>
      {label && <div className="mt-0.5 text-xs text-ink-500 font-medium">{label}</div>}
    </div>
  );
}
