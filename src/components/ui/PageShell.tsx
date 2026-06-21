'use client';

import { useSheetData } from '@/components/filters/DataContext';
import { Loader2, AlertTriangle } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function PageShell({ title, subtitle, children }: Props) {
  const { data, loading, error } = useSheetData();
  return (
    <div className="max-w-[1600px] mx-auto">
      <div className="mb-5">
        <h1 className="text-2xl md:text-[28px] font-semibold text-ink-900 tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-ink-500 mt-1">{subtitle}</p>}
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
