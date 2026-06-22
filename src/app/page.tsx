'use client';

import { PageShell } from '@/components/ui/PageShell';
import { KpiCard } from '@/components/kpi/KpiCard';
import { Grid, SectionTitle } from '@/components/ui/Section';
import { ChartCard } from '@/components/charts/ChartCard';
import { TrendLineChart } from '@/components/charts/TrendLineChart';
import { DonutChart } from '@/components/charts/DonutChart';
import { GroupedBarChart } from '@/components/charts/GroupedBarChart';
import { GaugeChart } from '@/components/charts/GaugeChart';
import { BulletChart } from '@/components/charts/BulletChart';
import { FilterBar } from '@/components/filters/FilterBar';
import { useFilteredData } from '@/hooks/useFilteredData';
import { useFilters } from '@/components/filters/FilterContext';
import {
  calcOrderKpis,
  dailySalesTrend,
  monthlySalesTrend,
  salesByDevice,
  salesByFulfillment,
} from '@/lib/kpi/orders';
import { calcTargetKpis, monthlyTargetPoints } from '@/lib/kpi/targets';
import { calcChatKpis, chatSalesByMonth, chatTargetVsAchieved } from '@/lib/kpi/chat';
import { calcProductKpis } from '@/lib/kpi/products';
import { deriveWindows, splitOrdersByWindow } from '@/lib/kpi/period';
import { formatAEDCurrency, formatNumber, formatPct, calculatePreviousPeriodGrowth, safeDivide } from '@/lib/utils/format';

export default function ExecutiveSummaryPage() {
  const filtered = useFilteredData();
  const { filters } = useFilters();

  return (
    <PageShell
      title="Executive Summary"
      subtitle="Live ecommerce performance. Payment-failed orders are excluded from all calculations."
    >
      <FilterBar fields={['dateRange', 'month', 'year', 'source', 'campaign', 'device', 'city', 'productCategory']} />

      {filtered && (() => {
        const k          = calcOrderKpis(filtered.orders);
        const prod       = calcProductKpis(filtered.orderItems);
        const targetKpis = calcTargetKpis(filtered.targets);
        const chat       = calcChatKpis(
          filtered.chatSales,
          filtered.totalChats,
          filtered.chatTargets,
          filtered.missedChats,
          filtered.rawChatTargets,
        );
        // UPT = Units Per Transaction (from sheet data, no GA4 needed)
        const upt = safeDivide(prod.totalQuantity, k.totalOrders);
        // Customer conversion = orders per unique customer
        const ordersPerCustomer = safeDivide(k.totalOrders, k.totalCustomers);

        // ── Period-over-period ──
        const windows = deriveWindows(filtered.ordersForPeriod, filters);
        const { current, previous } = splitOrdersByWindow(filtered.ordersForPeriod, windows);
        const cur = calcOrderKpis(current);
        const prv = calcOrderKpis(previous);
        const dSales   = calculatePreviousPeriodGrowth(cur.totalSales, prv.totalSales);
        const dNet     = calculatePreviousPeriodGrowth(cur.netSales, prv.netSales);
        const dOrders  = calculatePreviousPeriodGrowth(cur.totalOrders, prv.totalOrders);
        const dAov     = calculatePreviousPeriodGrowth(cur.aov, prv.aov);
        const dRef     = calculatePreviousPeriodGrowth(cur.totalRefunds, prv.totalRefunds);
        const dCancel  = calculatePreviousPeriodGrowth(cur.cancelledSales, prv.cancelledSales);

        const dailyTrend = dailySalesTrend(filtered.orders);
        const monthlyTrend = monthlySalesTrend(filtered.orders);
        const targetTrend  = monthlyTargetPoints(filtered.targets);
        const chatTargetTrend = chatTargetVsAchieved(filtered.chatTargets);
        const deviceMix    = salesByDevice(filtered.orders);
        const fulfilSummary= salesByFulfillment(filtered.orders);
        const chatTrend    = chatSalesByMonth(filtered.chatSales);

        return (
          <>
            {/* ───── Direct Sales KPIs ───── */}
            <SectionTitle>Direct sales performance</SectionTitle>
            <Grid cols={4}>
              <KpiCard label="Total Sales"  hint="Incl. cancellations · excl. payment-failed" value={formatAEDCurrency(k.totalSales)} tone="teal" delta={dSales}  deltaLabel="vs prev" />
              <KpiCard label="Net Sales"    hint="Total − Cancelled" value={formatAEDCurrency(k.netSales)} delta={dNet} deltaLabel="vs prev" />
              <KpiCard label="Total Orders" hint="Distinct, incl. cancellations" value={formatNumber(k.totalOrders)} delta={dOrders} deltaLabel="vs prev" />
              <KpiCard label="Average Order Value" hint="Net Sales / Net Orders" value={formatAEDCurrency(k.aov)} delta={dAov} deltaLabel="vs prev" />
              <KpiCard label="UPT" hint="Units per transaction — direct sales" value={formatNumber(upt, { decimals: 2 })} tone="teal" />
              <KpiCard label="Quantity Sold" hint="From Order Details Dump" value={formatNumber(prod.totalQuantity)} />
              <KpiCard label="Cancelled Orders" value={formatNumber(k.cancelledOrders)} tone="danger" goodWhenPositive={false} />
              <KpiCard label="Cancelled Sales"  value={formatAEDCurrency(k.cancelledSales)} tone="danger" delta={dCancel} deltaLabel="vs prev" goodWhenPositive={false} />
              <KpiCard label="Total Refunds"    value={formatAEDCurrency(k.totalRefunds)} tone="danger" delta={dRef} deltaLabel="vs prev" goodWhenPositive={false} />
              <KpiCard label="Refund %"         value={formatPct(k.refundPct)} tone={k.refundPct > 5 ? 'danger' : k.refundPct > 2 ? 'warn' : 'success'} />
            </Grid>

            <SectionTitle>Year-over-year</SectionTitle>
            <Grid cols={2}>
              <KpiCard label="Direct Sales YoY %" value={formatPct(targetKpis.yoyPct)} tone={targetKpis.yoyPct >= 0 ? 'success' : 'danger'} delta={targetKpis.yoyPct} deltaLabel="vs prev year" />
              <KpiCard label="Chat Sales YoY %"   value={formatPct(chat.chatYoYPct)} tone={chat.chatYoYPct >= 0 ? 'success' : 'danger'} delta={chat.chatYoYPct} deltaLabel="vs prev year" />
            </Grid>

            {/* ───── Target gauges ───── */}
            <SectionTitle>Target achievement {filters.month || filters.dateFrom ? '(selected period)' : '(year to date)'}</SectionTitle>
            {(() => {
              const combinedTarget   = targetKpis.totalTarget + chat.chatTarget;
              const combinedAchieved = targetKpis.totalAchieved + chat.chatAchieved;
              const combinedPct      = combinedTarget ? (combinedAchieved / combinedTarget) * 100 : 0;
              const combinedGap      = combinedTarget - combinedAchieved;
              return (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Direct */}
                    <div className="rounded-xl2 bg-white border border-ink-100 shadow-card p-5 flex flex-col items-center justify-center">
                      <div className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-3">Direct Sales Target</div>
                      <GaugeChart percentage={targetKpis.achievedPct} centerSubtitle="achieved" />
                      <div className="mt-3 grid grid-cols-2 gap-3 w-full">
                        <div className="text-center">
                          <div className="text-[11px] uppercase text-ink-400 font-medium">Target</div>
                          <div className="text-sm font-semibold text-ink-900 tabular-nums">{formatAEDCurrency(targetKpis.totalTarget)}</div>
                        </div>
                        <div className="text-center">
                          <div className="text-[11px] uppercase text-ink-400 font-medium">Achieved</div>
                          <div className="text-sm font-semibold text-teal-700 tabular-nums">{formatAEDCurrency(targetKpis.totalAchieved)}</div>
                        </div>
                      </div>
                    </div>

                    {/* Chat */}
                    <div className="rounded-xl2 bg-white border border-ink-100 shadow-card p-5 flex flex-col items-center justify-center">
                      <div className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-3">Chat Sales Target</div>
                      <GaugeChart percentage={chat.chatTargetAchievedPct} centerSubtitle="achieved" />
                      <div className="mt-3 grid grid-cols-2 gap-3 w-full">
                        <div className="text-center">
                          <div className="text-[11px] uppercase text-ink-400 font-medium">Target</div>
                          <div className="text-sm font-semibold text-ink-900 tabular-nums">{formatAEDCurrency(chat.chatTarget)}</div>
                        </div>
                        <div className="text-center">
                          <div className="text-[11px] uppercase text-ink-400 font-medium">Achieved</div>
                          <div className="text-sm font-semibold text-teal-700 tabular-nums">{formatAEDCurrency(chat.chatAchieved)}</div>
                        </div>
                      </div>
                    </div>

                    {/* Combined */}
                    <div className="rounded-xl2 bg-white border-2 border-teal-500/40 shadow-card p-5 flex flex-col items-center justify-center">
                      <div className="text-xs font-semibold text-teal-700 uppercase tracking-wider mb-3">Combined Target (Direct + Chat)</div>
                      <GaugeChart percentage={combinedPct} centerSubtitle="achieved" />
                      <div className="mt-3 grid grid-cols-2 gap-3 w-full">
                        <div className="text-center">
                          <div className="text-[11px] uppercase text-ink-400 font-medium">Target</div>
                          <div className="text-sm font-semibold text-ink-900 tabular-nums">{formatAEDCurrency(combinedTarget)}</div>
                        </div>
                        <div className="text-center">
                          <div className="text-[11px] uppercase text-ink-400 font-medium">Achieved</div>
                          <div className="text-sm font-semibold text-teal-700 tabular-nums">{formatAEDCurrency(combinedAchieved)}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
                    <KpiCard label="Direct Target"     value={formatAEDCurrency(targetKpis.totalTarget)} />
                    <KpiCard label="Direct Achieved"   value={formatAEDCurrency(targetKpis.totalAchieved)} tone="teal" />
                    <KpiCard label="Direct Achieved %" value={formatPct(targetKpis.achievedPct)} tone={targetKpis.achievedPct >= 100 ? 'success' : targetKpis.achievedPct >= 80 ? 'warn' : 'danger'} />
                    <KpiCard label="Direct Target Gap" value={formatAEDCurrency(targetKpis.gap)} tone={targetKpis.gap <= 0 ? 'success' : 'danger'} />
                    <KpiCard label="Chat Target"       value={formatAEDCurrency(chat.chatTarget)} />
                    <KpiCard label="Chat Achieved"     value={formatAEDCurrency(chat.chatAchieved)} tone="teal" />
                    <KpiCard label="Chat Achieved %"   value={formatPct(chat.chatTargetAchievedPct)} tone={chat.chatTargetAchievedPct >= 100 ? 'success' : chat.chatTargetAchievedPct >= 80 ? 'warn' : 'danger'} />
                    <KpiCard label="Chat Target Gap"   value={formatAEDCurrency(chat.chatTargetGap)} tone={chat.chatTargetGap <= 0 ? 'success' : 'danger'} />
                    <KpiCard label="Combined Target"     value={formatAEDCurrency(combinedTarget)} />
                    <KpiCard label="Combined Achieved"   value={formatAEDCurrency(combinedAchieved)} tone="teal" />
                    <KpiCard label="Combined Achieved %" value={formatPct(combinedPct)} tone={combinedPct >= 100 ? 'success' : combinedPct >= 80 ? 'warn' : 'danger'} />
                    <KpiCard label="Combined Target Gap" value={formatAEDCurrency(combinedGap)} tone={combinedGap <= 0 ? 'success' : 'danger'} />
                  </div>
                </>
              );
            })()}

            {/* ───── Customer & chat KPIs (sheet-derived only) ───── */}
            <SectionTitle>Customer & chat (selected period)</SectionTitle>
            <Grid cols={6}>
              <KpiCard label="Unique Customers"   value={formatNumber(k.totalCustomers)} />
              <KpiCard label="Orders per Customer" hint="Total Orders / Unique Customers" value={formatNumber(ordersPerCustomer, { decimals: 2 })} />
              <KpiCard label="Total Chats"        value={formatNumber(chat.totalChats)} />
              <KpiCard label="Converted Chats"    value={formatNumber(chat.convertedChats)} tone="teal" />
              <KpiCard label="Chat Conversion %"  value={formatPct(chat.conversionPct)} tone={chat.conversionPct >= 20 ? 'success' : 'warn'} />
              <KpiCard label="Missed Chats %"     value={formatPct(chat.missedPct)} tone={chat.missedPct > 15 ? 'danger' : chat.missedPct > 8 ? 'warn' : 'success'} goodWhenPositive={false} />
            </Grid>

            {/* ───── Trends ───── */}
            <SectionTitle>Sales trend</SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ChartCard title="Daily Sales" subtitle="Total sales by purchase date">
                <TrendLineChart
                  data={dailyTrend}
                  xKey="key"
                  series={[
                    { key: 'sales', label: 'Sales (AED)', type: 'currency' },
                    { key: 'orders', label: 'Orders', type: 'number' },
                  ]}
                />
              </ChartCard>
              <ChartCard title="Monthly Sales" subtitle="Calendar order">
                <TrendLineChart
                  data={monthlyTrend}
                  xKey="key"
                  monthMode
                  series={[
                    { key: 'sales', label: 'Sales (AED)', type: 'currency' },
                    { key: 'orders', label: 'Orders', type: 'number' },
                  ]}
                />
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
              <ChartCard
                title="Direct Target vs Achieved"
                subtitle="Bar = achieved · solid mark = target · gold mark = prev year"
                height={Math.max(280, targetTrend.length * 56 + 40)}
              >
                <BulletChart
                  rows={targetTrend.map((r) => ({
                    label: r.key,
                    monthMode: true,
                    target: r.target,
                    achieved: r.achieved,
                    benchmark: r.prevYear,
                  }))}
                />
              </ChartCard>
              <ChartCard
                title="Chat Target vs Achieved"
                subtitle="Bar = achieved · solid mark = target"
                height={Math.max(280, chatTargetTrend.length * 56 + 40)}
              >
                <BulletChart
                  rows={chatTargetTrend.map((r) => ({
                    label: r.key,
                    monthMode: true,
                    target: r.target,
                    achieved: r.achieved,
                  }))}
                />
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
              <ChartCard title="Chat Sales Trend" subtitle="Monthly chat revenue + converted leads">
                <GroupedBarChart
                  data={chatTrend}
                  xKey="key"
                  monthMode
                  series={[
                    { key: 'sales', label: 'Chat Sales (AED)', type: 'currency' },
                    { key: 'converted', label: 'Converted', type: 'number' },
                  ]}
                />
              </ChartCard>
              <ChartCard title="Monthly Direct Sales Trend" subtitle="Sheet-level achievement vs target">
                <GroupedBarChart
                  data={targetTrend}
                  xKey="key"
                  monthMode
                  series={[
                    { key: 'achieved', label: 'Achieved', type: 'currency' },
                    { key: 'target', label: 'Target', type: 'currency', color: '#73858f' },
                  ]}
                />
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
              <ChartCard title="Sales by Device">
                <DonutChart data={deviceMix.map((r) => ({ label: r.label, value: r.sales }))} />
              </ChartCard>
              <ChartCard title="Order Fulfillment">
                <DonutChart data={fulfilSummary.map((r) => ({ label: r.label || 'Unknown', value: r.orders }))} type="number" />
              </ChartCard>
            </div>

            {filtered.excludedFailedCount > 0 && (
              <div className="mt-6 text-xs text-ink-400">
                {formatNumber(filtered.excludedFailedCount)} payment-failed order{filtered.excludedFailedCount === 1 ? '' : 's'} excluded from all calculations above.
              </div>
            )}
          </>
        );
      })()}
    </PageShell>
  );
}
