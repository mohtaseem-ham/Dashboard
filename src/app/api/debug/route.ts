import { NextResponse } from 'next/server';
import { fetchAllSheets } from '@/lib/sheets/client';
import {
  excludePaymentFailedOrders,
  isPaymentFailedOrder,
  isCancelledOrder,
} from '@/lib/filters/paymentStatus';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET /api/debug?from=YYYY-MM-DD&to=YYYY-MM-DD
 *
 * Returns a full audit of how data flows from the sheets through parsing,
 * payment-failed exclusion, and the active date window. Use this to pinpoint
 * where rows are being dropped vs your manual count from the sheet.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const from = url.searchParams.get('from'); // YYYY-MM-DD
  const to   = url.searchParams.get('to');

  try {
    const bundle = await fetchAllSheets();

    // ── Orders audit ──
    const ordersRaw       = bundle.orders;
    const ordersClean     = excludePaymentFailedOrders(ordersRaw);
    const ordersPaymentFailed = ordersRaw.filter((o) => isPaymentFailedOrder(o));
    const ordersCancelled = ordersClean.filter((o) => isCancelledOrder(o));

    const inRange = (d: Date | null) => {
      if (!d) return false;
      if (from && d < new Date(from + 'T00:00:00Z')) return false;
      if (to && d > new Date(to + 'T23:59:59Z')) return false;
      return true;
    };

    const ordersInRange = ordersClean.filter((o) => inRange(o.purchaseDate));
    const ordersInRangeIncCancelled = ordersInRange; // same — cancellations not excluded
    const ordersInRangeNoDate = ordersClean.filter((o) => !o.purchaseDate);

    // Payment-failed list inside the window
    const failedInRange = ordersRaw.filter((o) => isPaymentFailedOrder(o) && inRange(o.purchaseDate));

    // Cancelled subset
    const cancelledInRange = ordersInRange.filter((o) => isCancelledOrder(o));

    const sumSales = (rows: typeof ordersRaw) => rows.reduce((a, b) => a + (b.totalSales || 0), 0);

    const ordersAudit = {
      window: { from, to },
      totals: {
        rowsFetched: ordersRaw.length,
        paymentFailed: ordersPaymentFailed.length,
        cleanedTotal: ordersClean.length,
        cleanedWithoutDate: ordersClean.filter((o) => !o.purchaseDate).length,
      },
      inWindow: {
        orderCount: ordersInRange.length,
        ordersIncludingCancelled: ordersInRangeIncCancelled.length,
        cancelledCount: cancelledInRange.length,
        paymentFailedInWindow: failedInRange.length,
        cleanedRowsMissingDate: ordersInRangeNoDate.length,
        totalSales: sumSales(ordersInRange),
        cancelledSales: sumSales(cancelledInRange),
        netSales: sumSales(ordersInRange) - sumSales(cancelledInRange),
      },
      paymentFailedExamples: ordersPaymentFailed.slice(0, 5).map((o) => ({
        orderNumber: o.orderNumber, orderFulfillment: o.orderFulfillment, date: o.purchaseDate, total: o.totalSales,
      })),
      cancelledExamples: cancelledInRange.slice(0, 10).map((o) => ({
        orderNumber: o.orderNumber, orderFulfillment: o.orderFulfillment, date: o.purchaseDate, total: o.totalSales,
      })),
      rowsMissingDateExamples: ordersInRangeNoDate.slice(0, 5).map((o) => ({
        orderNumber: o.orderNumber, total: o.totalSales,
      })),
      // Per-day breakdown
      perDay: (() => {
        const m = new Map<string, { count: number; sales: number }>();
        for (const o of ordersInRange) {
          if (!o.purchaseDate) continue;
          const key = o.purchaseDate.toISOString().slice(0, 10);
          const cur = m.get(key) ?? { count: 0, sales: 0 };
          cur.count++;
          cur.sales += o.totalSales || 0;
          m.set(key, cur);
        }
        return Array.from(m.entries()).sort().map(([date, v]) => ({ date, count: v.count, sales: v.sales }));
      })(),
    };

    // ── Order Items (Order Details Dump) audit ──
    const itemsRaw = bundle.orderItems;
    const itemsInRange = itemsRaw.filter((i) => inRange(i.purchaseDate));
    const itemsMonthKeys = Array.from(new Set(
      itemsRaw.map((i) => i.purchaseDate ? i.purchaseDate.toISOString().slice(0, 7) : '')
        .filter(Boolean)
    )).sort();
    const itemsAudit = {
      totals: {
        rowsFetched: itemsRaw.length,
        rowsWithDate: itemsRaw.filter((i) => i.purchaseDate != null).length,
        rowsWithoutDate: itemsRaw.filter((i) => i.purchaseDate == null).length,
      },
      inWindow: {
        rowCount: itemsInRange.length,
        totalQuantity: itemsInRange.reduce((s, i) => s + (i.quantity || 0), 0),
        totalAmount: itemsInRange.reduce((s, i) => s + (i.amount || 0), 0),
      },
      monthKeysPresent: itemsMonthKeys,
      first10Raw: itemsRaw.slice(0, 10).map((i) => ({
        orderNumber: i.orderNumber, sku: i.sku, productName: i.productName,
        quantity: i.quantity, amount: i.amount, date: i.purchaseDate,
      })),
      last10Raw: itemsRaw.slice(-10).map((i) => ({
        orderNumber: i.orderNumber, sku: i.sku, productName: i.productName,
        quantity: i.quantity, amount: i.amount, date: i.purchaseDate,
      })),
    };

    // ── Chat audit ──
    const chatSalesRaw = bundle.chatSales;
    const chatSalesInWindow = chatSalesRaw.filter((r) => {
      if (from || to) return inRange(r.date);
      return true;
    });
    const chatTargetsRaw = bundle.chatTargets;

    const chatAudit = {
      chatSale: {
        rowsFetched: chatSalesRaw.length,
        rowsWithDate: chatSalesRaw.filter((r) => r.date != null).length,
        rowsWithoutDate: chatSalesRaw.filter((r) => r.date == null).length,
        rowsInWindow: chatSalesInWindow.length,
        sumInWindow: chatSalesInWindow.reduce((a, b) => a + (b.value || 0), 0),
        // Unique monthKeys present
        monthKeys: Array.from(new Set(chatSalesRaw.map((r) => r.monthKey).filter(Boolean))).sort(),
        examples: chatSalesRaw.slice(0, 10).map((r) => ({
          contact: r.contact, date: r.date, month: r.month, monthKey: r.monthKey, value: r.value,
        })),
      },
      chatTarget: {
        rowsFetched: chatTargetsRaw.length,
        rows: chatTargetsRaw.map((r) => ({
          month: r.month, monthKey: r.monthKey, target: r.target, achieved: r.achieved,
        })),
      },
      directTarget: {
        rowsFetched: bundle.targets.length,
        rows: bundle.targets.map((r) => ({
          month: r.month, monthKey: r.monthKey, year: r.year,
          target: r.target, achieved: r.achieved, previousYearAchieved: r.previousYearAchieved,
        })),
      },
      missedChats: {
        rowsFetched: bundle.missedChats.length,
        rows: bundle.missedChats.map((r) => ({
          month: r.month, monthKey: r.monthKey, total: r.total, attended: r.attended, missed: r.missed, converted: r.converted,
        })),
      },
    };

    return NextResponse.json({ ok: true, data: { ordersAudit, itemsAudit, chatAudit, warnings: bundle.warnings } }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
