import type { Ga4Bundle, Ga4Kpis, Ga4Deltas } from './types';
import { calculatePreviousPeriodGrowth } from '@/lib/utils/format';

/** Deterministic mock dataset for both current + previous window. */
function buildKpis(startDate: string, endDate: string, mult = 1): { kpis: Ga4Kpis; trend: Ga4Bundle['trend'] } {
  const days: { date: string; users: number; newUsers: number; sessions: number }[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);
  const total = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
  for (let i = 0; i < total; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    const base = Math.round((800 + 220 * Math.sin(i / 3.5) + (i % 7 === 0 ? 400 : 0)) * mult);
    days.push({
      date: d.toISOString().slice(0, 10),
      users: base,
      newUsers: Math.round(base * 0.55),
      sessions: Math.round(base * 1.35),
    });
  }
  const users = days.reduce((a, b) => a + b.users, 0);
  const newUsers = days.reduce((a, b) => a + b.newUsers, 0);
  const sessions = days.reduce((a, b) => a + b.sessions, 0);
  const engagedSessions = Math.round(sessions * 0.58);
  const views = Math.round(sessions * 3.4);
  const addToCart = Math.round(sessions * 0.082);
  const beginCheckout = Math.round(addToCart * 0.55);
  const purchases = Math.round(beginCheckout * 0.42);
  const revenue = Math.round(purchases * 1280);
  return {
    trend: days,
    kpis: {
      users,
      newUsers,
      returningUsers: users - newUsers,
      sessions,
      engagedSessions,
      engagementRate: (engagedSessions / sessions) * 100,
      bounceRate: 100 - (engagedSessions / sessions) * 100,
      views,
      addToCart,
      beginCheckout,
      purchases,
      purchaseRevenue: revenue,
      conversionRate: (purchases / sessions) * 100,
    },
  };
}

/**
 * Year-over-year comparison window: same calendar dates, one year earlier.
 * Matches what Looker Studio / GA4 default reports show for "compared to
 * previous year". Handles Feb 29 by falling back to Feb 28.
 */
export function previousRange(startDate: string, endDate: string) {
  const shiftYear = (iso: string): string => {
    const d = new Date(iso + 'T00:00:00Z');
    const y = d.getUTCFullYear() - 1;
    const m = d.getUTCMonth();
    let day = d.getUTCDate();
    // Guard against Feb 29 → Feb 28 in non-leap prior year
    const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    if (day > lastDay) day = lastDay;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${y}-${pad(m + 1)}-${pad(day)}`;
  };
  return {
    startDate: shiftYear(startDate),
    endDate:   shiftYear(endDate),
  };
}

function computeDeltas(cur: Ga4Kpis, prev: Ga4Kpis): Ga4Deltas {
  const d = (a: number, b: number) => calculatePreviousPeriodGrowth(a, b);
  return {
    users: d(cur.users, prev.users),
    newUsers: d(cur.newUsers, prev.newUsers),
    returningUsers: d(cur.returningUsers, prev.returningUsers),
    sessions: d(cur.sessions, prev.sessions),
    engagedSessions: d(cur.engagedSessions, prev.engagedSessions),
    engagementRate: d(cur.engagementRate, prev.engagementRate),
    bounceRate: d(cur.bounceRate, prev.bounceRate),
    views: d(cur.views, prev.views),
    addToCart: d(cur.addToCart, prev.addToCart),
    beginCheckout: d(cur.beginCheckout, prev.beginCheckout),
    purchases: d(cur.purchases, prev.purchases),
    purchaseRevenue: d(cur.purchaseRevenue, prev.purchaseRevenue),
    conversionRate: d(cur.conversionRate, prev.conversionRate),
  };
}

export function buildMockGa4(startDate: string, endDate: string): Ga4Bundle {
  const pRange = previousRange(startDate, endDate);
  const cur = buildKpis(startDate, endDate, 1);
  const prev = buildKpis(pRange.startDate, pRange.endDate, 0.91);
  const k = cur.kpis;
  return {
    source: 'mock',
    range: { startDate, endDate },
    previousRange: pRange,
    kpis: k,
    previousKpis: prev.kpis,
    deltas: computeDeltas(k, prev.kpis),
    trend: cur.trend,
    sourceMedium: [
      { label: 'google / organic',    users: 28430, sessions: 36120, revenue: 184500, purchases: 142 },
      { label: 'google / cpc',        users: 18210, sessions: 24340, revenue: 211800, purchases: 178 },
      { label: 'direct / (none)',     users: 12340, sessions: 16210, revenue: 92140,  purchases: 71  },
      { label: 'meta / paid_social',  users: 9210,  sessions: 11890, revenue: 64210,  purchases: 49  },
      { label: 'instagram / referral',users: 5210,  sessions: 6420,  revenue: 21800,  purchases: 18  },
      { label: 'newsletter / email',  users: 3120,  sessions: 4180,  revenue: 18420,  purchases: 17  },
    ],
    campaign: [
      { label: 'Summer Living Sale 2026', users: 8420, sessions: 11430, revenue: 124200, purchases: 96 },
      { label: 'Brand — Always On',       users: 14210,sessions: 18920, revenue: 187420, purchases: 152},
      { label: 'Remarketing — Cart',      users: 3290, sessions: 4810,  revenue: 89420,  purchases: 71 },
      { label: 'Showroom — Dubai',        users: 2410, sessions: 3120,  revenue: 31250,  purchases: 24 },
      { label: '(not set)',               users: 18420,sessions: 22310, revenue: 56120,  purchases: 41 },
    ],
    device: [
      { label: 'mobile',  users: 41220, sessions: 51310, revenue: 312400, purchases: 248 },
      { label: 'desktop', users: 22410, sessions: 31120, revenue: 248120, purchases: 192 },
      { label: 'tablet',  users: 3120,  sessions: 4320,  revenue: 28210,  purchases: 19  },
    ],
    landingPage: [
      { label: '/',                         users: 18420, sessions: 22310, revenue: 132100, purchases: 102 },
      { label: '/collections/living-room',  users: 9420,  sessions: 11820, revenue: 122400, purchases: 92  },
      { label: '/collections/bedroom',      users: 6810,  sessions: 8120,  revenue: 92140,  purchases: 71  },
      { label: '/collections/dining',       users: 4920,  sessions: 6210,  revenue: 71420,  purchases: 54  },
      { label: '/sale',                     users: 7820,  sessions: 9410,  revenue: 81210,  purchases: 62  },
    ],
    city: [
      { label: 'Dubai',     users: 28210, sessions: 34120, revenue: 312100, purchases: 248 },
      { label: 'Abu Dhabi', users: 12340, sessions: 14820, revenue: 142100, purchases: 112 },
      { label: 'Sharjah',   users: 6210,  sessions: 7920,  revenue: 64210,  purchases: 49  },
      { label: 'Ajman',     users: 2810,  sessions: 3210,  revenue: 18420,  purchases: 14  },
      { label: 'Other',     users: 3120,  sessions: 4180,  revenue: 24820,  purchases: 19  },
    ],
    country: [
      { label: 'United Arab Emirates', users: 48210, sessions: 61240, revenue: 540120, purchases: 421 },
      { label: 'Saudi Arabia',         users: 6210,  sessions: 8120,  revenue: 38120,  purchases: 28  },
      { label: 'India',                users: 4210,  sessions: 5210,  revenue: 8210,   purchases: 6   },
      { label: 'United Kingdom',       users: 2120,  sessions: 2810,  revenue: 6240,   purchases: 4   },
    ],
    funnel: [
      { step: 'Views',         value: k.views },
      { step: 'Add to Cart',   value: k.addToCart },
      { step: 'Begin Checkout',value: k.beginCheckout },
      { step: 'Purchases',     value: k.purchases },
    ],
    warnings: [
      'GA4 credentials not configured — showing sample data. See README → "GA4 setup" to enable live data.',
    ],
  };
}
