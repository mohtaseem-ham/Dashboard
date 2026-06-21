// One-off CSV → JSON conversion. Reads the Shopify-style product export and
// builds a compact SKU → { name, image } lookup. Run with:
//   node scripts/build-product-images.mjs <path/to/products_export.csv>

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const inputArg = process.argv[2];
if (!inputArg) {
  console.error('Usage: node scripts/build-product-images.mjs <csv>');
  process.exit(1);
}

const raw = readFileSync(resolve(inputArg), 'utf8').replace(/^﻿/, '');

// Minimal CSV parser handling double-quoted fields with embedded commas/newlines.
function parseCsv(text) {
  const rows = [];
  let cur = [''];
  let i = 0;
  let inQ = false;
  while (i < text.length) {
    const c = text[i];
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') { cur[cur.length - 1] += '"'; i += 2; continue; }
      if (c === '"') { inQ = false; i++; continue; }
      cur[cur.length - 1] += c; i++; continue;
    }
    if (c === '"') { inQ = true; i++; continue; }
    if (c === ',') { cur.push(''); i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') {
      rows.push(cur);
      cur = [''];
      i++;
      continue;
    }
    cur[cur.length - 1] += c; i++;
  }
  if (cur.length > 1 || cur[0] !== '') rows.push(cur);
  return rows;
}

const rows = parseCsv(raw);
if (rows.length < 2) {
  console.error('CSV looks empty');
  process.exit(1);
}
const headers = rows[0].map((h) => h.trim().toLowerCase());
const skuIdx   = headers.indexOf('sku');
const nameIdx  = headers.indexOf('name');
const imageIdx = headers.indexOf('base_image');
if (skuIdx < 0 || imageIdx < 0) {
  console.error('CSV must have at least "sku" and "base_image" columns');
  process.exit(1);
}

const lookup = {};
let count = 0;
for (let i = 1; i < rows.length; i++) {
  const row = rows[i];
  const sku = (row[skuIdx] || '').trim();
  const image = (row[imageIdx] || '').trim();
  const name = nameIdx >= 0 ? (row[nameIdx] || '').trim() : '';
  if (!sku) continue;
  // First occurrence wins, but prefer non-empty image
  if (!lookup[sku] || (!lookup[sku].image && image)) {
    lookup[sku] = { name, image };
    if (image) count++;
  }
}

const outPath = resolve(here, '..', 'src', 'data', 'product-images.json');
writeFileSync(outPath, JSON.stringify(lookup));
const totalKeys = Object.keys(lookup).length;
console.log(`Wrote ${totalKeys.toLocaleString()} SKUs (${count.toLocaleString()} with images) → ${outPath}`);
