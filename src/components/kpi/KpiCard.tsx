import clsx from 'clsx';
import { TrendingUp, TrendingDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatPct } from '@/lib/utils/format';

export type Tone = 'neutral' | 'success' | 'warn' | 'danger' | 'accent' | 'teal' | 'gold';

interface Props {
  label: string;
  value: ReactNode;
  /** % change vs comparison period — auto-coloured. */
  delta?: number;
  /** Label for the comparison ("vs prev period", "YoY", etc.) */
  deltaLabel?: string;
  /** Set to false when a positive delta is BAD (e.g. refund %). */
  goodWhenPositive?: boolean;
  hint?: string;
  tone?: Tone;
  icon?: ReactNode;
}

const toneClasses: Record<Tone, string> = {
  neutral: 'bg-white',
  success: 'bg-white border-l-4 border-success-500',
  warn:    'bg-white border-l-4 border-warn-500',
  danger:  'bg-white border-l-4 border-danger-500',
  accent:  'bg-white border-l-4 border-accent-500',
  teal:    'bg-white border-l-4 border-teal-500',
  gold:    'bg-white border-l-4 border-gold-400',
};

export function KpiCard({
  label, value, delta, deltaLabel = 'vs previous',
  goodWhenPositive = true, hint, tone = 'neutral', icon,
}: Props) {
  const hasDelta = delta != null && Number.isFinite(delta);
  const positive = (delta ?? 0) >= 0;
  const good = goodWhenPositive ? positive : !positive;
  const deltaCls = good ? 'text-success-700' : 'text-danger-700';
  const DeltaIcon = positive ? TrendingUp : TrendingDown;

  return (
    <div
      className={clsx(
        'rounded-xl2 px-5 py-4 shadow-card hover:shadow-cardHover transition border border-ink-100 flex flex-col',
        toneClasses[tone]
      )}
    >
      <div className="flex items-center gap-2 text-[11px] font-medium text-ink-500 uppercase tracking-wider">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1.5 font-num text-2xl font-semibold text-ink-900 tabular-nums leading-tight">{value}</div>
      <div className="mt-1.5 flex items-center gap-2 min-h-[18px]">
        {hasDelta && (
          <span className={clsx('inline-flex items-center gap-1 text-[12px] font-semibold', deltaCls)}>
            <DeltaIcon size={13} strokeWidth={2.5} />
            {formatDelta(delta)}%
          </span>
        )}
        {hasDelta && <span className="text-[11px] text-ink-400">{deltaLabel}</span>}
        {!hasDelta && hint && <span className="text-[11px] text-ink-400">{hint}</span>}
      </div>
    </div>
  );
}

export function DeltaPill({ value, suffix = '%', goodWhenPositive = true }: { value: number; suffix?: string; goodWhenPositive?: boolean }) {
  if (!Number.isFinite(value)) return null;
  const positive = value >= 0;
  const good = goodWhenPositive ? positive : !positive;
  const cls = good ? 'bg-success-50 text-success-700' : 'bg-danger-50 text-danger-700';
  return (
    <span className={clsx('inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold', cls)}>
      {positive ? '▲' : '▼'} {formatDelta(value)}{suffix}
    </span>
  );
}

/** Dynamic precision: always show at least 1 decimal so 77.4% doesn't collapse to 77%. */
function formatDelta(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 100) return abs.toFixed(0);  // 342% not 342.0%
  if (abs >= 1)   return abs.toFixed(1);  // 77.4%, 3.4%
  return abs.toFixed(2);                  // 0.16%
}

// Re-export for callers that want a raw formatted % string
export { formatPct };
