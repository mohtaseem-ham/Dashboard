'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { SheetsBundle } from '@/lib/sheets/types';

interface DataContextValue {
  data: SheetsBundle | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastRefresh: Date | null;
  refresh: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

const REFRESH_INTERVAL_S = Number(process.env.NEXT_PUBLIC_REFRESH_INTERVAL || 600);

/** Server JSON returns Dates as ISO strings — revive into Date objects. */
function reviveDates(bundle: SheetsBundle): SheetsBundle {
  const toDate = (s: unknown): Date | null => {
    if (!s) return null;
    const d = new Date(s as string);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  return {
    ...bundle,
    orderItems: bundle.orderItems.map((r) => ({ ...r, purchaseDate: toDate(r.purchaseDate) })),
    orders:     bundle.orders.map((r) => ({ ...r, purchaseDate: toDate(r.purchaseDate) })),
    chatSales:  bundle.chatSales.map((r) => ({ ...r, date: toDate(r.date) })),
    totalChats: bundle.totalChats.map((r) => ({ ...r, date: toDate(r.date) })),
  };
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<SheetsBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const mountedRef = useRef(true);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch('/api/sheets', { cache: 'no-store' });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Failed to load sheet');
      if (!mountedRef.current) return;
      setData(reviveDates(json.data as SheetsBundle));
      setLastRefresh(new Date());
      setError(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to load';
      if (mountedRef.current) setError(msg);
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    load();
    if (!REFRESH_INTERVAL_S) {
      return () => { mountedRef.current = false; };
    }
    const id = setInterval(() => load(true), REFRESH_INTERVAL_S * 1000);
    return () => {
      mountedRef.current = false;
      clearInterval(id);
    };
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  const value = useMemo<DataContextValue>(() => ({
    data, loading, refreshing, error, lastRefresh, refresh,
  }), [data, loading, refreshing, error, lastRefresh, refresh]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useSheetData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useSheetData must be inside DataProvider');
  return ctx;
}
