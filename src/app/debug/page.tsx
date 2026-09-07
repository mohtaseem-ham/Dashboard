'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import useSWR from 'swr';
import { PageShell } from '@/components/ui/PageShell';
import { formatAEDCurrency, formatNumber, dateToISO } from '@/lib/utils/format';

const fetcher = (u: string) => fetch(u).then((r) => r.json());

interface OrdersAudit {
  window: { from: string | null; to: string | null };
  totals: { rowsFetched: number; paymentFailed: number; cleanedTotal: number; cleanedWithoutDate: number };
  inWindow: {
    orderCount: number;
    ordersIncludingCancelled: number;
    cancelledCount: number;
    paymentFailedInWindow: number;
    cleanedRowsMissingDate: number;
    totalSales: number; cancelledSales: number; netSales: number;
  };
  paymentFailedExamples: Array<{ orderNumber: string; orderFulfillment: string; date: Date | null; total: number }>;
  cancelledExamples: Array<{ orderNumber: string; orderFulfillment: string; date: Date | null; total: number }>;
  rowsMissingDateExamples: Array<{ orderNumber: string; total: number }>;
  perDay: Array<{ date: string; count: number; sales: number }>;
}

interface ItemsAudit {
  totals: { rowsFetched: number; rowsWithDate: number; rowsWithoutDate: number };
  inWindow: { rowCount: number; totalQuantity: number; totalAmount: number };
  monthKeysPresent: string[];
  first10Raw: Array<{ orderNumber: string; sku: string; productName: string; quantity: number; amount: number; date: Date | null }>;
  last10Raw: Array<{ orderNumber: string; sku: string; productName: string; quantity: number; amount: number; date: Date | null }>;
}

interface ChatAudit {
  chatSale: {
    rowsFetched: number; rowsWithDate: number; rowsWithoutDate: number;
    rowsInWindow: number; sumInWindow: number;
    monthKeys: string[];
    examples: Array<{ contact: string; date: Date | null; month: string; monthKey: string; value: number }>;
  };
  chatTarget: { rowsFetched: number; rows: Array<{ month: string; monthKey: string; target: number; achieved: number }> };
  directTarget: { rowsFetched: number; rows: Array<{ month: string; monthKey: string; year: number | null; target: number; achieved: number; previousYearAchieved: number }> };
  missedChats: { rowsFetched: number; rows: Array<{ month: string; monthKey: string; total: number; attended: number; missed: number; converted: number }> };
}

export default function DebugPage() {
  const searchParams = useSearchParams();
  const [from, setFrom] = useState(searchParams.get('from') || '2026-05-01');
  const [to, setTo] = useState(searchParams.get('to') || '2026-05-31');
  const qs = `from=${from}&to=${to}`;
  const { data, isLoading } = useSWR<{ ok: boolean; data: { ordersAudit: OrdersAudit; itemsAudit: ItemsAudit; chatAudit: ChatAudit; warnings: string[] } }>(
    `/api/debug?${qs}`,
    fetcher,
    { revalidateOnFocus: false }
  );

  return (
    <PageShell title="Data Audit" subtitle="Shows raw vs parsed vs filtered counts so you can pinpoint where rows are getting dropped.">
      <div className="rounded-xl2 bg-white border border-ink-100 shadow-card px-4 py-3 mb-5 flex gap-3 items-end">
        <div>
          <div className="text-[11px] font-medium text-ink-500 uppercase tracking-wider mb-1">From</div>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-md border border-ink-200 px-2 py-1.5 text-sm" />
        </div>
        <div>
          <div className="text-[11px] font-medium text-ink-500 uppercase tracking-wider mb-1">To</div>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-md border border-ink-200 px-2 py-1.5 text-sm" />
        </div>
      </div>

      {isLoading && !data && <div className="text-ink-400">Loading audit…</div>}
      {data?.ok && data.data && (
        <>
          {/* ───── Orders audit ───── */}
          <section className="mb-8 bg-white rounded-xl2 shadow-card border border-ink-100 p-5">
            <h2 className="text-sm font-semibold text-ink-900 uppercase tracking-wider mb-4">Orders (Order DetailsV2)</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
              <Stat label="Rows fetched from sheet" value={formatNumber(data.data.ordersAudit.totals.rowsFetched)} />
              <Stat label="Excluded as payment-failed" value={formatNumber(data.data.ordersAudit.totals.paymentFailed)} tone="warn" />
              <Stat label="Clean rows (after exclusion)" value={formatNumber(data.data.ordersAudit.totals.cleanedTotal)} />
              <Stat label="Clean rows missing a date" value={formatNumber(data.data.ordersAudit.totals.cleanedWithoutDate)} tone="warn" />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
              <Stat label="Orders in window (incl. cancelled)" value={formatNumber(data.data.ordersAudit.inWindow.orderCount)} tone="ok" />
              <Stat label="Cancelled in window" value={formatNumber(data.data.ordersAudit.inWindow.cancelledCount)} tone="danger" />
              <Stat label="Total Sales (window)" value={formatAEDCurrency(data.data.ordersAudit.inWindow.totalSales)} tone="ok" />
              <Stat label="Cancelled Sales (window)" value={formatAEDCurrency(data.data.ordersAudit.inWindow.cancelledSales)} tone="danger" />
              <Stat label="Net Sales (window)" value={formatAEDCurrency(data.data.ordersAudit.inWindow.netSales)} />
              <Stat label="Payment-failed in window (excluded)" value={formatNumber(data.data.ordersAudit.inWindow.paymentFailedInWindow)} tone="warn" />
              <Stat label="Clean rows in window missing a date" value={formatNumber(data.data.ordersAudit.inWindow.cleanedRowsMissingDate)} tone="warn" />
            </div>

            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-medium text-ink-700">Per-day breakdown ({data.data.ordersAudit.perDay.length} days)</summary>
              <table className="mt-2 w-full text-sm">
                <thead className="text-xs uppercase tracking-wider text-ink-500">
                  <tr><th className="text-left py-1">Date</th><th className="text-right">Orders</th><th className="text-right">Sales</th></tr>
                </thead>
                <tbody>
                  {data.data.ordersAudit.perDay.map((d) => (
                    <tr key={d.date} className="border-t border-ink-100">
                      <td className="py-1">{d.date}</td>
                      <td className="text-right tabular-nums">{formatNumber(d.count)}</td>
                      <td className="text-right tabular-nums">{formatAEDCurrency(d.sales)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>

            {data.data.ordersAudit.cancelledExamples.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-medium text-ink-700">Cancelled order examples (up to 10)</summary>
                <Table rows={data.data.ordersAudit.cancelledExamples} cols={['orderNumber', 'orderFulfillment', 'date', 'total']} />
              </details>
            )}

            {data.data.ordersAudit.paymentFailedExamples.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-medium text-ink-700">Excluded payment-failed examples (up to 5)</summary>
                <Table rows={data.data.ordersAudit.paymentFailedExamples} cols={['orderNumber', 'orderFulfillment', 'date', 'total']} />
              </details>
            )}

            {data.data.ordersAudit.rowsMissingDateExamples.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-medium text-warn-700">Clean rows missing a date (up to 5)</summary>
                <Table rows={data.data.ordersAudit.rowsMissingDateExamples} cols={['orderNumber', 'total']} />
              </details>
            )}
          </section>

          {/* ───── Order Items audit ───── */}
          <section className="mb-8 bg-white rounded-xl2 shadow-card border border-ink-100 p-5">
            <h2 className="text-sm font-semibold text-ink-900 uppercase tracking-wider mb-4">Order Items (Order Details Dump)</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
              <Stat label="Rows fetched" value={formatNumber(data.data.itemsAudit.totals.rowsFetched)} />
              <Stat label="Rows with a parseable date" value={formatNumber(data.data.itemsAudit.totals.rowsWithDate)} />
              <Stat label="Rows missing a date" value={formatNumber(data.data.itemsAudit.totals.rowsWithoutDate)} tone="warn" />
              <Stat label="Rows in window" value={formatNumber(data.data.itemsAudit.inWindow.rowCount)} tone={data.data.itemsAudit.inWindow.rowCount > 0 ? 'ok' : 'danger'} />
              <Stat label="Quantity Sold (window)" value={formatNumber(data.data.itemsAudit.inWindow.totalQuantity)} tone={data.data.itemsAudit.inWindow.totalQuantity > 0 ? 'ok' : 'danger'} />
              <Stat label="Item Amount (window)" value={formatAEDCurrency(data.data.itemsAudit.inWindow.totalAmount)} />
            </div>
            <div className="text-xs text-ink-600 mb-3">
              Months present in the Dump sheet: <span className="font-semibold">{data.data.itemsAudit.monthKeysPresent.join(', ') || 'None'}</span>
            </div>
            <details>
              <summary className="cursor-pointer text-sm font-medium text-ink-700">First 10 rows</summary>
              <Table rows={data.data.itemsAudit.first10Raw} cols={['orderNumber','sku','productName','quantity','amount','date']} />
            </details>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-medium text-ink-700">Last 10 rows</summary>
              <Table rows={data.data.itemsAudit.last10Raw} cols={['orderNumber','sku','productName','quantity','amount','date']} />
            </details>
          </section>

          {/* ───── Chat audit ───── */}
          <section className="mb-8 bg-white rounded-xl2 shadow-card border border-ink-100 p-5">
            <h2 className="text-sm font-semibold text-ink-900 uppercase tracking-wider mb-4">Chat Sale (Chat Sale sheet)</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
              <Stat label="Rows fetched" value={formatNumber(data.data.chatAudit.chatSale.rowsFetched)} />
              <Stat label="Rows with a parseable date" value={formatNumber(data.data.chatAudit.chatSale.rowsWithDate)} />
              <Stat label="Rows missing a date" value={formatNumber(data.data.chatAudit.chatSale.rowsWithoutDate)} tone="warn" />
              <Stat label="Rows in window" value={formatNumber(data.data.chatAudit.chatSale.rowsInWindow)} tone="ok" />
              <Stat label="Sum of Value in window" value={formatAEDCurrency(data.data.chatAudit.chatSale.sumInWindow)} tone="ok" />
            </div>
            <div className="text-xs text-ink-600 mb-2">monthKeys present: {data.data.chatAudit.chatSale.monthKeys.join(', ') || '—'}</div>
            <details>
              <summary className="cursor-pointer text-sm font-medium text-ink-700">First 10 chat sale rows</summary>
              <Table rows={data.data.chatAudit.chatSale.examples} cols={['contact','date','month','monthKey','value']} />
            </details>
          </section>

          <section className="mb-8 bg-white rounded-xl2 shadow-card border border-ink-100 p-5">
            <h2 className="text-sm font-semibold text-ink-900 uppercase tracking-wider mb-4">Chat Target sheet (all rows)</h2>
            <Stat label="Rows fetched" value={formatNumber(data.data.chatAudit.chatTarget.rowsFetched)} />
            <Table rows={data.data.chatAudit.chatTarget.rows} cols={['month','monthKey','target','achieved']} />
          </section>

          <section className="mb-8 bg-white rounded-xl2 shadow-card border border-ink-100 p-5">
            <h2 className="text-sm font-semibold text-ink-900 uppercase tracking-wider mb-4">Direct Target 2026 sheet (all rows)</h2>
            <Table rows={data.data.chatAudit.directTarget.rows} cols={['month','monthKey','year','target','achieved','previousYearAchieved']} />
          </section>

          <section className="mb-8 bg-white rounded-xl2 shadow-card border border-ink-100 p-5">
            <h2 className="text-sm font-semibold text-ink-900 uppercase tracking-wider mb-4">Missed Chats sheet (all rows)</h2>
            <Table rows={data.data.chatAudit.missedChats.rows} cols={['month','monthKey','total','attended','missed','converted']} />
          </section>
        </>
      )}
    </PageShell>
  );
}

function Stat({ label, value, tone = 'neutral' }: { label: string; value: string; tone?: 'neutral' | 'ok' | 'warn' | 'danger' }) {
  const cls =
    tone === 'ok' ? 'border-l-4 border-success-500' :
    tone === 'warn' ? 'border-l-4 border-warn-500' :
    tone === 'danger' ? 'border-l-4 border-danger-500' : '';
  return (
    <div className={`bg-ink-50 rounded-md px-3 py-2 ${cls}`}>
      <div className="text-[10px] uppercase tracking-wider text-ink-500 font-medium">{label}</div>
      <div className="text-sm font-semibold text-ink-900 tabular-nums">{value}</div>
    </div>
  );
}

function Table({ rows, cols }: { rows: Array<Record<string, unknown>>; cols: string[] }) {
  if (rows.length === 0) return <div className="text-sm text-ink-400 py-2">No rows</div>;
  return (
    <div className="overflow-x-auto mt-2">
      <table className="w-full text-sm">
        <thead className="text-[10px] uppercase tracking-wider text-ink-500">
          <tr>
            {cols.map((c) => <th key={c} className="text-left py-1 px-2">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-ink-100">
              {cols.map((c) => (
                <td key={c} className="py-1 px-2">
                  {(() => {
                    const v = r[c];
                    if (v == null) return <span className="text-ink-300">—</span>;
                    if (v instanceof Date) return dateToISO(v);
                    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 10);
                    if (typeof v === 'number') return v.toLocaleString();
                    return String(v);
                  })()}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
