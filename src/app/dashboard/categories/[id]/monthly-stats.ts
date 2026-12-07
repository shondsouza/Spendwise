import { format, parseISO } from "date-fns";

export interface MonthlyStat {
  monthYear: string;
  expenses: number;
  income: number;
}

/**
 * Totals per calendar month, newest first. Grouped on the "yyyy-MM" prefix
 * of the stored date: `new Date("2026-03-01")` is UTC midnight, which is
 * still February for users west of UTC.
 */
export function groupMonthlyStats(
  transactions: ReadonlyArray<{ type: "expense" | "income"; amount: number | null; date: string }>
): MonthlyStat[] {
  const stats = new Map<string, { expenses: number; income: number }>();

  for (const t of transactions) {
    const month = t.date.slice(0, 7);
    const entry = stats.get(month) ?? { expenses: 0, income: 0 };
    if (t.type === "expense") entry.expenses += t.amount || 0;
    else entry.income += t.amount || 0;
    stats.set(month, entry);
  }

  return [...stats]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, totals]) => ({
      monthYear: format(parseISO(`${month}-01`), "MMM yyyy"),
      ...totals,
    }));
}
