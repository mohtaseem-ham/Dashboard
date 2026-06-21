'use client';

import { useSheetData } from '@/components/filters/DataContext';
import { Loader2, AlertTriangle } from 'lucide-react';
import { useState, type ReactNode } from 'react';

interface Props {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

function formatTimestamp(d: Date | null) {
  if (!d) return '—';
  return d.toLocaleString(undefined, {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function PageShell({ title, subtitle, children }: Props) {
  const { data, loading, error, lastRefresh } = useSheetData();
  const [logoOk, setLogoOk] = useState(true);
  return (
    <div className="max-w-[1600px] mx-auto">
      {/* Report header — shows in every PDF/PNG export */}
      <div className="flex items-center gap-4 mb-5 pb-4 border-b border-ink-100">
        {logoOk ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/logo.svg"
            alt="Chattels & More"
            className="h-10 w-auto object-contain max-w-[200px] shrink-0"
            onError={() => setLogoOk(false)}
          />
        ) : (
          <div className="w-9 h-9 rounded-md bg-teal-600 flex items-center justify-center text-white font-semibold text-sm shrink-0">
            EX
          </div>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl md:text-[28px] font-semibold text-ink-900 tracking-tight truncate">{title}</h1>
          {subtitle && <p className="text-sm text-ink-500 mt-0.5 truncate">{subtitle}</p>}
        </div>
        <div className="ml-auto text-right shrink-0 hidden sm:block">
          <div className="text-[11px] uppercase tracking-wider text-ink-400 font-medium">Report generated</div>
          <div className="text-sm font-semibold text-ink-700 tabular-nums">{formatTimestamp(lastRefresh)}</div>
        </div>
      </div>

      {loading && !data ? (
        <div className="flex items-center justify-center py-24 text-ink-400">
          <Loader2 className="animate-spin mr-2" size={18} /> Loading live data from Google Sheets…
        </div>
      ) : error && !data ? (
        <div className="rounded-xl2 bg-white border border-danger-500/30 p-6 shadow-card">
          <div className="flex items-center gap-2 text-danger-700 font-semibold">
            <AlertTriangle size={18} /> Could not load Google Sheet
          </div>
          <pre className="mt-2 text-xs text-ink-600 whitespace-pre-wrap">{error}</pre>
          <p className="mt-3 text-sm text-ink-500">
            Check your <code>.env.local</code> — confirm GOOGLE_SHEET_ID is set, and either a
            GOOGLE_API_KEY (sheet must be public link-readable) or GOOGLE_SERVICE_ACCOUNT_JSON
            with the sheet shared to the service-account email.
          </p>
        </div>
      ) : (
        children
      )}
    </div>
  );
}
