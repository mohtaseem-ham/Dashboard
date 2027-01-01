// =============================================
// Year-policy helpers
// =============================================
// From 2027 onwards Chattels & More does not track chat-sale targets.
// When the user's selected period sits entirely in 2027+, the Executive
// Summary + Targets pages should hide the Chat target / Combined target
// sections. Operational chat metrics (total chats, missed chats,
// conversion %) stay visible — those are about chat operations, not
// chat sales.
// =============================================

import type { DashboardFilters } from './apply';

export const DIRECT_ONLY_FROM_YEAR = 2027;

/**
 * Returns true when the selected period is ENTIRELY in {DIRECT_ONLY_FROM_YEAR}
 * or later. If any part of the period overlaps an earlier year (where chat-sale
 * targets still exist), returns false so the chat/combined cards keep rendering.
 *
 * With no filters set, falls back to the current calendar year.
 */
export function isDirectOnlyPeriod(
  f: DashboardFilters,
  fromYear: number = DIRECT_ONLY_FROM_YEAR
): boolean {
  if (f.year) return Number(f.year) >= fromYear;
  if (f.month) return Number(f.month.slice(0, 4)) >= fromYear;
  if (f.dateFrom || f.dateTo) {
    const fYear = f.dateFrom ? Number(f.dateFrom.slice(0, 4)) : null;
    const tYear = f.dateTo   ? Number(f.dateTo.slice(0, 4))   : null;
    // Show chat UI if ANY part of the range touches a pre-fromYear year.
    if (fYear != null && fYear < fromYear) return false;
    if (tYear != null && tYear < fromYear) return false;
    // Otherwise the whole window sits in fromYear+.
    return true;
  }
  // No date filter — use today's year.
  return new Date().getUTCFullYear() >= fromYear;
}
