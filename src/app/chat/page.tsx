'use client';

import { PageShell } from '@/components/ui/PageShell';
import { KpiCard } from '@/components/kpi/KpiCard';
import { Grid, SectionTitle } from '@/components/ui/Section';
import { ChartCard } from '@/components/charts/ChartCard';
import { GroupedBarChart } from '@/components/charts/GroupedBarChart';
import { TrendLineChart } from '@/components/charts/TrendLineChart';
import { DonutChart } from '@/components/charts/DonutChart';
import { GaugeChart } from '@/components/charts/GaugeChart';
import { FilterBar } from '@/components/filters/FilterBar';
import { useFilteredData } from '@/hooks/useFilteredData';
import {
  calcChatKpis,
  chatSalesByMonth,
  totalChatsByMonth,
  chatTargetVsAchieved,
  missedChatsByMonth,
  chatYoYByMonth,
} from '@/lib/kpi/chat';
import { formatAEDCurrency, formatNumber, formatPct } from '@/lib/utils/format';

export default function ChatPage() {
  const filtered = useFilteredData();
  return (
    <PageShell title="Chat Sales & Leads" subtitle="Oud Metha Showroom — chat-driven sales, leads and conversion.">
      <FilterBar fields={['dateRange', 'month', 'year']} />

      {filtered && (() => {
        const k = calcChatKpis(filtered.chatSales, filtered.totalChats, filtered.chatTargets, filtered.missedChats, filtered.rawChatTargets);
        const chatTrend = chatSalesByMonth(filtered.chatSales);
        const chatLeadsTrend = totalChatsByMonth(filtered.totalChats);
        const targetTrend = chatTargetVsAchieved(filtered.chatTargets);
        const missedTrend = missedChatsByMonth(filtered.missedChats);
        const yoyTrend = chatYoYByMonth(filtered.chatTargets);
        const yearKeys = yoyTrend[0] ? Object.keys(yoyTrend[0]).filter((k) => k.startsWith('y')) : [];

        return (
          <>
            <Grid cols={5}>
              <KpiCard label="Total Chats"        value={formatNumber(k.totalChats)} />
              <KpiCard label="Attended Chats"     value={formatNumber(k.attendedChats)} tone="success" />
              <KpiCard label="Missed Chats"       value={formatNumber(k.missedChats)} tone="danger" />
              <KpiCard label="Missed Chat %"      value={formatPct(k.missedPct)} tone={k.missedPct > 15 ? 'danger' : k.missedPct > 8 ? 'warn' : 'success'} goodWhenPositive={false} />
              <KpiCard label="Converted Chats"    value={formatNumber(k.convertedChats)} tone="teal" />
              <KpiCard label="Chat Conversion %"  value={formatPct(k.conversionPct)} tone={k.conversionPct >= 20 ? 'success' : 'warn'} />
              <KpiCard label="Chat Sales Value"   value={formatAEDCurrency(k.chatSales)} tone="teal" />
              <KpiCard label="Chat Target"        value={formatAEDCurrency(k.chatTarget)} />
              <KpiCard label="Chat Achieved"      value={formatAEDCurrency(k.chatAchieved)} tone="teal" />
              <KpiCard label="Chat Target Achieved %" value={formatPct(k.chatTargetAchievedPct)} tone={k.chatTargetAchievedPct >= 100 ? 'success' : k.chatTargetAchievedPct >= 80 ? 'warn' : 'danger'} />
              <KpiCard label="Chat Target Gap"    value={formatAEDCurrency(k.chatTargetGap)} tone={k.chatTargetGap <= 0 ? 'success' : 'danger'} />
              <KpiCard label="Chat YoY %"         value={formatPct(k.chatYoYPct)} tone={k.chatYoYPct >= 0 ? 'success' : 'danger'} delta={k.chatYoYPct} deltaLabel="vs prev year" />
            </Grid>

            <SectionTitle>Target achievement</SectionTitle>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl2 bg-white border border-ink-100 shadow-card p-5 flex flex-col items-center justify-center">
                <div className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-3">Chat Target Achievement</div>
                <GaugeChart percentage={k.chatTargetAchievedPct} centerSubtitle="achieved" size={220} />
                <div className="mt-3 grid grid-cols-2 gap-3 w-full">
                  <div className="text-center">
                    <div className="text-[11px] uppercase text-ink-400">Target</div>
                    <div className="text-sm font-semibold text-ink-900 tabular-nums">{formatAEDCurrency(k.chatTarget)}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-[11px] uppercase text-ink-400">Achieved</div>
                    <div className="text-sm font-semibold text-teal-700 tabular-nums">{formatAEDCurrency(k.chatAchieved)}</div>
                  </div>
                </div>
              </div>
              <ChartCard title="Chat target vs achieved" className="md:col-span-2" height={320}>
                <GroupedBarChart
                  data={targetTrend}
                  xKey="key"
                  monthMode
                  series={[
                    { key: 'target', label: 'Target', type: 'currency' },
                    { key: 'achieved', label: 'Achieved', type: 'currency' },
                  ]}
                />
              </ChartCard>
            </div>

            <SectionTitle>Trends</SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ChartCard title="Chat Sales Trend">
                <GroupedBarChart
                  data={chatTrend}
                  xKey="key"
                  monthMode
                  series={[
                    { key: 'sales', label: 'Chat Sales (AED)', type: 'currency' },
                    { key: 'converted', label: 'Converted leads', type: 'number' },
                  ]}
                />
              </ChartCard>
              <ChartCard title="Monthly Chat Leads">
                <TrendLineChart
                  data={chatLeadsTrend}
                  xKey="key"
                  monthMode
                  series={[{ key: 'count', label: 'Chats', type: 'number' }]}
                />
              </ChartCard>
              <ChartCard title="Chat YoY by month">
                {yearKeys.length >= 2 ? (
                  <GroupedBarChart
                    data={yoyTrend}
                    xKey="label"
                    series={yearKeys.map((k, i) => ({
                      key: k,
                      label: k.slice(1),
                      type: 'currency' as const,
                      color: i === yearKeys.length - 1 ? '#1f9784' : '#b89538',
                    }))}
                  />
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-ink-400 px-4 text-center">
                    Add both 2025 + 2026 rows to the Chat Target sheet to show YoY by month.
                  </div>
                )}
              </ChartCard>
              <ChartCard title="Conversion rate by month">
                <TrendLineChart
                  data={missedTrend}
                  xKey="key"
                  monthMode
                  series={[
                    { key: 'conversionPct', label: 'Conversion %', type: 'percent' },
                    { key: 'attendedPct', label: 'Attended %', type: 'percent', color: '#0f7a6c' },
                  ]}
                />
              </ChartCard>
              <ChartCard title="Missed Chat Trend">
                <TrendLineChart
                  data={missedTrend}
                  xKey="key"
                  monthMode
                  series={[{ key: 'missedPct', label: 'Missed %', type: 'percent', color: '#ef4444' }]}
                />
              </ChartCard>
            </div>

            <SectionTitle>Funnel splits</SectionTitle>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ChartCard title="Attended vs Missed">
                <DonutChart
                  type="number"
                  data={[
                    { label: 'Attended', value: k.attendedChats },
                    { label: 'Missed',   value: k.missedChats },
                  ]}
                />
              </ChartCard>
              <ChartCard title="Converted vs Non-converted">
                <DonutChart
                  type="number"
                  data={[
                    { label: 'Converted',     value: k.convertedChats },
                    { label: 'Non-converted', value: Math.max(0, k.totalChats - k.convertedChats) },
                  ]}
                />
              </ChartCard>
            </div>
          </>
        );
      })()}
    </PageShell>
  );
}
