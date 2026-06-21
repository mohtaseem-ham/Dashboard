// =============================================
// Domain types — one per sheet tab
// =============================================

export interface OrderItemRow {
  orderNumber: string;
  uniqueOrder: string;
  sku: string;
  brand: string;
  productName: string;
  quantity: number;
  amount: number;
  source: string;
  campaign: string;
  device: string;
  productCategory: string;
  subCategory1: string;
  subCategory2: string;
  purchasePoint: string;
  purchaseDate: Date | null;
  billToName: string;
  shipToName: string;
  amountPaidPayable: number;
  finalPayment: number;
  deliveryMethod: string;
  orderFulfillment: string;
  deliveryStatus: string;
  city: string;
  customerEmail: string;
  customerGroup: string;
  paymentMethod: string;
  couponCode: string;
}

export interface OrderRow {
  orderNumber: string;
  purchasePoint: string;
  purchaseDate: Date | null;
  billToName: string;
  shipToName: string;
  totalSales: number;
  amountPaidPayable: number;
  orderFulfillment: string;
  customerEmail: string;
  customerGroup: string;
  subtotal: number;
  shippingHandling: number;
  customerName: string;
  paymentMethod: string;
  totalRefunded: number;
  allocatedSources: string;
  pickupLocationCode: string;
  giftWrap: string;
  phone: string;
  storeCredit: number;
  discountAmount: number;
  couponCode: string;
  city: string;
  deliveryStatus: string;
  deliveryMethod: string;
  // GA4-style attribution carried over from item dump where available
  source?: string;
  campaign?: string;
  device?: string;
}

export interface TargetRow {
  month: string;          // raw label
  monthKey: string;       // YYYY-MM
  target: number;
  achieved: number;
  year: number | null;
  previousYearAchieved: number;
  yoyPct: number;
  achievedPct: number;
}

export interface ChatSaleRow {
  contact: string;
  date: Date | null;
  value: number;
  month: string;
  monthKey: string;
}

export interface TotalChatRow {
  date: Date | null;
  count: number;
  month: string;
  monthKey: string;
}

export interface ChatTargetRow {
  month: string;
  monthKey: string;
  target: number;
  achieved: number;
}

export interface MissedChatRow {
  month: string;
  monthKey: string;
  missed: number;
  total: number;
  attended: number;
  converted: number;
}

export interface SheetsBundle {
  orderItems: OrderItemRow[];
  orders: OrderRow[];
  targets: TargetRow[];
  chatSales: ChatSaleRow[];
  totalChats: TotalChatRow[];
  chatTargets: ChatTargetRow[];
  missedChats: MissedChatRow[];
  fetchedAt: string;
  warnings: string[];
}
