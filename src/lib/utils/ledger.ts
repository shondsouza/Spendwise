import { format, isValid, parse } from "date-fns";

/** Helpers for the paged Expenses/Income ledgers. Pure: safe to use from server actions and tests. */

export type LedgerRange = "Week" | "Month" | "Year";

/** Rows loaded per "Load more" click. */
export const LEDGER_PAGE_SIZE = 50;
/** Largest page a server action will return in one call. */
export const MAX_LEDGER_PAGE_SIZE = 100;
/** Rows fetched per request when totalling a period. */
export const SUM_BATCH_SIZE = 1000;

/** Inclusive `.range(from, to)` bounds for a page, with the limit clamped to 1..MAX_LEDGER_PAGE_SIZE. */
export function getPageRange(offset: number, limit: number): { from: number; to: number } {
  const from = Math.max(Math.floor(offset) || 0, 0);
  const pageSize = Math.min(Math.max(Math.floor(limit) || 1, 1), MAX_LEDGER_PAGE_SIZE);
  return { from, to: from + pageSize - 1 };
}

/** Sum amounts in whole cents so totals don't pick up float drift. */
export function sumAmounts(rows: { amount: number | string | null }[]): number {
  const cents = rows.reduce((sum, row) => sum + Math.round((Number(row.amount) || 0) * 100), 0);
  return cents / 100;
}

export interface AmountPage {
  data: { amount: number | string | null }[] | null;
  error: { message: string } | null;
  count: number | null;
}

/**
 * Total every row of a query by fetching it in batches. Stops when `count` rows have been read
 * (or a batch comes back empty), so a server-side max-rows cap below `batchSize` can't cut it short.
 */
export async function sumAllPages(
  fetchPage: (from: number, to: number) => Promise<AmountPage>,
  batchSize = SUM_BATCH_SIZE
): Promise<{ total: number; count: number; error: string | null }> {
  let cents = 0;
  let read = 0;
  let expected: number | null = null;

  while (expected === null || read < expected) {
    const { data, error, count } = await fetchPage(read, read + batchSize - 1);
    if (error) return { total: 0, count: 0, error: error.message };
    if (expected === null) expected = count ?? Number.POSITIVE_INFINITY;
    if (!data || data.length === 0) break;
    cents += Math.round(sumAmounts(data) * 100);
    read += data.length;
  }

  return { total: cents / 100, count: read, error: null };
}

/** Local calendar date as yyyy-MM-dd (not the UTC date that toISOString gives). */
export function localDateString(date: Date = new Date()): string {
  return format(date, "yyyy-MM-dd");
}

/** The yyyy-MM-dd bounds (inclusive, local time) of a mobile ledger range ending today. */
export function getLedgerPeriod(
  range: LedgerRange,
  now: Date = new Date()
): { startDate: string; endDate: string } {
  const start = new Date(now);
  if (range === "Week") start.setDate(now.getDate() - 6);
  if (range === "Month") start.setDate(1);
  if (range === "Year") start.setMonth(0, 1);
  return { startDate: localDateString(start), endDate: localDateString(now) };
}

/** True for a real calendar date written as yyyy-MM-dd. */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = parse(value, "yyyy-MM-dd", new Date());
  return isValid(parsed) && format(parsed, "yyyy-MM-dd") === value;
}
