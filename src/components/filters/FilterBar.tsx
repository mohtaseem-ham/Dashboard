'use client';

import { useMemo } from 'react';
import { useSheetData } from './DataContext';
import { useFilters } from './FilterContext';
import { distinctValues } from '@/lib/filters/apply';
import type { DashboardFilters } from '@/lib/filters/apply';
import { X } from 'lucide-react';

type FieldKey =
  | 'dateRange' | 'month' | 'year'
  | 'source' | 'campaign' | 'device'
  | 'productCategory' | 'subCategory1' | 'subCategory2'
  | 'purchasePoint' | 'city'
  | 'deliveryMethod' | 'deliveryStatus' | 'paymentMethod'
  | 'customerGroup' | 'orderFulfillment';

interface Props {
  fields: FieldKey[];
}

const LABEL: Record<Exclude<FieldKey, 'dateRange'>, string> = {
  month: 'Month',
  year: 'Year',
  source: 'Source',
  campaign: 'Campaign',
  device: 'Device',
  productCategory: 'Category',
  subCategory1: 'Sub Cat 1',
  subCategory2: 'Sub Cat 2',
  purchasePoint: 'Purchase Point',
  city: 'City',
  deliveryMethod: 'Delivery Method',
  deliveryStatus: 'Delivery Status',
  paymentMethod: 'Payment Method',
  customerGroup: 'Customer Group',
  orderFulfillment: 'Fulfillment',
};

const fieldStyles = 'rounded-md border border-ink-200 px-2.5 py-1.5 text-sm bg-white w-full focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500';

export function FilterBar({ fields }: Props) {
  const { data } = useSheetData();
  const { filters, setFilter, reset } = useFilters();

  const opts = useMemo(() => {
    if (!data) return {} as Record<string, string[]>;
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
    return {
      month:           Array.from(monthsSet).sort(),
      year:            Array.from(yearsSet).sort(),
      source:          distinctValues(i, (r) => r.source),
      campaign:        distinctValues(i, (r) => r.campaign),
      device:          distinctValues(i, (r) => r.device),
      productCategory: distinctValues(i, (r) => r.productCategory),
      subCategory1:    distinctValues(i, (r) => r.subCategory1),
      subCategory2:    distinctValues(i, (r) => r.subCategory2),
      purchasePoint:   distinctValues(o, (r) => r.purchasePoint),
      city:            distinctValues(o, (r) => r.city),
      deliveryMethod:  distinctValues(o, (r) => r.deliveryMethod),
      deliveryStatus:  distinctValues(o, (r) => r.deliveryStatus),
      paymentMethod:   distinctValues(o, (r) => r.paymentMethod),
      customerGroup:   distinctValues(o, (r) => r.customerGroup),
      orderFulfillment:distinctValues(o, (r) => r.orderFulfillment),
    };
  }, [data]);

  const activeCount = Object.keys(filters).length;

  return (
    <div className="rounded-xl2 bg-white border border-ink-100 shadow-card px-4 py-3 mb-5">
      <div className="flex items-center mb-3">
        <h2 className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider">Filters</h2>
        {activeCount > 0 && (
          <button
            onClick={reset}
            className="ml-auto inline-flex items-center gap-1.5 text-xs text-ink-500 hover:text-danger-700 px-2 py-1 rounded-md hover:bg-danger-50 transition"
          >
            <X size={14} /> Clear {activeCount} filter{activeCount > 1 ? 's' : ''}
          </button>
        )}
      </div>

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
        {fields.includes('dateRange') && (
          <div className="col-span-2 sm:col-span-2 md:col-span-2 lg:col-span-2">
            <div className="text-[11px] font-medium text-ink-500 uppercase tracking-wider mb-1">Date Range</div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="date"
                value={filters.dateFrom ?? ''}
                onChange={(e) => setFilter('dateFrom', e.target.value || undefined)}
                className={fieldStyles}
              />
              <input
                type="date"
                value={filters.dateTo ?? ''}
                onChange={(e) => setFilter('dateTo', e.target.value || undefined)}
                className={fieldStyles}
              />
            </div>
          </div>
        )}

        {fields.filter((f): f is Exclude<FieldKey, 'dateRange'> => f !== 'dateRange').map((field) => {
          const list = opts[field] ?? [];
          const current = (filters as Record<string, string | undefined>)[field] ?? '';
          return (
            <div key={field}>
              <div className="text-[11px] font-medium text-ink-500 uppercase tracking-wider mb-1 truncate" title={LABEL[field]}>{LABEL[field]}</div>
              <select
                value={current}
                onChange={(e) => setFilter(field as keyof DashboardFilters, e.target.value || undefined)}
                className={fieldStyles}
              >
                <option value="">All</option>
                {list.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
          );
        })}
      </div>
    </div>
  );
}
