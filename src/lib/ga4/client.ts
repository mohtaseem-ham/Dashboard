// =============================================
// GA4 Data API client. Falls back to mock data if env is missing.
// Computes prev-period deltas for every KPI card.
// =============================================

import { BetaAnalyticsDataClient } from '@google-analytics/data';
import { google } from 'googleapis';
import type {
  Ga4Bundle,
  Ga4Deltas,
  Ga4Dimension,
  Ga4FunnelStep,
  Ga4Kpis,
  Ga4TimePoint,
} from './types';
import { buildMockGa4, previousRange } from './mock';
import { calculatePreviousPeriodGrowth } from '@/lib/utils/format';

export interface Ga4Range { startDate: string; endDate: string }

/**
 * Two supported auth modes:
 *  1. Service account (GA4 admin adds the service email as Viewer)
 *  2. OAuth 2.0 with a personal refresh token (user has Viewer access themselves)
 *     — pick this when the GA4 admin refuses to add a service account.
 */
function isLiveConfigured(): boolean {
  if (!process.env.GA4_PROPERTY_ID) return false;
  if (process.env.GA4_SERVICE_ACCOUNT_JSON) return true;
  if (
    process.env.GA4_OAUTH_CLIENT_ID &&
    process.env.GA4_OAUTH_CLIENT_SECRET &&
    process.env.GA4_OAUTH_REFRESH_TOKEN
  ) return true;
  return false;
}

/** Human-readable list of which specific env vars are missing. */
function missingEnvVars(): string {
  const missing: string[] = [];
  if (!process.env.GA4_PROPERTY_ID) missing.push('GA4_PROPERTY_ID');
  const hasSA = Boolean(process.env.GA4_SERVICE_ACCOUNT_JSON);
  const hasOA = Boolean(
    process.env.GA4_OAUTH_CLIENT_ID &&
    process.env.GA4_OAUTH_CLIENT_SECRET &&
    process.env.GA4_OAUTH_REFRESH_TOKEN
  );
  if (!hasSA && !hasOA) {
    const oaMissing: string[] = [];
    if (!process.env.GA4_OAUTH_CLIENT_ID)     oaMissing.push('GA4_OAUTH_CLIENT_ID');
    if (!process.env.GA4_OAUTH_CLIENT_SECRET) oaMissing.push('GA4_OAUTH_CLIENT_SECRET');
    if (!process.env.GA4_OAUTH_REFRESH_TOKEN) oaMissing.push('GA4_OAUTH_REFRESH_TOKEN');
    missing.push(`(missing OAuth vars: ${oaMissing.join(', ') || 'all set'})`);
  }
  return missing.join(', ');
}

function num(v: string | null | undefined): number {
  if (!v) return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function isQuotaError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /RESOURCE_EXHAUSTED|quota/i.test(msg);
}

/**
 * Turn opaque Google auth failures into something actionable. The raw message
 * for a dead refresh token is just "Getting metadata from plugin failed with
 * error: invalid_grant", which says nothing about what to actually do.
 *
 * The usual cause is the OAuth consent screen still being in *Testing*
 * publishing status: Google expires refresh tokens issued by a testing app
 * after 7 days, so live data silently turns back into sample data a week
 * after setup. Publishing the app stops it recurring.
 */
function explainAuthError(msg: string): string | null {
  if (/invalid_grant/i.test(msg)) {
    return 'GA4 OAuth refresh token is no longer valid (invalid_grant). '
      + 'Most likely cause: the OAuth app is still in "Testing" publishing status, '
      + 'and Google expires those refresh tokens after 7 days. '
      + 'Fix: in Google Auth Platform → Audience, click "Publish app" to move it to Production, '
      + 'then regenerate the token (npm run ga4:token) and update GA4_OAUTH_REFRESH_TOKEN in Vercel. '
      + 'Other possible causes: access was revoked, or the Google account password changed.';
  }
  if (/invalid_client|unauthorized_client/i.test(msg)) {
    return 'GA4 OAuth client rejected (invalid_client). Check that GA4_OAUTH_CLIENT_ID and '
      + 'GA4_OAUTH_CLIENT_SECRET in Vercel exactly match the OAuth client in Google Cloud.';
  }
  if (/PERMISSION_DENIED|403/i.test(msg)) {
    return 'GA4 denied access to this property (permission denied). Confirm the authorising Google '
      + 'account still has at least Viewer access to GA4 property ' + (process.env.GA4_PROPERTY_ID || '(unset)') + '.';
  }
  return null;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function getClient(): BetaAnalyticsDataClient {
  // Prefer OAuth if all three OAuth env vars are present — this is the path for
  // users who can't get a service account added to GA4 by their admin.
  const oauthClientId     = process.env.GA4_OAUTH_CLIENT_ID;
  const oauthClientSecret = process.env.GA4_OAUTH_CLIENT_SECRET;
  const oauthRefreshToken = process.env.GA4_OAUTH_REFRESH_TOKEN;
  if (oauthClientId && oauthClientSecret && oauthRefreshToken) {
    const oauth2Client = new google.auth.OAuth2(oauthClientId, oauthClientSecret);
    oauth2Client.setCredentials({ refresh_token: oauthRefreshToken });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return new BetaAnalyticsDataClient({ authClient: oauth2Client as any });
  }
  const credsRaw = process.env.GA4_SERVICE_ACCOUNT_JSON;
  if (!credsRaw) throw new Error('No GA4 credentials configured (need either GA4_SERVICE_ACCOUNT_JSON or GA4_OAUTH_* set)');
  const credentials = JSON.parse(credsRaw);
  return new BetaAnalyticsDataClient({ credentials });
}

function property(): string {
  const id = process.env.GA4_PROPERTY_ID;
  if (!id) throw new Error('GA4_PROPERTY_ID missing');
  return `properties/${id.replace(/^properties\//, '')}`;
}

async function runKpis(client: BetaAnalyticsDataClient, range: Ga4Range): Promise<Ga4Kpis> {
  // GA4 API caps metrics at 10 per runReport call, and separately enforces a
  // per-property CONCURRENT request quota. Splitting into 3 parallel
  // runReport() calls (as before) multiplies fast when this function itself
  // runs twice in parallel (current + previous year) alongside 6 more
  // dimension requests — 13 requests in flight at once trips that quota,
  // especially on wide date ranges where each request takes longer to finish.
  // batchRunReports() bundles all 3 into ONE HTTP call instead.
  // "Returning users" isn't just totalUsers − newUsers because a user can be
  // both new AND returning in the same period; use the newVsReturning
  // dimension for the accurate figure.
  const [batchRes] = await client.batchRunReports({
    property: property(),
    requests: [
      {
        dateRanges: [range],
        metrics: [
          { name: 'totalUsers' },
          { name: 'newUsers' },
          { name: 'sessions' },
          { name: 'engagedSessions' },
          { name: 'engagementRate' },
          { name: 'bounceRate' },
          { name: 'screenPageViews' },
        ],
      },
      {
        dateRanges: [range],
        metrics: [
          { name: 'addToCarts' },
          { name: 'checkouts' },
          { name: 'purchaseRevenue' },
          { name: 'ecommercePurchases' },
        ],
      },
      {
        dateRanges: [range],
        dimensions: [{ name: 'newVsReturning' }],
        metrics: [{ name: 'activeUsers' }],
      },
    ],
  });
  const [trafficRes, ecomRes, nvrRes] = batchRes.reports ?? [];
  const t = trafficRes?.rows?.[0]?.metricValues ?? [];
  const e = ecomRes?.rows?.[0]?.metricValues ?? [];
  const users     = num(t[0]?.value);
  const newUsers  = num(t[1]?.value);
  const sessions  = num(t[2]?.value);
  const engaged   = num(t[3]?.value);
  const purchases = num(e[3]?.value);

  // Extract "returning" row from the newVsReturning breakdown
  let returningUsers = 0;
  for (const row of nvrRes?.rows ?? []) {
    const seg = row.dimensionValues?.[0]?.value?.toLowerCase() ?? '';
    if (seg === 'returning') returningUsers = num(row.metricValues?.[0]?.value);
  }

  return {
    users,
    newUsers,
    returningUsers,
    sessions,
    engagedSessions: engaged,
    engagementRate: num(t[4]?.value) * 100,
    bounceRate: num(t[5]?.value) * 100,
    views: num(t[6]?.value),
    addToCart: num(e[0]?.value),
    beginCheckout: num(e[1]?.value),
    purchaseRevenue: num(e[2]?.value),
    purchases,
    // Ecommerce conversion rate per GA4 docs = (transactions / sessions) × 100
    conversionRate: sessions ? (purchases / sessions) * 100 : 0,
  };
}

async function runTrend(client: BetaAnalyticsDataClient, range: Ga4Range): Promise<Ga4TimePoint[]> {
  const [res] = await client.runReport({
    property: property(),
    dateRanges: [range],
    dimensions: [{ name: 'date' }],
    metrics: [{ name: 'totalUsers' }, { name: 'newUsers' }, { name: 'sessions' }],
    orderBys: [{ dimension: { dimensionName: 'date' } }],
  });
  return (res.rows ?? []).map((row) => {
    const raw = row.dimensionValues?.[0]?.value ?? '';
    const date = raw.length === 8 ? `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}` : raw;
    return {
      date,
      users: num(row.metricValues?.[0]?.value),
      newUsers: num(row.metricValues?.[1]?.value),
      sessions: num(row.metricValues?.[2]?.value),
    };
  });
}

/**
 * Fetch several single-dimension breakdowns (source/medium, campaign, device,
 * landing page, city, country) using as few concurrent HTTP requests as
 * possible: each chunk of up to 3 dimensions goes into one batchRunReports()
 * call, and the (small number of) chunks run in parallel. Returns the
 * per-dimension results in the same order as `dimensions`.
 */
async function runDimensionsBatch(
  client: BetaAnalyticsDataClient,
  range: Ga4Range,
  dimensions: string[],
  limit = 25,
): Promise<Ga4Dimension[][]> {
  const chunks = chunk(dimensions, 3);
  const batchResults = await Promise.all(
    chunks.map((dims) =>
      client.batchRunReports({
        property: property(),
        requests: dims.map((dimension) => ({
          dateRanges: [range],
          dimensions: [{ name: dimension }],
          metrics: [
            { name: 'totalUsers' },
            { name: 'sessions' },
            { name: 'purchaseRevenue' },
            { name: 'ecommercePurchases' },
          ],
          orderBys: [{ metric: { metricName: 'totalUsers' }, desc: true }],
          limit,
        })),
      }),
    ),
  );
  const reports = batchResults.flatMap(([res]) => res.reports ?? []);
  return reports.map((res) =>
    (res.rows ?? []).map((row) => ({
      label: row.dimensionValues?.[0]?.value || '(not set)',
      users: num(row.metricValues?.[0]?.value),
      sessions: num(row.metricValues?.[1]?.value),
      revenue: num(row.metricValues?.[2]?.value),
      purchases: num(row.metricValues?.[3]?.value),
    })),
  );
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

/**
 * Fires every live GA4 request needed for one page load. Kept to as few
 * concurrent HTTP requests as possible (5, down from 13 before batching):
 * current-year KPIs, previous-year KPIs, the trend, and 2 dimension-chunk
 * batches all run in parallel via the outer Promise.all.
 */
async function fetchLiveBundle(client: BetaAnalyticsDataClient, range: Ga4Range, pRange: Ga4Range): Promise<Ga4Bundle> {
  const [kpis, prevKpis, trend, dimResults] = await Promise.all([
    runKpis(client, range),
    runKpis(client, pRange),
    runTrend(client, range),
    runDimensionsBatch(client, range, [
      'sessionSourceMedium', 'sessionCampaignName', 'deviceCategory',
      'landingPage', 'city', 'country',
    ]),
  ]);
  const [sourceMedium, campaign, device, landingPage, city, country] = dimResults;
  const funnel: Ga4FunnelStep[] = [
    { step: 'Views',         value: kpis.views },
    { step: 'Add to Cart',   value: kpis.addToCart },
    { step: 'Begin Checkout',value: kpis.beginCheckout },
    { step: 'Purchases',     value: kpis.purchases },
  ];
  return {
    source: 'live',
    range,
    previousRange: pRange,
    kpis,
    previousKpis: prevKpis,
    deltas: computeDeltas(kpis, prevKpis),
    trend,
    sourceMedium,
    campaign,
    device,
    landingPage,
    city,
    country,
    funnel,
    warnings: [],
  };
}

export async function fetchGa4(range: Ga4Range): Promise<Ga4Bundle> {
  if (!isLiveConfigured()) {
    const mock = buildMockGa4(range.startDate, range.endDate);
    mock.warnings = [`GA4 env vars not set on server: ${missingEnvVars()}`];
    return mock;
  }
  const client = getClient();
  const pRange = previousRange(range.startDate, range.endDate);
  try {
    return await fetchLiveBundle(client, range, pRange);
  } catch (e) {
    if (isQuotaError(e)) {
      // Concurrent-request quota errors are often a transient burst (e.g. two
      // filter changes fired requests seconds apart) — wait briefly and
      // retry once before falling back to sample data.
      await delay(1500);
      try {
        return await fetchLiveBundle(client, range, pRange);
      } catch (e2) {
        const msg2 = e2 instanceof Error ? e2.message : String(e2);
        const mock = buildMockGa4(range.startDate, range.endDate);
        mock.warnings.unshift(`GA4 live request failed after retry: ${msg2}. Showing sample data.`);
        return mock;
      }
    }
    const msg = e instanceof Error ? e.message : String(e);
    const mock = buildMockGa4(range.startDate, range.endDate);
    const hint = explainAuthError(msg);
    if (hint) mock.warnings.unshift(hint);
    mock.warnings.unshift(`GA4 live request failed: ${msg}. Showing sample data.`);
    return mock;
  }
}
