export interface Ga4Kpis {
  users: number;
  newUsers: number;
  returningUsers: number;
  sessions: number;
  engagedSessions: number;
  engagementRate: number; // percent
  bounceRate: number;     // percent
  views: number;
  addToCart: number;
  beginCheckout: number;
  purchases: number;
  purchaseRevenue: number;
  conversionRate: number; // percent
}

export interface Ga4TimePoint {
  date: string;   // YYYY-MM-DD
  users: number;
  newUsers: number;
  sessions: number;
}

export interface Ga4Dimension {
  label: string;
  users: number;
  sessions: number;
  revenue: number;
  purchases: number;
}

export interface Ga4FunnelStep {
  step: string;
  value: number;
}

/** % delta values vs the immediately-preceding equal-length window. */
export interface Ga4Deltas {
  users: number;
  newUsers: number;
  returningUsers: number;
  sessions: number;
  engagedSessions: number;
  engagementRate: number;
  bounceRate: number;
  views: number;
  addToCart: number;
  beginCheckout: number;
  purchases: number;
  purchaseRevenue: number;
  conversionRate: number;
}

export interface Ga4Bundle {
  source: 'live' | 'mock';
  range: { startDate: string; endDate: string };
  previousRange: { startDate: string; endDate: string };
  kpis: Ga4Kpis;
  previousKpis: Ga4Kpis;
  deltas: Ga4Deltas;
  trend: Ga4TimePoint[];
  sourceMedium: Ga4Dimension[];
  campaign: Ga4Dimension[];
  device: Ga4Dimension[];
  landingPage: Ga4Dimension[];
  city: Ga4Dimension[];
  country: Ga4Dimension[];
  funnel: Ga4FunnelStep[];
  warnings: string[];
}
