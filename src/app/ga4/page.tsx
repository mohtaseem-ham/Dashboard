'use client';

import useSWR from 'swr';
import { useMemo, useState } from 'react';
import { PageShell } from '@/components/ui/PageShell';
import { KpiCard } from '@/components/kpi/KpiCard';
import { Grid, SectionTitle } from '@/components/ui/Section';
import { ChartCard } from '@/components/charts/ChartCard';
import { TrendLineChart } from '@/components/charts/TrendLineChart';
import { CategoryBarChart } from '@/components/charts/CategoryBarChart';
import { DonutChart } from '@/components/charts/DonutChart';
import { FunnelChart } from '@/components/charts/FunnelChart';
import {
  formatAEDCurrency,
  formatNumber,
  formatPct,
  calculatePreviousPeriodGrowth,
} from '@/lib/utils/format';
import type { Ga4Bundle } from '@/lib/ga4/types';
import { AlertCircle, Download } from 'lucide-react';
import { useSheetData } from '@/components/filters/DataContext';
import { excludePaymentFailedOrders } from '@/lib/filters/paymentStatus';
import { calcOrderKpis } from '@/lib/kpi/orders';

const fetcher = (u: string) => fetch(u).then((r) => r.json());

function defaultRange() {
  const end = new Date();
  const start = new Date(end.getTime() - 29 * 86400000);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

function fmtRange(r: { startDate: string; endDate: string }): string {
  const fmt = (iso: string) => {
    const d = new Date(iso + 'T00:00:00Z');
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  if (r.startDate === r.endDate) return fmt(r.startDate);
  return `${fmt(r.startDate)} – ${fmt(r.endDate)}`;
}

export default function Ga4Page() {
  const [range, setRange] = useState(defaultRange());
  const [dimFilter, setDimFilter] = useState({
    sourceMedium: '', campaign: '', device: '', landingPage: '', city: '', country: '',
  });

  const { data, isLoading } = useSWR<{ ok: boolean; data: Ga4Bundle }>(
    `/api/ga4?startDate=${range.startDate}&endDate=${range.endDate}`,
    fetcher,
    { revalidateOnFocus: false }
  );

  // ── Sheet-derived KPIs (override GA4 purchases / revenue / conversion) ────
  // Purchases + Revenue are more accurate from the Order DetailsV2 sheet
  // than from GA4 (which under-counts due to tracking/attribution gaps).
  // Conversion Rate becomes sheet-orders / GA4-sessions × 100.
  const { data: sheetData } = useSheetData();
  const sheetKpis = useMemo(() => {
    if (!sheetData || !data?.data) return null;
    const clean = excludePaymentFailedOrders(sheetData.orders);
    const from = new Date(range.startDate + 'T00:00:00Z');
    const to   = new Date(range.endDate   + 'T23:59:59Z');
    const cur  = clean.filter((o) => o.purchaseDate && o.purchaseDate >= from && o.purchaseDate <= to);
    const p    = data.data.previousRange;
    const pFrom = new Date(p.startDate + 'T00:00:00Z');
    const pTo   = new Date(p.endDate   + 'T23:59:59Z');
    const prev  = clean.filter((o) => o.purchaseDate && o.purchaseDate >= pFrom && o.purchaseDate <= pTo);
    const k    = calcOrderKpis(cur);
    const kPrv = calcOrderKpis(prev);
    // Net orders/sales exclude cancelled — these are the "real" purchases.
    const netOrdersCur = Math.max(0, k.totalOrders    - k.cancelledOrders);
    const netOrdersPrv = Math.max(0, kPrv.totalOrders - kPrv.cancelledOrders);
    const sessionsCur  = data.data.kpis.sessions;
    const convRate     = sessionsCur ? (netOrdersCur / sessionsCur) * 100 : 0;
    const sessionsPrv  = data.data.previousKpis.sessions;
    const convPrv      = sessionsPrv ? (netOrdersPrv / sessionsPrv) * 100 : 0;
    return {
      purchases:  netOrdersCur,
      revenue:    k.netSales,
      convRate,
      purchasesPrev: netOrdersPrv,
      revenuePrev:   kPrv.netSales,
      convRatePrev:  convPrv,
      dPurchases: calculatePreviousPeriodGrowth(netOrdersCur, netOrdersPrv),
      dRevenue:   calculatePreviousPeriodGrowth(k.netSales,   kPrv.netSales),
      dConv:      calculatePreviousPeriodGrowth(convRate,     convPrv),
    };
  }, [sheetData, data, range.startDate, range.endDate]);

  // Client-side dimension filters (best-effort since GA4 returns aggregated rows per dimension)
  const filterRows = useMemo(() => {
    if (!data?.data) return null;
    const apply = (rows: typeof data.data.sourceMedium, key: keyof typeof dimFilter) =>
      dimFilter[key] ? rows.filter((r) => r.label.toLowerCase().includes(dimFilter[key].toLowerCase())) : rows;
    return {
      sourceMedium: apply(data.data.sourceMedium, 'sourceMedium'),
      campaign:     apply(data.data.campaign,     'campaign'),
      device:       apply(data.data.device,       'device'),
      landingPage:  apply(data.data.landingPage,  'landingPage'),
      city:         apply(data.data.city,         'city'),
      country:      apply(data.data.country,      'country'),
    };
  }, [data, dimFilter]);

  // Export the comparison table as a spreadsheet. Values are written as raw
  // numbers (not formatted strings) and the delta column is a live Excel
  // formula, so editing a figure recalculates the % change in place.
  async function downloadComparisonExcel() {
    if (!data?.data) return;
    const XLSX = await import('xlsx');
    const rows = buildComparisonRows(data.data, sheetKpis);
    const curLabel = fmtRange(data.data.range);
    const prvLabel = fmtRange(data.data.previousRange);

    const unitOf = (f: Fmt) => (f === 'currency' ? 'AED' : f === 'pct' || f === 'pct2' ? '%' : 'count');

    const aoa: (string | number | null)[][] = [
      ['GA4 Comparison — Chattels & More'],
      ['Generated', new Date().toLocaleString('en-GB')],
      [],
      ['Current period', curLabel],
      ['Previous year', prvLabel],
      [],
      ['Metric', 'Unit', curLabel, prvLabel, 'Δ vs prev year', 'Source'],
    ];
    const headerRow = aoa.length;            // 1-indexed row of the header
    for (const r of rows) {
      aoa.push([
        r.label,
        unitOf(r.fmt),
        Number.isFinite(r.cur) ? r.cur : null,
        Number.isFinite(r.prev) ? r.prev : null,
        null,                                 // filled with a formula below
        r.hint ? 'Order DetailsV2 (sheet)' : 'GA4',
      ]);
    }

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    // Delta column = live formula against the two value columns.
    for (let i = 0; i < rows.length; i++) {
      const excelRow = headerRow + 1 + i;
      const addr = `E${excelRow}`;
      ws[addr] = {
        t: 'n',
        f: `IFERROR((C${excelRow}-D${excelRow})/D${excelRow},"")`,
        z: '0.0%',
      };
    }
    ws['!cols'] = [{ wch: 20 }, { wch: 8 }, { wch: 22 }, { wch: 22 }, { wch: 16 }, { wch: 24 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'GA4 Comparison');
    const slug = (t: string) => t.replace(/\s+/g, '_').replace(/[^\w\-]/g, '');
    XLSX.writeFile(wb, `ga4-comparison-${slug(curLabel)}.xlsx`);
  }

  return (
    <PageShell title="Website Analytics (GA4)" subtitle="Live GA4 metrics — or sample data if credentials are not yet set up.">
      {data?.data?.source === 'mock' && (
        <div className="mb-4 rounded-xl2 border border-warn-500/30 bg-warn-50 px-4 py-3 text-sm text-warn-700 flex gap-2">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="font-semibold mb-1">Showing sample data — live GA4 is not connected.</div>
            {data.data.warnings.length > 0 && (
              <div className="mb-2">
                <div className="text-xs uppercase tracking-wider font-semibold text-warn-800 mb-1">Reason from server:</div>
                {data.data.warnings.map((w, i) => (
                  <div key={i} className="text-[12px] font-mono bg-white/60 rounded px-2 py-1 mb-1 break-all">{w}</div>
                ))}
              </div>
            )}
            <div className="text-[12px] text-warn-700">
              Live requires either <strong>service account</strong> (<code>GA4_SERVICE_ACCOUNT_JSON</code>) OR <strong>OAuth</strong>
              (<code>GA4_OAUTH_CLIENT_ID</code>, <code>GA4_OAUTH_CLIENT_SECRET</code>, <code>GA4_OAUTH_REFRESH_TOKEN</code>) — plus <code>GA4_PROPERTY_ID</code> in every case.
            </div>
          </div>
        </div>
      )}

      {/* Filter bar */}
      <div className="rounded-xl2 bg-white border border-ink-100 shadow-card px-4 py-3 mb-5 flex flex-wrap items-end gap-3">
        <div>
          <div className="text-[11px] font-medium text-ink-500 uppercase tracking-wider mb-1">From</div>
          <input
            type="date"
            value={range.startDate}
            onChange={(e) => setRange({ ...range, startDate: e.target.value })}
            className="rounded-md border border-ink-200 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
          />
        </div>
        <div>
          <div className="text-[11px] font-medium text-ink-500 uppercase tracking-wider mb-1">To</div>
          <input
            type="date"
            value={range.endDate}
            onChange={(e) => setRange({ ...range, endDate: e.target.value })}
            className="rounded-md border border-ink-200 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
          />
        </div>
        {(['sourceMedium','campaign','device','landingPage','city','country'] as const).map((k) => (
          <div key={k}>
            <div className="text-[11px] font-medium text-ink-500 uppercase tracking-wider mb-1">{k}</div>
            <input
              type="text"
              placeholder="contains…"
              value={dimFilter[k]}
              onChange={(e) => setDimFilter({ ...dimFilter, [k]: e.target.value })}
              className="rounded-md border border-ink-200 px-2 py-1.5 text-sm min-w-[140px] focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
            />
          </div>
        ))}
      </div>

      {/* Comparison window banner — makes the year-over-year window explicit */}
      {data?.data && (
        <div className="mb-4 rounded-lg bg-teal-50 border border-teal-200 px-4 py-2 text-xs text-teal-800 inline-flex items-center gap-2">
          <span className="font-semibold">Comparing:</span>
          <span className="font-mono">{fmtRange(data.data.range)}</span>
          <span className="text-teal-500">→ vs prev year →</span>
          <span className="font-mono">{fmtRange(data.data.previousRange)}</span>
        </div>
      )}

      {isLoading && !data && <div className="text-ink-400">Loading GA4…</div>}
      {data?.data && filterRows && (() => {
        const k = data.data.kpis;
        const d = data.data.deltas;
        return (
          <>
            <Grid cols={5}>
              <KpiCard label="Users"           value={formatNumber(k.users)} tone="accent" delta={d.users} deltaLabel="vs prev year" />
              <KpiCard label="New Users"       value={formatNumber(k.newUsers)} delta={d.newUsers} deltaLabel="vs prev year" />
              <KpiCard label="Returning Users" value={formatNumber(k.returningUsers)} delta={d.returningUsers} deltaLabel="vs prev year" />
              <KpiCard label="Sessions"        value={formatNumber(k.sessions)} delta={d.sessions} deltaLabel="vs prev year" />
              <KpiCard label="Engaged Sessions" value={formatNumber(k.engagedSessions)} delta={d.engagedSessions} deltaLabel="vs prev year" />
              <KpiCard label="Engagement Rate" value={formatPct(k.engagementRate)} tone={k.engagementRate >= 50 ? 'success' : 'warn'} delta={d.engagementRate} deltaLabel="vs prev year" />
              <KpiCard label="Bounce Rate"     value={formatPct(k.bounceRate)} tone={k.bounceRate <= 50 ? 'success' : 'danger'} delta={d.bounceRate} deltaLabel="vs prev year" goodWhenPositive={false} />
              <KpiCard label="Views"           value={formatNumber(k.views)} delta={d.views} deltaLabel="vs prev year" />
              <KpiCard label="Add to Cart"     value={formatNumber(k.addToCart)} delta={d.addToCart} deltaLabel="vs prev year" />
              <KpiCard label="Begin Checkout"  value={formatNumber(k.beginCheckout)} delta={d.beginCheckout} deltaLabel="vs prev year" />
              <KpiCard
                label="Purchases"
                hint="From Order DetailsV2 · net of cancellations"
                value={formatNumber(sheetKpis?.purchases ?? k.purchases)}
                tone="success"
                delta={sheetKpis?.dPurchases ?? d.purchases}
                deltaLabel="vs prev year"
              />
              <KpiCard
                label="Revenue"
                hint="From Order DetailsV2 · net sales in AED"
                value={formatAEDCurrency(sheetKpis?.revenue ?? k.purchaseRevenue)}
                tone="teal"
                delta={sheetKpis?.dRevenue ?? d.purchaseRevenue}
                deltaLabel="vs prev year"
              />
              <KpiCard
                label="Conversion Rate"
                hint="Sheet orders ÷ GA4 sessions"
                value={formatPct(sheetKpis?.convRate ?? k.conversionRate, 2)}
                tone="success"
                delta={sheetKpis?.dConv ?? d.conversionRate}
                deltaLabel="vs prev year"
              />
            </Grid>

            <SectionTitle
              right={
                <button
                  type="button"
                  onClick={downloadComparisonExcel}
                  className="inline-flex items-center gap-1.5 rounded-md border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50 hover:border-ink-300 transition-colors"
                >
                  <Download size={13} />
                  Download Excel
                </button>
              }
            >
              Comparison table
            </SectionTitle>
            <ComparisonTable
              currentLabel={fmtRange(data.data.range)}
              previousLabel={fmtRange(data.data.previousRange)}
              rows={buildComparisonRows(data.data, sheetKpis)}
            />

            <SectionTitle>Trends</SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ChartCard title="Users trend">
                <TrendLineChart
                  data={data.data.trend}
                  xKey="date"
                  series={[
                    { key: 'users', label: 'Users', type: 'number' },
                    { key: 'newUsers', label: 'New users', type: 'number' },
                  ]}
                />
              </ChartCard>
              <ChartCard title="Sessions trend">
                <TrendLineChart
                  data={data.data.trend}
                  xKey="date"
                  series={[{ key: 'sessions', label: 'Sessions', type: 'number' }]}
                />
              </ChartCard>
            </div>

            <SectionTitle>Acquisition</SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ChartCard title="Source / Medium — revenue" height={340}>
                <CategoryBarChart
                  data={filterRows.sourceMedium.map((r) => ({ label: r.label, value: r.revenue }))}
                />
              </ChartCard>
              <ChartCard title="Campaign — revenue" height={340}>
                <CategoryBarChart
                  data={filterRows.campaign.map((r) => ({ label: r.label, value: r.revenue }))}
                />
              </ChartCard>
              <ChartCard title="Device performance" height={300}>
                <DonutChart data={filterRows.device.map((r) => ({ label: r.label, value: r.sessions }))} type="number" />
              </ChartCard>
              <ChartCard title="Landing pages — users" height={340}>
                <CategoryBarChart
                  data={filterRows.landingPage.map((r) => ({ label: r.label, value: r.users }))}
                  type="number"
                />
              </ChartCard>
            </div>

            <SectionTitle>Ecommerce funnel</SectionTitle>
            <ChartCard title="Views → Purchase" height={320}>
              <FunnelChart steps={data.data.funnel} />
            </ChartCard>

            <SectionTitle>Geography</SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ChartCard title="Top cities — users" height={320}>
                <CategoryBarChart data={filterRows.city.map((r) => ({ label: r.label, value: r.users }))} type="number" />
              </ChartCard>
              <ChartCard title="Countries — users" height={320}>
                <CategoryBarChart data={filterRows.country.map((r) => ({ label: r.label, value: r.users }))} type="number" />
              </ChartCard>
            </div>
          </>
        );
      })()}
    </PageShell>
  );
}

// ─── Comparison table ─────────────────────────────────────────────────────
type Fmt = 'number' | 'currency' | 'pct' | 'pct2';
interface CompareRow {
  label: string;
  cur: number;
  prev: number;
  delta: number;
  fmt: Fmt;
  goodWhenPositive?: boolean;
  hint?: string;
}

function buildComparisonRows(g: Ga4Bundle, s: {
  purchases: number; revenue: number; convRate: number;
  purchasesPrev: number; revenuePrev: number; convRatePrev: number;
  dPurchases: number; dRevenue: number; dConv: number;
} | null): CompareRow[] {
  const rows: CompareRow[] = [
    { label: 'Users',            cur: g.kpis.users,           prev: g.previousKpis.users,           delta: g.deltas.users,           fmt: 'number' },
    { label: 'New Users',        cur: g.kpis.newUsers,        prev: g.previousKpis.newUsers,        delta: g.deltas.newUsers,        fmt: 'number' },
    { label: 'Returning Users',  cur: g.kpis.returningUsers,  prev: g.previousKpis.returningUsers,  delta: g.deltas.returningUsers,  fmt: 'number' },
    { label: 'Sessions',         cur: g.kpis.sessions,        prev: g.previousKpis.sessions,        delta: g.deltas.sessions,        fmt: 'number' },
    { label: 'Engaged Sessions', cur: g.kpis.engagedSessions, prev: g.previousKpis.engagedSessions, delta: g.deltas.engagedSessions, fmt: 'number' },
    { label: 'Engagement Rate',  cur: g.kpis.engagementRate,  prev: g.previousKpis.engagementRate,  delta: g.deltas.engagementRate,  fmt: 'pct' },
    { label: 'Bounce Rate',      cur: g.kpis.bounceRate,      prev: g.previousKpis.bounceRate,      delta: g.deltas.bounceRate,      fmt: 'pct', goodWhenPositive: false },
    { label: 'Views',            cur: g.kpis.views,           prev: g.previousKpis.views,           delta: g.deltas.views,           fmt: 'number' },
    { label: 'Add to Cart',      cur: g.kpis.addToCart,       prev: g.previousKpis.addToCart,       delta: g.deltas.addToCart,       fmt: 'number' },
    { label: 'Begin Checkout',   cur: g.kpis.beginCheckout,   prev: g.previousKpis.beginCheckout,   delta: g.deltas.beginCheckout,   fmt: 'number' },
  ];
  if (s) {
    rows.push(
      { label: 'Purchases',       cur: s.purchases,   prev: s.purchasesPrev, delta: s.dPurchases, fmt: 'number',   hint: 'from Order DetailsV2 (net of cancellations)' },
      { label: 'Revenue',         cur: s.revenue,     prev: s.revenuePrev,   delta: s.dRevenue,   fmt: 'currency', hint: 'from Order DetailsV2 (net sales)' },
      { label: 'Conversion Rate', cur: s.convRate,    prev: s.convRatePrev,  delta: s.dConv,      fmt: 'pct2',     hint: 'sheet orders ÷ GA4 sessions' },
    );
  } else {
    rows.push(
      { label: 'Purchases',       cur: g.kpis.purchases,       prev: g.previousKpis.purchases,       delta: g.deltas.purchases,       fmt: 'number' },
      { label: 'Revenue',         cur: g.kpis.purchaseRevenue, prev: g.previousKpis.purchaseRevenue, delta: g.deltas.purchaseRevenue, fmt: 'currency' },
      { label: 'Conversion Rate', cur: g.kpis.conversionRate,  prev: g.previousKpis.conversionRate,  delta: g.deltas.conversionRate,  fmt: 'pct2' },
    );
  }
  return rows;
}

function fmtCell(v: number, f: Fmt): string {
  if (!Number.isFinite(v)) return '—';
  if (f === 'currency') return formatAEDCurrency(v);
  if (f === 'pct')      return formatPct(v, 1);
  if (f === 'pct2')     return formatPct(v, 2);
  return formatNumber(v);
}

function fmtDeltaCell(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  const rounded = abs >= 100 ? abs.toFixed(0) : abs >= 1 ? abs.toFixed(1) : abs.toFixed(2);
  return `${v >= 0 ? '+' : '−'}${rounded}%`;
}

function ComparisonTable({ currentLabel, previousLabel, rows }: {
  currentLabel: string; previousLabel: string; rows: CompareRow[];
}) {
  return (
    <div className="rounded-xl2 bg-white border border-ink-100 shadow-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-ink-50 text-ink-500 text-[11px] uppercase tracking-wider">
              <th className="text-left px-4 py-2.5 font-semibold">Metric</th>
              <th className="text-right px-4 py-2.5 font-semibold whitespace-nowrap">{currentLabel}</th>
              <th className="text-right px-4 py-2.5 font-semibold whitespace-nowrap">{previousLabel}</th>
              <th className="text-right px-4 py-2.5 font-semibold whitespace-nowrap">Δ vs prev year</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const positive = (r.delta ?? 0) >= 0;
              const good = r.goodWhenPositive === false ? !positive : positive;
              const dCls = Number.isFinite(r.delta)
                ? (good ? 'text-success-700' : 'text-danger-700')
                : 'text-ink-400';
              return (
                <tr key={r.label} className="border-t border-ink-100 hover:bg-ink-50/60">
                  <td className="px-4 py-2.5 text-ink-800">
                    <div className="font-medium">{r.label}</div>
                    {r.hint && <div className="text-[11px] text-ink-400 mt-0.5">{r.hint}</div>}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-ink-900">{fmtCell(r.cur, r.fmt)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-ink-600">{fmtCell(r.prev, r.fmt)}</td>
                  <td className={`px-4 py-2.5 text-right tabular-nums font-semibold ${dCls}`}>{fmtDeltaCell(r.delta)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
