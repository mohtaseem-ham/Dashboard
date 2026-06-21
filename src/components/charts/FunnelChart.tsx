'use client';

import { sequentialTeal } from './palette';
import { formatNumber } from '@/lib/utils/format';

interface Props {
  steps: Array<{ step: string; value: number }>;
}

export function FunnelChart({ steps }: Props) {
  const safeSteps = steps.map((s) => ({
    step: s.step,
    value: Number.isFinite(s.value) ? Number(s.value) : 0,
  }));
  const max = Math.max(...safeSteps.map((s) => s.value), 1) || 1;
  return (
    <div className="flex flex-col gap-2.5 py-2">
      {safeSteps.map((s, i) => {
        const rawPct = (s.value / max) * 100;
        const pct = Number.isFinite(rawPct) ? rawPct : 0;
        const prev = safeSteps[i - 1]?.value || 1;
        const conv = i === 0 ? 100 : (s.value / prev) * 100;
        return (
          <div key={s.step}>
            <div className="flex justify-between text-xs text-ink-500 mb-1">
              <span className="font-semibold text-ink-700">{s.step}</span>
              <span className="tabular-nums">
                {formatNumber(s.value)}
                {i > 0 && (
                  <span className="ml-2 text-ink-400">→ {conv.toFixed(1)}%</span>
                )}
              </span>
            </div>
            <div className="h-8 rounded-md overflow-hidden bg-ink-50">
              <div
                className="h-full rounded-md transition-all flex items-center px-3"
                style={{
                  width: `${Math.max(pct, 3)}%`,
                  background: sequentialTeal[i % sequentialTeal.length],
                }}
              >
                <span className="text-[11px] text-white font-semibold">{formatNumber(s.value)}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
