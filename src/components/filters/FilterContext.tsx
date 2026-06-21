'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { DashboardFilters } from '@/lib/filters/apply';

interface FilterContextValue {
  filters: DashboardFilters;
  setFilter: <K extends keyof DashboardFilters>(key: K, value: DashboardFilters[K] | undefined) => void;
  setMany: (next: Partial<DashboardFilters>) => void;
  reset: () => void;
}

const FilterContext = createContext<FilterContextValue | null>(null);

export function FilterProvider({ children }: { children: React.ReactNode }) {
  const [filters, setFilters] = useState<DashboardFilters>({});

  const setFilter = useCallback(<K extends keyof DashboardFilters>(key: K, value: DashboardFilters[K] | undefined) => {
    setFilters((prev) => {
      const next = { ...prev };
      if (value == null || value === '') delete next[key];
      else next[key] = value;
      return next;
    });
  }, []);

  const setMany = useCallback((next: Partial<DashboardFilters>) => {
    setFilters((prev) => {
      const out: DashboardFilters = { ...prev };
      for (const [k, v] of Object.entries(next)) {
        const key = k as keyof DashboardFilters;
        if (v == null || v === '') delete out[key];
        else (out as Record<string, string>)[key] = v as string;
      }
      return out;
    });
  }, []);

  const reset = useCallback(() => setFilters({}), []);

  const value = useMemo(() => ({ filters, setFilter, setMany, reset }), [filters, setFilter, setMany, reset]);
  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>;
}

export function useFilters() {
  const ctx = useContext(FilterContext);
  if (!ctx) throw new Error('useFilters must be inside FilterProvider');
  return ctx;
}
