// Single source of truth for chart colors — consistent across every page.
export const palette = {
  ink:    '#13202a',
  teal:   '#1f9784',
  tealDk: '#0f7a6c',
  tealLt: '#6dccba',
  tealVL: '#cff2eb',
  gold:   '#b89538',
  goldLt: '#e6cf91',
  success:'#10b981',
  warn:   '#f59e0b',
  danger: '#ef4444',
  accent: '#3b82f6',
  axis:   '#abbac3',
  grid:   '#e9eef1',
  muted:  '#4d5f6a',
};

// Categorical, in deliberate order — used by donuts / multi-series bar charts.
export const categoricalPalette = [
  '#0f7a6c',  // teal-dark
  '#1f9784',  // teal
  '#6dccba',  // teal-light
  '#b89538',  // gold
  '#13202a',  // ink
  '#3eb29c',  // teal-mid
  '#3b82f6',  // accent
  '#e6cf91',  // gold-light
  '#73858f',  // ink-light
  '#10b981',  // success
];

// Sequential (single hue) — used when ordering matters (e.g., top-10 bar charts).
export const sequentialTeal = [
  '#0f7a6c', '#197d6f', '#218172', '#288475', '#2f8878',
  '#368b7b', '#3e8f7e', '#469281', '#509684', '#5a9988',
];
