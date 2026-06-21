// =============================================
// Server-side Google Sheets client.
// Supports either an API key (public sheet) or a service account (private sheet).
// =============================================

import { google, type sheets_v4 } from 'googleapis';
import {
  parseOrderItems,
  parseOrders,
  parseTargets,
  parseChatSales,
  parseTotalChats,
  parseChatTargets,
  parseMissedChats,
  enrichOrdersWithAttribution,
} from './parse';
import type { SheetsBundle } from './types';

const DEFAULT_TABS = {
  orderDump: 'Order Details Dump',
  ordersV2: 'Order DetailsV2',
  target: 'Direct Target 2026',
  chatSale: 'Chat Sale',
  totalChats: 'Total Chats',
  chatTarget: 'Chat Target',
  missedChats: 'Missed Chats',
};

function getTabs() {
  return {
    orderDump: process.env.SHEET_TAB_ORDER_DUMP || DEFAULT_TABS.orderDump,
    ordersV2: process.env.SHEET_TAB_ORDERS_V2 || DEFAULT_TABS.ordersV2,
    target: process.env.SHEET_TAB_TARGET || DEFAULT_TABS.target,
    chatSale: process.env.SHEET_TAB_CHAT_SALE || DEFAULT_TABS.chatSale,
    totalChats: process.env.SHEET_TAB_TOTAL_CHATS || DEFAULT_TABS.totalChats,
    chatTarget: process.env.SHEET_TAB_CHAT_TARGET || DEFAULT_TABS.chatTarget,
    missedChats: process.env.SHEET_TAB_MISSED_CHATS || DEFAULT_TABS.missedChats,
  };
}

function getSheetId(): string {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) throw new Error('GOOGLE_SHEET_ID env var is missing.');
  return id;
}

async function getSheetsClient(): Promise<sheets_v4.Sheets> {
  // Service account first (recommended)
  const saJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (saJson) {
    try {
      const creds = JSON.parse(saJson);
      const auth = new google.auth.GoogleAuth({
        credentials: creds,
        scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
      });
      return google.sheets({ version: 'v4', auth });
    } catch (e) {
      throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON.');
    }
  }
  // Fall back to API key (sheet must be link-readable)
  const apiKey = process.env.GOOGLE_API_KEY;
  if (apiKey) return google.sheets({ version: 'v4', auth: apiKey });
  throw new Error('Provide either GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_API_KEY.');
}

async function fetchTab(sheets: sheets_v4.Sheets, spreadsheetId: string, range: string) {
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range,
      valueRenderOption: 'UNFORMATTED_VALUE',
      dateTimeRenderOption: 'FORMATTED_STRING',
    });
    return (res.data.values ?? []) as (string | number | null)[][];
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Failed to read tab "${range}": ${msg}`);
  }
}

export async function fetchAllSheets(): Promise<SheetsBundle> {
  const sheets = await getSheetsClient();
  const sheetId = getSheetId();
  const tabs = getTabs();
  const warnings: string[] = [];

  // Pull tabs in parallel
  const results = await Promise.allSettled([
    fetchTab(sheets, sheetId, `${tabs.orderDump}`),
    fetchTab(sheets, sheetId, `${tabs.ordersV2}`),
    fetchTab(sheets, sheetId, `${tabs.target}`),
    fetchTab(sheets, sheetId, `${tabs.chatSale}`),
    fetchTab(sheets, sheetId, `${tabs.totalChats}`),
    fetchTab(sheets, sheetId, `${tabs.chatTarget}`),
    fetchTab(sheets, sheetId, `${tabs.missedChats}`),
  ]);

  const valueOr = <T,>(r: PromiseSettledResult<(string | number | null)[][]>, label: string, fallback: T): (string|number|null)[][] | T => {
    if (r.status === 'fulfilled') return r.value;
    warnings.push(`${label}: ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`);
    return fallback;
  };

  const orderItems = parseOrderItems(valueOr(results[0], tabs.orderDump, []) as (string|number|null)[][]);
  const ordersRaw  = parseOrders(valueOr(results[1], tabs.ordersV2, []) as (string|number|null)[][]);
  const targets    = parseTargets(valueOr(results[2], tabs.target, []) as (string|number|null)[][]);
  const chatSales  = parseChatSales(valueOr(results[3], tabs.chatSale, []) as (string|number|null)[][]);
  const totalChats = parseTotalChats(valueOr(results[4], tabs.totalChats, []) as (string|number|null)[][]);
  const chatTargets= parseChatTargets(valueOr(results[5], tabs.chatTarget, []) as (string|number|null)[][]);
  const missedChats= parseMissedChats(valueOr(results[6], tabs.missedChats, []) as (string|number|null)[][]);

  const orders = enrichOrdersWithAttribution(ordersRaw, orderItems);

  return {
    orderItems,
    orders,
    targets,
    chatSales,
    totalChats,
    chatTargets,
    missedChats,
    fetchedAt: new Date().toISOString(),
    warnings,
  };
}
