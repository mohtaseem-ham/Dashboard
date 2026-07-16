// =============================================
// Payment-failed exclusion — strict rule per the Order DetailsV2 sheet:
// Only orders whose **Order Fulfillment** column reads "Payment Failed"
// are excluded. Other column values (delivery status, payment method)
// must NOT trigger exclusion, because "failed delivery" or "cash failed"
// are unrelated.
// =============================================

import type { OrderRow, OrderItemRow } from '@/lib/sheets/types';

const PAYMENT_FAILED_RE = /\bpayment[\s_-]*failed\b/i;

// "closed" in Magento means a credit memo was raised (refund processed), not an
// outright cancellation — exclude it so only explicitly cancelled/rejected orders
// are counted as cancellations.
const CANCEL_RE = /\b(cancel(?:ed|led)?|rejected)\b/i;

export function isPaymentFailedOrder(o: Pick<OrderRow, 'orderFulfillment'>): boolean {
  return PAYMENT_FAILED_RE.test(o.orderFulfillment || '');
}

export function isCancelledOrder(o: Pick<OrderRow, 'orderFulfillment'>): boolean {
  // Only the Order Fulfillment column decides cancellation. Delivery Status can
  // mention "cancel" (e.g. delivery-slot cancellation) on orders that are still
  // Accepted, so it must not be treated as an order-level cancellation signal.
  return CANCEL_RE.test(o.orderFulfillment || '');
}

export function excludePaymentFailedOrders(orders: OrderRow[]): OrderRow[] {
  return orders.filter((o) => !isPaymentFailedOrder(o));
}

export function excludePaymentFailedItems(items: OrderItemRow[], orders: OrderRow[]): OrderItemRow[] {
  const failedSet = new Set<string>();
  for (const o of orders) if (isPaymentFailedOrder(o)) failedSet.add(o.orderNumber);
  return items.filter((i) => !failedSet.has(i.orderNumber) && !PAYMENT_FAILED_RE.test(i.orderFulfillment || ''));
}
