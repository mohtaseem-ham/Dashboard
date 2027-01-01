'use client';

import { PageShell } from '@/components/ui/PageShell';
import { KpiCard } from '@/components/kpi/KpiCard';
import { Grid, SectionTitle } from '@/components/ui/Section';
import { ChartCard } from '@/components/charts/ChartCard';
import { GroupedBarChart } from '@/components/charts/GroupedBarChart';
import { GaugeChart } from '@/components/charts/GaugeChart';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar } from '@/components/filters/FilterBar';
import { useFilteredData } from '@/hooks/useFilteredData';
import { useFilters } from '@/components/filters/FilterContext';
import { isDirectOnlyPeriod } from '@/lib/filters/yearPolicy';
import { calcTargetKpis, monthlyTargetPoints } from '@/lib/kpi/targets';
import { calcChatKpis, chatTargetVsAchieved, chatYoYByMonth } from '@/lib/kpi/chat';
import {
  formatAEDCurrency,
  formatPct,
  monthKeyToLabel,
  calculateYoYGrowth,
  calculatePercentage,
} from '@/lib/utils/format';

export default function TargetsPage() {
  const filtered = useFilteredData();
  const { filters } = useFilters();
  // From 2027 onwards chat-sale targets don't exist — hide chat + combined
  // sections so the page doesn't show empty cards.
  const directOnly = isDirectOnlyPeriod(filters);
  return (
    <PageShell
      title="Target vs Achieved"
      subtitle="Direct sales + chat sales targets combined. Months are in calendar order."
    >
      <FilterBar fields={['dateRange', 'month', 'year']} />

      {filtered && (() => {
        const direct = calcTargetKpis(filtered.targets);
        const chat = calcChatKpis(filtered.chatSales, filtered.totalChats, filtered.chatTargets, filtered.missedChats, filtered.rawChatTargets);
        const directMonthly = monthlyTargetPoints(filtered.targets);
        const chatMonthly = chatTargetVsAchieved(filtered.chatTargets);
        const chatYoY = chatYoYByMonth(filtered.chatTargets);

        // Combined totals
        const combinedTarget   = direct.totalTarget + chat.chatTarget;
        const combinedAchieved = direct.totalAchieved + chat.chatAchieved;
        const combinedGap      = combinedTarget - combinedAchieved;
        const combinedPct      = calculatePercentage(combinedAchieved, combinedTarget);
        const combinedYoY      = calculateYoYGrowth(combinedAchieved, direct.totalPrevYear + chat.prevYearChatAchieved);

        // Combined monthly merge — by monthKey
        const combinedMap = new Map<string, { monthKey: string; key: string; label: string; target: number; achieved: number }>();
        for (const r of directMonthly) {
          combinedMap.set(r.monthKey, { monthKey: r.monthKey, key: r.monthKey, label: r.label, target: r.target, achieved: r.achieved });
        }
        for (const r of chatMonthly) {
          const cur = combinedMap.get(r.monthKey) ?? { monthKey: r.monthKey, key: r.monthKey, label: r.label, target: 0, achieved: 0 };
          cur.target += r.target;
          cur.achieved += r.achieved;
          combinedMap.set(r.monthKey, cur);
        }
        const combinedMonthly = Array.from(combinedMap.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));

        // Chat YoY series keys
        const chatYearKeys = chatYoY[0] ? Object.keys(chatYoY[0]).filter((k) => k.startsWith('y')) : [];

        return (
          <>
            {/* ───── Direct ───── */}
            <SectionTitle>{directOnly ? 'Direct Sales — Target vs Achieved' : '1. Direct Sales — Target vs Achieved'}</SectionTitle>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl2 bg-white border border-ink-100 shadow-card p-5 flex flex-col items-center justify-center">
                <div className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-3">Direct Achievement</div>
                <GaugeChart percentage={direct.achievedPct} centerSubtitle="achieved" />
              </div>
              <div className="md:col-span-2 grid grid-cols-2 gap-4">
                <KpiCard label="Direct Target"     value={formatAEDCurrency(direct.totalTarget)} />
                <KpiCard label="Direct Achieved"   value={formatAEDCurrency(direct.totalAchieved)} tone="teal" />
                <KpiCard label="Direct Achieved %" value={formatPct(direct.achievedPct)} tone={direct.achievedPct >= 100 ? 'success' : direct.achievedPct >= 80 ? 'warn' : 'danger'} />
                <KpiCard label="Direct Target Gap" value={formatAEDCurrency(direct.gap)} tone={direct.gap <= 0 ? 'success' : 'danger'} />
                <KpiCard label="Direct YoY %"      value={formatPct(direct.yoyPct)} tone={direct.yoyPct >= 0 ? 'success' : 'danger'} delta={direct.yoyPct} deltaLabel="vs prior year" />
                <KpiCard label="Prior Year Achieved" value={formatAEDCurrency(direct.totalPrevYear)} hint="From Direct Target 2026 sheet" />
              </div>
            </div>

            <ChartCard title="Direct — Monthly Target vs Achieved" height={340} className="mt-4">
              <GroupedBarChart
                data={directMonthly}
                xKey="key"
                monthMode
                series={[
                  { key: 'target', label: 'Target', type: 'currency' },
                  { key: 'achieved', label: 'Achieved', type: 'currency' },
                  { key: 'prevYear', label: 'Previous Year', type: 'currency' },
                ]}
              />
            </ChartCard>

            {/* ───── Chat ───── */}
            {!directOnly && (
              <>
                <SectionTitle>2. Chat Sales — Target vs Achieved</SectionTitle>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-xl2 bg-white border border-ink-100 shadow-card p-5 flex flex-col items-center justify-center">
                    <div className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-3">Chat Achievement</div>
                    <GaugeChart percentage={chat.chatTargetAchievedPct} centerSubtitle="achieved" />
                  </div>
                  <div className="md:col-span-2 grid grid-cols-2 gap-4">
                    <KpiCard label="Chat Target"     value={formatAEDCurrency(chat.chatTarget)} />
                    <KpiCard label="Chat Achieved"   value={formatAEDCurrency(chat.chatSales)} tone="teal" />
                    <KpiCard label="Chat Achieved %" value={formatPct(chat.chatTargetAchievedPct)} tone={chat.chatTargetAchievedPct >= 100 ? 'success' : chat.chatTargetAchievedPct >= 80 ? 'warn' : 'danger'} />
                    <KpiCard label="Chat Target Gap" value={formatAEDCurrency(chat.chatTargetGap)} tone={chat.chatTargetGap <= 0 ? 'success' : 'danger'} />
                    <KpiCard label="Chat YoY %"      value={formatPct(chat.chatYoYPct)} tone={chat.chatYoYPct >= 0 ? 'success' : 'danger'} delta={chat.chatYoYPct} deltaLabel="vs prior year" />
                    <KpiCard label="Prior Year Chat Achieved" value={formatAEDCurrency(chat.prevYearChatAchieved)} hint="From Chat Target sheet" />
                  </div>
                </div>

                <ChartCard title="Chat — Monthly Target vs Achieved" height={340} className="mt-4">
                  <GroupedBarChart
                    data={chatMonthly}
                    xKey="key"
                    monthMode
                    series={[
                      { key: 'target', label: 'Target', type: 'currency' },
                      { key: 'achieved', label: 'Achieved', type: 'currency' },
                    ]}
                  />
                </ChartCard>

                {/* ───── Combined ───── */}
                <SectionTitle>3. Combined — Direct + Chat</SectionTitle>
                <Grid cols={4}>
                  <KpiCard label="Combined Target"   value={formatAEDCurrency(combinedTarget)} />
                  <KpiCard label="Combined Achieved" value={formatAEDCurrency(combinedAchieved)} tone="teal" />
                  <KpiCard label="Combined Achieved %" value={formatPct(combinedPct)} tone={combinedPct >= 100 ? 'success' : combinedPct >= 80 ? 'warn' : 'danger'} />
                  <KpiCard label="Combined Target Gap" value={formatAEDCurrency(combinedGap)} tone={combinedGap <= 0 ? 'success' : 'danger'} />
                </Grid>
                <ChartCard title="Combined Monthly Target vs Achieved" height={340} className="mt-4">
                  <GroupedBarChart
                    data={combinedMonthly}
                    xKey="key"
                    monthMode
                    series={[
                      { key: 'target', label: 'Target', type: 'currency' },
                      { key: 'achieved', label: 'Achieved', type: 'currency' },
                    ]}
                  />
                </ChartCard>
              </>
            )}

            {/* ───── YoY ───── */}
            <SectionTitle>{directOnly ? 'YoY Growth Comparison' : '4. YoY Growth Comparison'}</SectionTitle>
            {directOnly ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <KpiCard label="Direct YoY %" value={formatPct(direct.yoyPct)} tone={direct.yoyPct >= 0 ? 'success' : 'danger'} delta={direct.yoyPct} />
              </div>
            ) : (
              <Grid cols={3}>
                <KpiCard label="Direct YoY %" value={formatPct(direct.yoyPct)} tone={direct.yoyPct >= 0 ? 'success' : 'danger'} delta={direct.yoyPct} />
                <KpiCard label="Chat YoY %"   value={formatPct(chat.chatYoYPct)} tone={chat.chatYoYPct >= 0 ? 'success' : 'danger'} delta={chat.chatYoYPct} />
                <KpiCard label="Combined YoY %" value={formatPct(combinedYoY)} tone={combinedYoY >= 0 ? 'success' : 'danger'} delta={combinedYoY} />
              </Grid>
            )}

            <div className={`grid grid-cols-1 ${directOnly ? '' : 'xl:grid-cols-2'} gap-4 mt-4`}>
              <ChartCard title="Direct YoY by month" height={320}>
                <GroupedBarChart
                  data={directMonthly}
                  xKey="key"
                  monthMode
                  series={[
                    { key: 'achieved', label: 'Current Year', type: 'currency' },
                    { key: 'prevYear', label: 'Previous Year', type: 'currency' },
                  ]}
                />
              </ChartCard>
              {!directOnly && (
                <ChartCard title="Chat YoY by month" height={320}>
                  {chatYearKeys.length >= 2 ? (
                    <GroupedBarChart
                      data={chatYoY}
                      xKey="label"
                      series={chatYearKeys.map((k, i) => ({
                        key: k,
                        label: k.slice(1),
                        type: 'currency' as const,
                        color: i === chatYearKeys.length - 1 ? '#1f9784' : '#b89538',
                      }))}
                    />
                  ) : (
                    <div className="h-full flex items-center justify-center text-sm text-ink-400">
                      Add 2025 + 2026 rows to the Chat Target sheet to show YoY by month.
                    </div>
                  )}
                </ChartCard>
              )}
            </div>

            <SectionTitle>Direct — Monthly detail</SectionTitle>
            <DataTable
              data={directMonthly}
              pageSize={24}
              columns={[
                { key: 'key', header: 'Month', render: (r) => monthKeyToLabel(r.key) },
                { key: 'target', header: 'Target', align: 'right', render: (r) => formatAEDCurrency(r.target) },
                { key: 'achieved', header: 'Achieved', align: 'right', render: (r) => formatAEDCurrency(r.achieved) },
                { key: 'gap', header: 'Gap', align: 'right',
                  render: (r) => <span className={r.gap > 0 ? 'text-danger-700' : 'text-success-700'}>{formatAEDCurrency(r.gap)}</span> },
                { key: 'achievedPct', header: 'Achieved %', align: 'right',
                  render: (r) => <span className={r.achievedPct >= 100 ? 'text-success-700' : r.achievedPct >= 80 ? 'text-warn-700' : 'text-danger-700'}>{formatPct(r.achievedPct)}</span> },
                { key: 'prevYear', header: 'Prev Year', align: 'right', render: (r) => formatAEDCurrency(r.prevYear) },
                { key: 'yoyPct', header: 'YoY %', align: 'right',
                  render: (r) => <span className={r.yoyPct >= 0 ? 'text-success-700' : 'text-danger-700'}>{formatPct(r.yoyPct)}</span> },
              ]}
            />
          </>
        );
      })()}
    </PageShell>
  );
}
