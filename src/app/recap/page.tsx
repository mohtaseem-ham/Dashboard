'use client';

import { useMemo, useState } from 'react';
import { Trophy, Calendar, Award, Crown, Sparkles, Copy, Check, TrendingUp, FileSpreadsheet, List } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { useSheetData } from '@/components/filters/DataContext';
import {
  excludePaymentFailedOrders,
  excludePaymentFailedItems,
} from '@/lib/filters/paymentStatus';
import {
  bestSalesDay,
  bestOrdersDay,
  bestWeek,
  bestMonth,
  biggestOrder,
  bestChatDay,
  topCustomers,
  topCities,
  topSources,
  topPaymentMethods,
  topCategories,
  topProducts,
  filterOrdersInRange,
  filterItemsInRange,
  filterChatsInRange,
  quarterRange,
  currentQuarter,
  previousQuarter,
} from '@/lib/kpi/recap';
import { calcOrderKpis } from '@/lib/kpi/orders';
import {
  formatAEDCurrency,
  formatNumber,
  formatPct,
  monthKeyToLabel,
  calculatePreviousPeriodGrowth,
} from '@/lib/utils/format';

const QUARTER_LABELS = ['Q1 (Jan–Mar)', 'Q2 (Apr–Jun)', 'Q3 (Jul–Sep)', 'Q4 (Oct–Dec)'];

function niceDate(iso: string): string {
  if (!iso || iso === '—') return '—';
  const d = new Date(iso + 'T00:00:00Z');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
function toIsoInput(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
function fromIsoInput(s: string): Date {
  return new Date(s + 'T00:00:00Z');
}

/**
 * Describe an arbitrary date range in the shortest sensible way:
 * whole quarter → "Q3 2026", whole month → "July 2026", otherwise a date range.
 */
function describePeriod(from: Date, to: Date): string {
  const y = from.getUTCFullYear();
  const y2 = to.getUTCFullYear();
  const fromM = from.getUTCMonth();
  const toM = to.getUTCMonth();
  const fromD = from.getUTCDate();
  const toD = to.getUTCDate();
  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  if (y === y2 && fromD === 1 && fromM % 3 === 0) {
    const qEnd = new Date(Date.UTC(y, fromM + 3, 0));
    if (toM === qEnd.getUTCMonth() && toD === qEnd.getUTCDate()) {
      return `Q${Math.floor(fromM / 3) + 1} ${y}`;
    }
  }
  if (y === y2 && fromM === toM && fromD === 1) {
    const monthEnd = new Date(Date.UTC(y, fromM + 1, 0)).getUTCDate();
    if (toD === monthEnd) return `${monthNames[fromM]} ${y}`;
  }
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  const fromLabel = from.toLocaleDateString('en-GB', opts);
  const toLabel = to.toLocaleDateString('en-GB', { ...opts, year: 'numeric' });
  return `${fromLabel} – ${toLabel}`;
}

type Mode = 'quarter' | 'custom';

export default function RecapPage() {
  const { data } = useSheetData();
  const now = new Date();
  const cur = currentQuarter(now);
  const [mode, setMode] = useState<Mode>('quarter');
  const [year, setYear] = useState(cur.year);
  const [quarter, setQuarter] = useState<1 | 2 | 3 | 4>(cur.quarter);

  // Custom range defaults: 1st of current month → today.
  const monthStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
  const [customFrom, setCustomFrom] = useState(toIsoInput(monthStart));
  const [customTo,   setCustomTo]   = useState(toIsoInput(now));

  const [copiedParagraph, setCopiedParagraph] = useState(false);
  const [copiedBullets,   setCopiedBullets]   = useState(false);

  const range = useMemo(() => {
    if (mode === 'custom') {
      const from = fromIsoInput(customFrom);
      const to   = new Date(fromIsoInput(customTo).getTime() + 24 * 60 * 60 * 1000 - 1);
      return { from, to };
    }
    return quarterRange(year, quarter);
  }, [mode, year, quarter, customFrom, customTo]);

  const recap = useMemo(() => {
    if (!data) return null;
    const { from, to } = range;

    // Previous-period range = same length ending the day before `from`.
    const spanMs = to.getTime() - from.getTime();
    const prevTo   = new Date(from.getTime() - 1);
    const prevFrom = new Date(prevTo.getTime() - spanMs);

    // Prev-quarter comparison for the "vs previous" label
    let prevLabel = 'previous period';
    if (mode === 'quarter') {
      const p = previousQuarter(year, quarter);
      prevLabel = `Q${p.quarter} ${p.year}`;
    }

    const cleanOrders = excludePaymentFailedOrders(data.orders);
    const cleanItems  = excludePaymentFailedItems(data.orderItems, data.orders);

    const qOrders = filterOrdersInRange(cleanOrders, from, to);
    const qItems  = filterItemsInRange(cleanItems, from, to);
    const qChats  = filterChatsInRange(data.chatSales, from, to);
    const pOrders = filterOrdersInRange(cleanOrders, prevFrom, prevTo);

    const k    = calcOrderKpis(qOrders);
    const kPrv = calcOrderKpis(pOrders);
    const dSales  = calculatePreviousPeriodGrowth(k.netSales,    kPrv.netSales);
    const dOrders = calculatePreviousPeriodGrowth(k.totalOrders, kPrv.totalOrders);
    const dAov    = calculatePreviousPeriodGrowth(k.aov,         kPrv.aov);

    return {
      from, to, prevLabel,
      k, dSales, dOrders, dAov,
      day:     bestSalesDay(qOrders),
      dayOrd:  bestOrdersDay(qOrders),
      week:    bestWeek(qOrders),
      month:   bestMonth(qOrders),
      biggest: biggestOrder(qOrders),
      chatDay: bestChatDay(qChats),
      customers:  topCustomers(qOrders, 5),
      cities:     topCities(qOrders, 5),
      sources:    topSources(qOrders, 5),
      payments:   topPaymentMethods(qOrders, 5),
      categories: topCategories(qItems, 5),
      products:   topProducts(qItems, 5),
      chatTotal:  qChats.reduce((s, c) => s + (c.value || 0), 0),
      chatCount:  qChats.length,
    };
  }, [data, range, mode, year, quarter]);

  const periodLabel = describePeriod(range.from, range.to);

  function buildParagraph(): string {
    if (!recap) return '';
    const yoy = recap.dSales;
    const yoyLine = Number.isFinite(yoy)
      ? ` (${yoy >= 0 ? '+' : ''}${yoy.toFixed(1)}% vs ${recap.prevLabel})`
      : '';
    const parts: string[] = [];
    parts.push(`${periodLabel} recap: ${formatAEDCurrency(recap.k.netSales)} across ${formatNumber(recap.k.totalOrders)} orders${yoyLine}.`);
    if (recap.day)     parts.push(`Best day was ${niceDate(recap.day.date)} at ${formatAEDCurrency(recap.day.sales)} across ${recap.day.orders} orders.`);
    if (recap.biggest) parts.push(`Standout single order: ${formatAEDCurrency(recap.biggest.sales)} on ${niceDate(recap.biggest.date)}${recap.biggest.city && recap.biggest.city !== '—' ? ` from ${recap.biggest.city}` : ''}.`);
    if (recap.categories[0]) parts.push(`Top category: ${recap.categories[0].label} at ${formatAEDCurrency(recap.categories[0].revenue)}.`);
    if (recap.cities[0])     parts.push(`Leading city: ${recap.cities[0].label} at ${formatAEDCurrency(recap.cities[0].sales)}.`);
    return parts.join(' ');
  }

  function buildBullets(): string {
    if (!recap) return '';
    const yoy = recap.dSales;
    const yoyLine = Number.isFinite(yoy) ? `  (${yoy >= 0 ? '+' : ''}${yoy.toFixed(1)}% vs ${recap.prevLabel})` : '';
    const lines: string[] = [];
    lines.push(`${periodLabel} recap`);
    lines.push(`• Total Sales: ${formatAEDCurrency(recap.k.netSales)}${yoyLine}`);
    lines.push(`• ${formatNumber(recap.k.totalOrders)} orders · ${formatAEDCurrency(recap.k.aov)} average order value`);
    lines.push(`• ${formatNumber(recap.k.totalCustomers)} unique customers`);
    if (recap.day)     lines.push(`• Best sales day: ${niceDate(recap.day.date)} — ${formatAEDCurrency(recap.day.sales)} (${recap.day.orders} orders)`);
    if (recap.biggest) lines.push(`• Biggest single order: ${formatAEDCurrency(recap.biggest.sales)} on ${niceDate(recap.biggest.date)}${recap.biggest.city && recap.biggest.city !== '—' ? ` — ${recap.biggest.city}` : ''}`);
    if (recap.week)    lines.push(`• Best week: ${niceDate(recap.week.weekStart)} – ${niceDate(recap.week.weekEnd)} — ${formatAEDCurrency(recap.week.sales)}`);
    if (recap.month)   lines.push(`• Best month: ${monthKeyToLabel(recap.month.monthKey)} — ${formatAEDCurrency(recap.month.sales)}`);
    if (recap.categories[0]) lines.push(`• Top category: ${recap.categories[0].label} — ${formatAEDCurrency(recap.categories[0].revenue)}`);
    if (recap.products[0])   lines.push(`• Top product: ${recap.products[0].label} — ${formatAEDCurrency(recap.products[0].revenue)} (${formatNumber(recap.products[0].qty)} units)`);
    if (recap.cities[0])     lines.push(`• Leading city: ${recap.cities[0].label} — ${formatAEDCurrency(recap.cities[0].sales)}`);
    if (recap.chatDay && recap.chatDay.sales > 0) lines.push(`• Best chat sales day: ${niceDate(recap.chatDay.date)} — ${formatAEDCurrency(recap.chatDay.sales)}`);
    return lines.join('\n');
  }

  async function copyTo(setter: (b: boolean) => void, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 2000);
    } catch { /* no-op */ }
  }

  async function downloadExcel() {
    if (!recap) return;
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();

    // ── Summary sheet ──
    const summary: (string | number)[][] = [
      ['Recap Period', periodLabel],
      ['From', toIsoInput(recap.from)],
      ['To',   toIsoInput(recap.to)],
      ['Compared against', recap.prevLabel],
      [],
      ['KPI', 'Value', `vs ${recap.prevLabel} (%)`],
      ['Total Sales (Net, AED)', Math.round(recap.k.netSales), Number.isFinite(recap.dSales)  ? +recap.dSales.toFixed(2)  : ''],
      ['Total Orders',            recap.k.totalOrders,          Number.isFinite(recap.dOrders) ? +recap.dOrders.toFixed(2) : ''],
      ['Average Order Value',     Math.round(recap.k.aov),      Number.isFinite(recap.dAov)    ? +recap.dAov.toFixed(2)    : ''],
      ['Unique Customers',        recap.k.totalCustomers, ''],
      ['Gross Sales (AED)',       Math.round(recap.k.totalSales), ''],
      ['Cancelled Orders',        recap.k.cancelledOrders, ''],
      ['Cancelled Sales (AED)',   Math.round(recap.k.cancelledSales), ''],
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), 'Summary');

    // ── Records sheet ──
    const records: (string | number)[][] = [
      ['Record', 'Value', 'Context', 'Detail'],
    ];
    if (recap.day)     records.push(['Best Sales Day',      Math.round(recap.day.sales),  niceDate(recap.day.date),                      `${recap.day.orders} orders`]);
    if (recap.dayOrd)  records.push(['Busiest Order Day',   recap.dayOrd.orders,          niceDate(recap.dayOrd.date),                   formatAEDCurrency(recap.dayOrd.sales)]);
    if (recap.biggest) records.push(['Biggest Single Order', Math.round(recap.biggest.sales), niceDate(recap.biggest.date),               `${recap.biggest.city} · ${recap.biggest.paymentMethod}`]);
    if (recap.week)    records.push(['Best Week',            Math.round(recap.week.sales), `${niceDate(recap.week.weekStart)} – ${niceDate(recap.week.weekEnd)}`, `${recap.week.orders} orders`]);
    if (recap.month)   records.push(['Best Month',           Math.round(recap.month.sales), monthKeyToLabel(recap.month.monthKey),       `${recap.month.orders} orders`]);
    if (recap.chatDay) records.push(['Best Chat Sales Day',  Math.round(recap.chatDay.sales), niceDate(recap.chatDay.date),               `${recap.chatDay.contacts} contacts`]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(records), 'Records');

    // ── Rank sheets ──
    const rankSheet = (rows: { label: string; sales: number; orders: number }[], valueLabel: string, countLabel: string) => [
      ['Rank', 'Name', valueLabel, countLabel],
      ...rows.map((r, i) => [i + 1, r.label, Math.round(r.sales), r.orders]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rankSheet(recap.customers, 'Spend (AED)', 'Orders')),  'Top Customers');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rankSheet(recap.cities,    'Sales (AED)', 'Orders')),  'Top Cities');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rankSheet(recap.sources,   'Sales (AED)', 'Orders')),  'Top Sources');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rankSheet(recap.payments,  'Sales (AED)', 'Orders')),  'Top Payment Methods');
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet(rankSheet(recap.categories.map((r) => ({ label: r.label, sales: r.revenue, orders: r.qty })), 'Revenue (AED)', 'Units')),
      'Top Categories'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet(rankSheet(recap.products.map((r) => ({ label: r.label, sales: r.revenue, orders: r.qty })), 'Revenue (AED)', 'Units')),
      'Top Products'
    );

    // ── Newsletter blurbs sheet ──
    const blurbs: (string | number)[][] = [
      ['Paragraph'],
      [buildParagraph()],
      [],
      ['Bullets'],
      ...buildBullets().split('\n').map((l) => [l]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(blurbs), 'Newsletter');

    const filename = `recap-${periodLabel.replace(/\s+/g, '_').replace(/[^\w\-]/g, '')}.xlsx`;
    XLSX.writeFile(wb, filename);
  }

  return (
    <PageShell
      title="Quarterly Recap"
      subtitle="Newsletter-ready highlights: records, top performers, and a one-paragraph or bullet-point summary you can copy straight into an email."
    >
      {/* Period picker */}
      <div className="rounded-xl2 bg-white border border-ink-100 shadow-card px-5 py-4 mb-5" data-export-hide="true">
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider mb-1">Period Type</div>
            <div className="inline-flex rounded-md border border-ink-200 overflow-hidden">
              <button
                onClick={() => setMode('quarter')}
                className={`px-4 py-2 text-sm ${mode === 'quarter' ? 'bg-teal-600 text-white' : 'bg-white text-ink-700 hover:bg-teal-50'}`}
              >Quarter</button>
              <button
                onClick={() => setMode('custom')}
                className={`px-4 py-2 text-sm border-l border-ink-200 ${mode === 'custom' ? 'bg-teal-600 text-white' : 'bg-white text-ink-700 hover:bg-teal-50'}`}
              >Custom Range</button>
            </div>
          </div>

          {mode === 'quarter' ? (
            <>
              <div>
                <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider mb-1">Quarter</div>
                <select value={quarter} onChange={(e) => setQuarter(Number(e.target.value) as 1 | 2 | 3 | 4)}
                  className="rounded-md border border-ink-200 px-3 py-2 text-sm bg-white min-w-[180px]">
                  {QUARTER_LABELS.map((lbl, i) => <option key={i} value={i + 1}>{lbl}</option>)}
                </select>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider mb-1">Year</div>
                <select value={year} onChange={(e) => setYear(Number(e.target.value))}
                  className="rounded-md border border-ink-200 px-3 py-2 text-sm bg-white min-w-[110px]">
                  {[year + 1, year, year - 1, year - 2].map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider mb-1">From</div>
                <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)}
                  className="rounded-md border border-ink-200 px-3 py-2 text-sm bg-white" />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider mb-1">To</div>
                <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)}
                  className="rounded-md border border-ink-200 px-3 py-2 text-sm bg-white" />
              </div>
            </>
          )}

          <button
            onClick={downloadExcel}
            disabled={!recap}
            className="ml-auto inline-flex items-center gap-2 rounded-lg border border-teal-500 bg-teal-600 text-white px-4 py-2 text-sm hover:bg-teal-700 disabled:opacity-50"
          >
            <FileSpreadsheet size={16} /> Download Excel
          </button>
        </div>
        <div className="mt-3 text-xs text-ink-500">
          Showing <span className="font-semibold text-ink-900">{periodLabel}</span>. All numbers exclude
          payment-failed and cancelled orders — safe to quote in the newsletter.
        </div>
      </div>

      {recap && (
        <>
          {/* Newsletter paragraph */}
          <div className="rounded-xl2 border-2 border-teal-500/40 bg-gradient-to-br from-teal-50 to-white shadow-card p-6 mb-4">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-teal-600 flex items-center justify-center text-white shrink-0">
                <Sparkles size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-teal-700 uppercase tracking-wider">Newsletter Paragraph</div>
                <div className="text-sm text-ink-500 mt-0.5">Copy this straight into the CEO newsletter.</div>
              </div>
              <button
                onClick={() => copyTo(setCopiedParagraph, buildParagraph())}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-teal-500 bg-white px-3 py-1.5 text-sm text-teal-700 hover:bg-teal-50 shrink-0"
                data-export-hide="true"
              >
                {copiedParagraph ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
              </button>
            </div>
            <p className="text-[15px] leading-relaxed text-ink-900">{buildParagraph()}</p>
          </div>

          {/* Bullet-point version */}
          <div className="rounded-xl2 border-2 border-teal-500/40 bg-white shadow-card p-6 mb-6">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-teal-600 flex items-center justify-center text-white shrink-0">
                <List size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-teal-700 uppercase tracking-wider">Bullet Points</div>
                <div className="text-sm text-ink-500 mt-0.5">Same recap in punchy bullet form.</div>
              </div>
              <button
                onClick={() => copyTo(setCopiedBullets, buildBullets())}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-teal-500 bg-white px-3 py-1.5 text-sm text-teal-700 hover:bg-teal-50 shrink-0"
                data-export-hide="true"
              >
                {copiedBullets ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
              </button>
            </div>
            <pre className="text-[14px] leading-relaxed text-ink-900 whitespace-pre-wrap font-sans">{buildBullets()}</pre>
          </div>

          {/* Hero KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <HeroCard label="Total Sales" value={formatAEDCurrency(recap.k.netSales)} delta={recap.dSales} deltaLabel={`vs ${recap.prevLabel}`} tone="teal" />
            <HeroCard label="Total Orders" value={formatNumber(recap.k.totalOrders)} delta={recap.dOrders} deltaLabel={`vs ${recap.prevLabel}`} />
            <HeroCard label="Average Order Value" value={formatAEDCurrency(recap.k.aov)} delta={recap.dAov} deltaLabel={`vs ${recap.prevLabel}`} />
            <HeroCard label="Unique Customers" value={formatNumber(recap.k.totalCustomers)} />
          </div>

          {/* Records */}
          <h2 className="text-xs font-semibold text-ink-500 uppercase tracking-[0.18em] mb-3">Records & Milestones</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            <RecordCard
              icon={<Trophy size={18} />}
              tone="gold"
              label="Best Sales Day"
              value={recap.day ? formatAEDCurrency(recap.day.sales) : '—'}
              context={recap.day ? `${niceDate(recap.day.date)} · ${recap.day.orders} orders` : 'No data'}
            />
            <RecordCard
              icon={<Award size={18} />}
              tone="teal"
              label="Biggest Single Order"
              value={recap.biggest ? formatAEDCurrency(recap.biggest.sales) : '—'}
              context={recap.biggest ? niceDate(recap.biggest.date) : 'No data'}
              footer={recap.biggest ? `${recap.biggest.city} · ${recap.biggest.paymentMethod}` : undefined}
            />
            <RecordCard
              icon={<Calendar size={18} />}
              tone="teal"
              label="Best Week"
              value={recap.week ? formatAEDCurrency(recap.week.sales) : '—'}
              context={recap.week ? `${niceDate(recap.week.weekStart)} – ${niceDate(recap.week.weekEnd)}` : 'No data'}
              footer={recap.week ? `${recap.week.orders} orders` : undefined}
            />
            <RecordCard
              icon={<Crown size={18} />}
              tone="teal"
              label="Best Month"
              value={recap.month ? formatAEDCurrency(recap.month.sales) : '—'}
              context={recap.month ? `${monthKeyToLabel(recap.month.monthKey)} · ${recap.month.orders} orders` : 'No data'}
            />
            <RecordCard
              icon={<TrendingUp size={18} />}
              tone="teal"
              label="Busiest Order Day"
              value={recap.dayOrd ? `${recap.dayOrd.orders} orders` : '—'}
              context={recap.dayOrd ? `${niceDate(recap.dayOrd.date)} · ${formatAEDCurrency(recap.dayOrd.sales)}` : 'No data'}
            />
            <RecordCard
              icon={<Sparkles size={18} />}
              tone="teal"
              label="Best Chat Sales Day"
              value={recap.chatDay ? formatAEDCurrency(recap.chatDay.sales) : '—'}
              context={recap.chatDay ? `${niceDate(recap.chatDay.date)} · ${recap.chatDay.contacts} contacts` : 'No data'}
            />
          </div>

          {/* Top rankings */}
          <h2 className="text-xs font-semibold text-ink-500 uppercase tracking-[0.18em] mb-3">Top Performers</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
            <RankTable title="Top Customers" rows={recap.customers} valueLabel="Spend" />
            <RankTable title="Top Cities" rows={recap.cities} valueLabel="Sales" />
            <RankTable title="Top Categories" rows={recap.categories.map((r) => ({ label: r.label, sales: r.revenue, orders: r.qty }))} valueLabel="Revenue" countLabel="Units" />
            <RankTable title="Top Products" rows={recap.products.map((r) => ({ label: r.label, sales: r.revenue, orders: r.qty }))} valueLabel="Revenue" countLabel="Units" />
            <RankTable title="Top Sources" rows={recap.sources} valueLabel="Sales" />
            <RankTable title="Top Payment Methods" rows={recap.payments} valueLabel="Sales" />
          </div>

          {/* Chat summary */}
          {recap.chatCount > 0 && (
            <div className="rounded-xl2 bg-white border border-ink-100 shadow-card p-5 mb-6">
              <h3 className="text-sm font-semibold text-ink-900 mb-3">Chat sales this period</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MiniStat label="Chat Sales" value={formatAEDCurrency(recap.chatTotal)} />
                <MiniStat label="Chat Contacts" value={formatNumber(recap.chatCount)} />
                <MiniStat
                  label="Best Chat Day"
                  value={recap.chatDay ? formatAEDCurrency(recap.chatDay.sales) : '—'}
                  sub={recap.chatDay ? niceDate(recap.chatDay.date) : undefined}
                />
                <MiniStat
                  label="Chat share of total"
                  value={formatPct((recap.chatTotal / Math.max(1, recap.k.netSales + recap.chatTotal)) * 100)}
                />
              </div>
            </div>
          )}
        </>
      )}
    </PageShell>
  );
}

// ─── UI primitives ──────────────────────────────────────────────────────────
function HeroCard({ label, value, delta, deltaLabel, tone = 'default' }: {
  label: string; value: string; delta?: number; deltaLabel?: string; tone?: 'teal' | 'default';
}) {
  const border = tone === 'teal' ? 'border-teal-500/40 border-2' : 'border-ink-100';
  const deltaOk = delta != null && Number.isFinite(delta);
  const up = deltaOk && (delta as number) >= 0;
  return (
    <div className={`rounded-xl2 bg-white ${border} shadow-card p-5`}>
      <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider">{label}</div>
      <div className="text-2xl font-semibold text-ink-900 tabular-nums mt-1">{value}</div>
      {deltaOk && (
        <div className={`mt-1.5 text-xs font-medium ${up ? 'text-success-600' : 'text-danger-600'}`}>
          {up ? '↑' : '↓'} {Math.abs(delta as number).toFixed(1)}% {deltaLabel || 'vs previous period'}
        </div>
      )}
    </div>
  );
}

function RecordCard({ icon, label, value, context, footer, tone = 'teal' }: {
  icon: React.ReactNode; label: string; value: string; context?: string; footer?: string;
  tone?: 'gold' | 'teal';
}) {
  const bg = tone === 'gold' ? 'bg-amber-500' : 'bg-teal-600';
  const ring = tone === 'gold' ? 'border-amber-500/40' : 'border-ink-100';
  return (
    <div className={`rounded-xl2 bg-white border ${ring} shadow-card p-5`}>
      <div className="flex items-center gap-2 mb-3">
        <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center text-white shrink-0`}>
          {icon}
        </div>
        <div className="text-[11px] font-semibold text-ink-500 uppercase tracking-wider">{label}</div>
      </div>
      <div className="text-xl font-semibold text-ink-900 tabular-nums">{value}</div>
      {context && <div className="text-xs text-ink-500 mt-1">{context}</div>}
      {footer && <div className="text-[11px] text-ink-400 mt-1.5">{footer}</div>}
    </div>
  );
}

function RankTable({ title, rows, valueLabel, countLabel = 'Orders' }: {
  title: string;
  rows: { label: string; sales: number; orders: number }[];
  valueLabel: string;
  countLabel?: string;
}) {
  return (
    <div className="rounded-xl2 bg-white border border-ink-100 shadow-card p-5">
      <h3 className="text-sm font-semibold text-ink-900 mb-3">{title}</h3>
      {rows.length === 0 ? (
        <div className="text-sm text-ink-400 py-6 text-center">No data for this period.</div>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[10px] uppercase tracking-wider text-ink-500">
              <th className="text-left py-1.5 w-6">#</th>
              <th className="text-left py-1.5">Name</th>
              <th className="text-right py-1.5">{valueLabel}</th>
              <th className="text-right py-1.5">{countLabel}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.label + i} className="border-t border-ink-100">
                <td className="py-2 text-ink-400 tabular-nums">{i + 1}</td>
                <td className="py-2 text-ink-800 truncate max-w-[280px]" title={r.label}>{r.label}</td>
                <td className="py-2 text-right text-ink-900 font-semibold tabular-nums">{formatAEDCurrency(r.sales)}</td>
                <td className="py-2 text-right text-ink-600 tabular-nums">{formatNumber(r.orders)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function MiniStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-md bg-ink-50 px-3 py-2.5">
      <div className="text-[10px] uppercase tracking-wider text-ink-500 font-semibold">{label}</div>
      <div className="text-sm font-semibold text-ink-900 tabular-nums mt-0.5">{value}</div>
      {sub && <div className="text-[11px] text-ink-500 mt-0.5">{sub}</div>}
    </div>
  );
}
