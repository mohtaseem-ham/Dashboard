'use client';

import { useMemo } from 'react';
import { useSheetData } from '@/components/filters/DataContext';
import { useFilters } from '@/components/filters/FilterContext';
import {
  applyToOrders,
  applyToOrderItems,
  applyToTargets,
  applyToChatSales,
  applyToTotalChats,
  applyToChatTargets,
  applyToMissedChats,
} from '@/lib/filters/apply';
import {
  excludePaymentFailedOrders,
  excludePaymentFailedItems,
} from '@/lib/filters/paymentStatus';
import type { DashboardFilters } from '@/lib/filters/apply';

/** Strip the time-window keys from filters so we only apply non-date filters. */
function withoutDateFilters(f: DashboardFilters): DashboardFilters {
  const { dateFrom: _df, dateTo: _dt, month: _m, year: _y, ...rest } = f;
  void _df; void _dt; void _m; void _y;
  return rest;
}

/**
 * Returns sheet rows after applying:
 *  1. Payment-failed exclusion (global rule)
 *  2. User-selected dashboard filters
 *
 *  - `orders` / `orderItems`     → all filters, payment-failed excluded
 *  - `ordersAll`                 → all filters, includes payment-failed (Ops page)
 *  - `ordersForPeriod`           → ALL non-date filters, payment-failed excluded.
 *    Use this with deriveWindows() so the previous period actually contains data.
 */
export function useFilteredData() {
  const { data } = useSheetData();
  const { filters } = useFilters();
  return useMemo(() => {
    if (!data) return null;
    const cleanOrders = excludePaymentFailedOrders(data.orders);
    const cleanItems  = excludePaymentFailedItems(data.orderItems, data.orders);
    const noDate = withoutDateFilters(filters);
    return {
      // ---- KPI-safe (filters + payment-failed exclusion) ----
      orders:           applyToOrders(cleanOrders, filters),
      orderItems:       applyToOrderItems(cleanItems, filters),
      // ---- non-date-filtered (for period comparison math) ----
      ordersForPeriod:      applyToOrders(cleanOrders, noDate),
      orderItemsForPeriod:  applyToOrderItems(cleanItems, noDate),
      // ---- raw, filter-only (Ops needs cancelled / failed rows) ----
      ordersAll:        applyToOrders(data.orders, filters),
      // ---- non-order sheets, filtered ----
      targets:      applyToTargets(data.targets, filters),
      chatSales:    applyToChatSales(data.chatSales, filters),
      totalChats:   applyToTotalChats(data.totalChats, filters),
      chatTargets:  applyToChatTargets(data.chatTargets, filters),
      missedChats:  applyToMissedChats(data.missedChats, filters),
      // ---- raw sheets for YoY / period math ----
      rawTargets:      data.targets,
      rawChatTargets:  data.chatTargets,
      // ---- meta ----
      excludedFailedCount: data.orders.length - cleanOrders.length,
    };
  }, [data, filters]);
}
