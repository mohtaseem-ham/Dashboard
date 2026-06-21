import type { ReactNode } from 'react';

interface Props {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  height?: number;
  children: ReactNode;
  className?: string;
}

export function ChartCard({ title, subtitle, right, height = 280, children, className }: Props) {
  return (
    <div className={`rounded-xl2 bg-white shadow-card border border-ink-100 p-5 ${className || ''}`}>
      <div className="flex items-start gap-3 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-ink-900">{title}</h3>
          {subtitle && <p className="text-xs text-ink-400 mt-0.5">{subtitle}</p>}
        </div>
        {right && <div className="ml-auto">{right}</div>}
      </div>
      <div style={{ height }}>{children}</div>
    </div>
  );
}
