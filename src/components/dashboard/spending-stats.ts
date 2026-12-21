/**
 * Pure helpers for the dashboard and analytics spending statistics.
 * Dates are "yyyy-MM-dd" strings, as stored in the database.
 */

export interface DatedAmount {
  amount: number | string | null;
  date: string;
}

export function sumAmounts(rows: ReadonlyArray<{ amount: number | string | null }>): number {
  return rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
}

/** Sum of the rows dated between `from` and `to`, both included. */
export function sumInDateRange(rows: ReadonlyArray<DatedAmount>, from: string, to: string): number {
  return sumAmounts(rows.filter((row) => row.date >= from && row.date <= to));
}

/**
 * Percentage change from `previous` to `current` (positive = spending went
 * up). Null when there is nothing to compare with.
 */
export function spendingChangePercent(current: number, previous: number): number | null {
  if (!(previous > 0)) return null;
  return ((current - previous) / previous) * 100;
}

/** Average per day over the days elapsed so far (today included). */
export function dailyAverage(total: number, daysElapsed: number): number {
  return daysElapsed > 0 ? Math.round(total / daysElapsed) : 0;
}
