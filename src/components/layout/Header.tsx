'use client';

import { RefreshCw, AlertTriangle, CheckCircle2, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useSheetData } from '@/components/filters/DataContext';
import { useFilters } from '@/components/filters/FilterContext';
import { GlobalFilters } from '@/components/filters/GlobalFilters';
import { ExportMenu } from './ExportMenu';
import { MobileNav } from './MobileNav';
import clsx from 'clsx';

function timeAgo(d: Date | null): string {
  if (!d) return 'never';
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  return `${Math.round(s / 3600)}h ago`;
}

export function Header() {
  const { lastRefresh, refresh, refreshing, error, data } = useSheetData();
  const { filters, reset } = useFilters();
  const [openFilters, setOpenFilters] = useState(false);
  const activeCount = Object.keys(filters).length;

  return (
    <>
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-ink-100">
        <div className="px-4 md:px-8 py-3 flex items-center gap-3">
          <MobileNav />
          <button
            type="button"
            onClick={() => setOpenFilters(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-ink-200 px-3 py-1.5 text-sm text-ink-700 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-700 transition"
          >
            <SlidersHorizontal size={14} />
            All Filters
            {activeCount > 0 && (
              <span className="ml-1 inline-flex items-center justify-center text-[11px] font-semibold bg-teal-600 text-white rounded-full h-5 min-w-[20px] px-1.5">
                {activeCount}
              </span>
            )}
          </button>
          {activeCount > 0 && (
            <button onClick={reset} className="text-xs text-ink-500 hover:text-danger-700 underline-offset-2 hover:underline">
              Clear all
            </button>
          )}
          <div className="ml-auto flex items-center gap-3">
            {error ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-danger-700 bg-danger-50 px-2.5 py-1 rounded-md font-medium">
                <AlertTriangle size={13} /> Sheet error
              </span>
            ) : data?.warnings.length ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-warn-700 bg-warn-50 px-2.5 py-1 rounded-md font-medium" title={data.warnings.join('\n')}>
                <AlertTriangle size={13} /> {data.warnings.length} warning{data.warnings.length > 1 ? 's' : ''}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-success-700 bg-success-50 px-2.5 py-1 rounded-md font-medium">
                <CheckCircle2 size={13} /> Live
              </span>
            )}
            <span className="hidden md:inline text-xs text-ink-400">Updated {timeAgo(lastRefresh)}</span>
            <ExportMenu />
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white px-3 py-1.5 text-sm font-medium disabled:opacity-60 transition"
            >
              <RefreshCw size={14} className={clsx(refreshing && 'animate-spin')} />
              Refresh
            </button>
          </div>
        </div>
      </header>
      {openFilters && <GlobalFilters onClose={() => setOpenFilters(false)} />}
    </>
  );
}
