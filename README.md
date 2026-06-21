# Ecommerce Executive Dashboard

A premium, executive-grade ecommerce dashboard that reads **live** from your Google Sheet,
calculates KPIs, and renders responsive charts for sales, products, targets, chat, GA4 and
operations. Built with **Next.js 15 (App Router) + TypeScript + Tailwind CSS + Recharts +
Google Sheets API + GA4 Data API**.

You only configure two things to go live:

1. A Google Sheet ID
2. A Google API key OR a service-account JSON

Refresh the sheet → refresh the dashboard → numbers update.

---

## Pages

| Route          | Page                              | Source                                    |
| -------------- | --------------------------------- | ----------------------------------------- |
| `/`            | Executive Summary                 | All sheets + GA4                          |
| `/sales`       | Ecommerce Sales                   | `Order DetailsV2`                         |
| `/products`    | Products & Categories             | `Order Details Dump`                      |
| `/targets`     | Target vs Achievement             | `Direct Target 2026`                      |
| `/chat`        | Chat Sales & Leads                | `Chat Sale` + `Total Chats` + `Chat Target` + `Missed Chats` |
| `/ga4`         | Website Analytics (GA4)           | GA4 Data API (or sample data)             |
| `/operations`  | Operations & Fulfillment          | `Order DetailsV2`                         |

Global filters live in the header `Filters` drawer and apply to every page:

- Date range, Month, Year
- Source, Campaign, Device
- Product Category, Sub Category 1, Sub Category 2
- Purchase Point, City
- Delivery Method, Delivery Status, Payment Method
- Customer Group, Order Fulfillment

---

## 1. Setup

### Prerequisites
- Node.js **18.18+** (Next.js 15 requirement) — `node -v`
- pnpm/npm/yarn

### Install
```bash
git clone <your-repo>           # or unzip
cd ecommerce-dashboard
npm install
cp .env.example .env.local
```

### Wire up your Google Sheet

The default `.env.example` already points at the supplied sheet:
```
GOOGLE_SHEET_ID=1YphCukTmOqflZ8raD06g6Er05AMecC0UtHx36pYseeI
```

You have two options for auth:

**Option A — API key (easiest, public sheet)**

1. Go to [Google Cloud Console](https://console.cloud.google.com/) → "APIs & Services" → "Library" → enable
   **Google Sheets API**.
2. "Credentials" → "Create credentials" → "API key" → copy it.
3. Restrict the key (recommended): API restrictions → only Sheets API.
4. Open your sheet → **Share** → "Anyone with the link" / **Viewer**.
5. Paste the key into `.env.local`:
   ```
   GOOGLE_API_KEY=AIza...
   ```

**Option B — Service account (recommended, works for private sheets)**

1. Same project → "IAM & Admin" → "Service accounts" → "Create service account" → no roles needed.
2. Open the account → "Keys" → "Add key" → "JSON" → downloads `xxx.json`.
3. Open your sheet → **Share** → paste the service account email (it ends in
   `…@…iam.gserviceaccount.com`) as **Viewer**.
4. Paste the **entire JSON contents** (one line) into `.env.local`:
   ```
   GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"…","private_key":"-----BEGIN PRIVATE KEY-----\n…\n-----END PRIVATE KEY-----\n",…}
   ```
   Tip: in the JSON keyfile, real newlines inside `private_key` must remain as the literal
   `\n` sequence — most editors preserve this automatically when you paste.

### Run it locally
```bash
npm run dev
# → http://localhost:3000
```

You should see all KPIs and charts. Click **Refresh** in the top right at any time, or wait —
the dashboard auto-refreshes every 10 minutes (configurable with
`NEXT_PUBLIC_REFRESH_INTERVAL`).

---

## 2. GA4 (optional)

Without credentials, the `/ga4` page renders **sample data** with a yellow banner. To connect
real GA4:

1. In GA4 (the supplied property is `296096796`), go to **Admin → Property Access Management**
   and add the service-account email (same one as Sheets, or a new one) as **Viewer**.
2. Enable the **Google Analytics Data API** in your Google Cloud project.
3. In `.env.local`:
   ```
   GA4_PROPERTY_ID=296096796
   GA4_SERVICE_ACCOUNT_JSON={"type":"service_account",…}
   ```
4. Restart `npm run dev`. The banner disappears once live data flows.

---

## 3. Folder structure

```
src/
├─ app/
│  ├─ layout.tsx                 ← global providers (data + filters)
│  ├─ page.tsx                   ← Executive Summary
│  ├─ sales/page.tsx
│  ├─ products/page.tsx
│  ├─ targets/page.tsx
│  ├─ chat/page.tsx
│  ├─ ga4/page.tsx
│  ├─ operations/page.tsx
│  ├─ api/
│  │  ├─ sheets/route.ts          ← GET /api/sheets (server-side Sheets fetch)
│  │  └─ ga4/route.ts             ← GET /api/ga4
│  ├─ globals.css
│  ├─ loading.tsx · not-found.tsx · error.tsx
├─ components/
│  ├─ layout/        Sidebar, Header
│  ├─ kpi/           KpiCard, DeltaPill
│  ├─ charts/        ChartCard, TrendLineChart, GroupedBarChart, CategoryBarChart, DonutChart, FunnelChart, palette
│  ├─ filters/       DataContext (live fetch), FilterContext, GlobalFilters drawer
│  ├─ tables/        DataTable (sortable + paginated)
│  └─ ui/            PageShell, Section
├─ hooks/
│  └─ useFilteredData.ts
└─ lib/
   ├─ sheets/        client.ts · parse.ts · types.ts
   ├─ ga4/           client.ts · mock.ts · types.ts
   ├─ kpi/           orders.ts · products.ts · targets.ts · chat.ts
   ├─ filters/       apply.ts
   └─ utils/         format.ts  (parseNumber, parseCurrency, parseDate, normalizeText,
                                 groupByMonth, groupByDate, sumBy, distinctCount,
                                 calculatePercentage, formatters)
```

---

## 4. Data accuracy rules (enforced in code)

| Metric                | Source sheet            | Logic                                                  |
| --------------------- | ----------------------- | ------------------------------------------------------ |
| Total Sales           | `Order DetailsV2`       | Σ `Total Sales`                                        |
| Total Orders          | `Order DetailsV2`       | DISTINCT `Order Number`                                |
| Total Refunds         | `Order DetailsV2`       | Σ `Total Refunded`                                     |
| Net Sales             | `Order DetailsV2`       | Total Sales − Total Refunds                            |
| AOV                   | `Order DetailsV2`       | Total Sales / Total Orders                             |
| Refund %              | `Order DetailsV2`       | Total Refunds / Total Sales                            |
| Total Quantity        | `Order Details Dump`    | Σ `Quantity`                                           |
| SKUs sold             | `Order Details Dump`    | DISTINCT `SKU`                                         |
| Top Product / Brand / Category | `Order Details Dump` | Top entry by sales            |
| Target / Achieved / Gap / Achieved % / YoY % | `Direct Target 2026` | See `lib/kpi/targets.ts` |
| Total Chats           | `Missed Chats` → fallback to `Total Chats` | Σ `Total Chat` / Σ `Count of Chats` |
| Missed % · Attended % · Conversion % | `Missed Chats` | `/Total Chat` |
| Chat Sales            | `Chat Sale`             | Σ `Value`                                              |
| Converted Chats       | `Missed Chats` → fallback `Chat Sale` where `Value > 0` |             |
| Chat Target Achieved %| `Chat Target`           | Achieved / Target                                      |
| GA4 metrics           | GA4 Data API            | `totalUsers`, `sessions`, etc.                         |

**Sales are never double-counted.** Item-level data is used *only* for product/SKU/brand/
category/quantity analysis.

### Data cleaning

`parseNumber`, `parseCurrency`, `parseDate`, `normalizeText` (`src/lib/utils/format.ts`)
tolerate:

- empty rows · blank values · stray whitespace
- currency formatted as `AED 12,300.00` text
- numbers stored as text
- dates as ISO, `DD/MM/YYYY`, `MM/DD/YYYY`, or Excel serial
- header case + extra-spaces differences
- missing campaign / source / device → falls back to `'Unknown'` / `'Direct'` / `'No campaign'`
- duplicate order numbers in `Order DetailsV2` (de-duplicated on first occurrence)

---

## 5. Adding or renaming sheet tabs

Tab names are env-controlled — no code changes needed:

```
SHEET_TAB_ORDER_DUMP=Order Details Dump
SHEET_TAB_ORDERS_V2=Order DetailsV2
SHEET_TAB_TARGET=Direct Target 2026
SHEET_TAB_CHAT_SALE=Chat Sale
SHEET_TAB_TOTAL_CHATS=Total Chats
SHEET_TAB_CHAT_TARGET=Chat Target
SHEET_TAB_MISSED_CHATS=Missed Chats
```

If you add a new column to an existing tab, the parsers in `src/lib/sheets/parse.ts` use
header lookup — so simply add the column name there to expose it.

---

## 6. Deploying

### Vercel (recommended)
1. Push this repo to GitHub / GitLab / Bitbucket.
2. [vercel.com/new](https://vercel.com/new) → import → Next.js auto-detected.
3. Add every variable from `.env.example` in **Settings → Environment Variables**:
   - `GOOGLE_SHEET_ID`
   - `GOOGLE_API_KEY` *or* `GOOGLE_SERVICE_ACCOUNT_JSON`
   - `GA4_PROPERTY_ID` + `GA4_SERVICE_ACCOUNT_JSON` (optional)
   - `NEXT_PUBLIC_REFRESH_INTERVAL` (optional, default 600s)
4. Deploy. URL is shareable with stakeholders immediately.

### Other hosts
Any Node 18+ host: `npm run build && npm run start`.

### Restricting access
The dashboard is read-only — no write actions touch the sheet. To restrict who can view it,
deploy behind:
- Vercel Password Protection (paid plans), or
- A reverse-proxy SSO (Cloudflare Access, Tailscale Funnel, Auth0).

---

## 7. Auto-refresh behaviour

- On every page load
- When the user clicks **Refresh**
- Every `NEXT_PUBLIC_REFRESH_INTERVAL` seconds (default **600s = 10 minutes**, set to `0` to
  disable)
- API responses are returned with `Cache-Control: no-store` so neither the browser nor any
  CDN will stale-serve numbers.

---

## 8. Scripts

```bash
npm run dev        # local dev (hot reload)
npm run build      # production build
npm run start      # serve production build on :3000
npm run lint       # eslint
npm run typecheck  # tsc --noEmit
```

---

## 9. Troubleshooting

| Symptom | Fix |
|---|---|
| `403: The caller does not have permission` | Share the sheet with the service-account email as Viewer. |
| `Requested entity was not found` | Wrong `GOOGLE_SHEET_ID` (must be the ID between `/d/` and `/edit`). |
| One tab has a "warning" chip but others work | A tab name doesn't match — set the `SHEET_TAB_*` env var to the exact tab name. |
| GA4 shows mock banner | Add `GA4_PROPERTY_ID` + `GA4_SERVICE_ACCOUNT_JSON`, grant Viewer access in GA4 admin. |
| Numbers look wrong by a date | Sheet uses ambiguous `MM/DD/YYYY` — parser defaults to DD/MM/YYYY. Set dates as ISO `YYYY-MM-DD` in the sheet for guaranteed parsing. |
| Refunds look high | Some orders have `Total Refunded` populated as a string — `parseCurrency` strips currency symbols, but check for parentheses-negative format. |

---

## 10. License & credit

Built for Chattels & More leadership. MIT-style usage internally.
