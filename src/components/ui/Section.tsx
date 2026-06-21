import type { ReactNode } from 'react';

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-end gap-3 mt-7 mb-3">
      <h2 className="text-sm font-semibold text-ink-700 uppercase tracking-wider">{children}</h2>
      <div className="flex-1 h-px bg-ink-100" />
      {right}
    </div>
  );
}

export function Grid({ cols = 4, children }: { cols?: 2 | 3 | 4 | 5 | 6; children: ReactNode }) {
  const m: Record<number, string> = {
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
    5: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5',
    6: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-6',
  };
  return <div className={`grid ${m[cols]} gap-4`}>{children}</div>;
}
