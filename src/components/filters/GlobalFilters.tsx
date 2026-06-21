'use client';

import { X } from 'lucide-react';
import { useMemo } from 'react';
import { useFilters } from './FilterContext';
import { useSheetData } from './DataContext';
import { distinctValues } from '@/lib/filters/apply';
import type { DashboardFilters } from '@/lib/filters/apply';

type FieldDef = {
  key: keyof DashboardFilters;
  label: string;
  options: string[];
};

interface Props { onClose: () => void; }

export function GlobalFilters({ onClose }: Props) {
  const { filters, setFilter, reset } = useFilters();
  const { data } = useSheetData();

  const fields = useMemo<FieldDef[]>(() => {
    if (!data) return [];
    const o = data.orders;
    const i = data.orderItems;
    const monthsSet = new Set<string>();
    const yearsSet = new Set<string>();
    for (const r of o) {
      const d = r.purchaseDate;
      if (!d) continue;
      yearsSet.add(String(d.getUTCFullYear()));
      monthsSet.add(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
    }
    return [
      { key: 'month',            label: 'Month',         options: Array.from(monthsSet).sort() },
      { key: 'year',             label: 'Year',          options: Array.from(yearsSet).sort() },
      { key: 'source',           label: 'Source',        options: distinctValues(i, (r) => r.source) },
      { key: 'campaign',         label: 'Campaign',      options: distinctValues(i, (r) => r.campaign) },
      { key: 'device',           label: 'Device',        options: distinctValues(i, (r) => r.device) },
      { key: 'productCategory',  label: 'Product Category',  options: distinctValues(i, (r) => r.productCategory) },
      { key: 'subCategory1',     label: 'Sub Category 1',    options: distinctValues(i, (r) => r.subCategory1) },
      { key: 'subCategory2',     label: 'Sub Category 2',    options: distinctValues(i, (r) => r.subCategory2) },
      { key: 'purchasePoint',    label: 'Purchase Point',    options: distinctValues(o, (r) => r.purchasePoint) },
      { key: 'city',             label: 'City',          options: distinctValues(o, (r) => r.city) },
      { key: 'deliveryMethod',   label: 'Delivery Method',   options: distinctValues(o, (r) => r.deliveryMethod) },
      { key: 'deliveryStatus',   label: 'Delivery Status',   options: distinctValues(o, (r) => r.deliveryStatus) },
      { key: 'paymentMethod',    label: 'Payment Method',    options: distinctValues(o, (r) => r.paymentMethod) },
      { key: 'customerGroup',    label: 'Customer Group',    options: distinctValues(o, (r) => r.customerGroup) },
      { key: 'orderFulfillment', label: 'Order Fulfillment', options: distinctValues(o, (r) => r.orderFulfillment) },
    ];
  }, [data]);

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 bg-ink-900/30 backdrop-blur-sm" onClick={onClose} />
      <aside className="relative w-full max-w-md h-full bg-white shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-ink-100 flex items-center">
          <div>
            <div className="font-display text-lg">Global Filters</div>
            <div className="text-xs text-ink-400">Applies across every page</div>
          </div>
          <button onClick={onClose} className="ml-auto p-1.5 rounded-md hover:bg-ink-50" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink-600 mb-1">Date range</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={filters.dateFrom ?? ''}
                onChange={(e) => setFilter('dateFrom', e.target.value || undefined)}
                className="flex-1 rounded-lg border border-ink-200 px-2.5 py-1.5 text-sm"
              />
              <input
                type="date"
                value={filters.dateTo ?? ''}
                onChange={(e) => setFilter('dateTo', e.target.value || undefined)}
                className="flex-1 rounded-lg border border-ink-200 px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>

          {fields.map((f) => (
            <div key={String(f.key)}>
              <label className="block text-xs font-medium text-ink-600 mb-1">{f.label}</label>
              <select
                value={(filters[f.key] as string) ?? ''}
                onChange={(e) => setFilter(f.key, e.target.value || undefined)}
                className="w-full rounded-lg border border-ink-200 px-2.5 py-1.5 text-sm bg-white"
              >
                <option value="">All</option>
                {f.options.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <div className="px-5 py-4 border-t border-ink-100 flex gap-2">
          <button
            onClick={() => { reset(); }}
            className="flex-1 rounded-lg border border-ink-200 px-3 py-2 text-sm hover:bg-ink-50"
          >
            Clear all
          </button>
          <button
            onClick={onClose}
            className="flex-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white px-3 py-2 text-sm font-medium"
          >
            Apply
          </button>
        </div>
      </aside>
    </div>
  );
}
