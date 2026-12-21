import { format, parseISO, subMonths } from "date-fns";
import type { createClient } from "@/lib/supabase/client";
import type { CategoryAmount, PeriodAmount } from "@/components/dashboard/period-totals";
import { dailyAverage, spendingChangePercent } from "@/components/dashboard/spending-stats";
import { getLocalMonthBounds } from "@/lib/utils/local-date";

type BrowserClient = ReturnType<typeof createClient>;

export interface MonthlyTrendItem {
  month: string;
  expenses: number;
  income: number;
}

export interface AnalyticsStats {
  dailyAverage: number;
  biggestExpense: number;
  /** Percentage change, month to date vs the same days last month; null if no data. */
  monthOverMonthChange: number | null;
}

export interface AnalyticsData {
  monthlyTrend: MonthlyTrendItem[];
  months: PeriodAmount[];
  years: PeriodAmount[];
  allTime: Omit<PeriodAmount, "period">;
  stats: AnalyticsStats;
}

interface DatedAmountRow {
  amount: number | null;
  date: string;
  category: string | null;
}

export interface AggregatedPeriods {
  months: Map<string, number>;
  years: Map<string, number>;
  /** Total per day ("yyyy-MM-dd"). */
  days: Map<string, number>;
  categoriesByMonth: Map<string, Map<string, number>>;
  categoriesByYear: Map<string, Map<string, number>>;
  categoriesAllTime: Map<string, number>;
  /** Largest single row per month ("yyyy-MM"). */
  maxByMonth: Map<string, number>;
  total: number;
}

const PAGE_SIZE = 1000;

export async function getAggregatedPeriods(
  supabase: BrowserClient,
  table: "expenses" | "income",
  userId: string
) {
  let start = 0;
  const result: AggregatedPeriods = {
    months: new Map(),
    years: new Map(),
    days: new Map(),
    categoriesByMonth: new Map(),
    categoriesByYear: new Map(),
    categoriesAllTime: new Map(),
    maxByMonth: new Map(),
    total: 0,
  };

  for (;;) {
    // `id` breaks ties between rows on the same date: without a unique
    // tiebreaker the order is not stable, so pages could skip or repeat rows.
    const { data, error } = await supabase
      .from(table)
      .select("amount, date, category")
      .eq("user_id", userId)
      .order("date", { ascending: false })
      .order("id", { ascending: false })
      .range(start, start + PAGE_SIZE - 1);
    if (error) throw error;
    if (!data?.length) break;
    for (const row of data as DatedAmountRow[]) {
      const amount = Number(row.amount) || 0;
      const month = row.date.slice(0, 7);
      const year = row.date.slice(0, 4);
      result.months.set(month, (result.months.get(month) ?? 0) + amount);
      result.years.set(year, (result.years.get(year) ?? 0) + amount);
      result.days.set(row.date, (result.days.get(row.date) ?? 0) + amount);
      const category = row.category?.trim() || "Uncategorized";
      const monthCategories = result.categoriesByMonth.get(month) ?? new Map<string, number>();
      monthCategories.set(category, (monthCategories.get(category) ?? 0) + amount);
      result.categoriesByMonth.set(month, monthCategories);
      const yearCategories = result.categoriesByYear.get(year) ?? new Map<string, number>();
      yearCategories.set(category, (yearCategories.get(category) ?? 0) + amount);
      result.categoriesByYear.set(year, yearCategories);
      result.categoriesAllTime.set(
        category,
        (result.categoriesAllTime.get(category) ?? 0) + amount
      );
      result.maxByMonth.set(month, Math.max(result.maxByMonth.get(month) ?? 0, amount));
      result.total += amount;
    }
    if (data.length < PAGE_SIZE) break;
    start += PAGE_SIZE;
  }

  return result;
}

export function combinePeriodAmounts(expenses: AggregatedPeriods, income: AggregatedPeriods) {
  const months = new Set([...expenses.months.keys(), ...income.months.keys()]);
  const years = new Set([...expenses.years.keys(), ...income.years.keys()]);
  const categories = (source: Map<string, number> | undefined): CategoryAmount[] =>
    [...(source ?? new Map())]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

  return {
    months: [...months]
      .sort((a, b) => b.localeCompare(a))
      .map((period) => ({
        period,
        expenses: expenses.months.get(period) ?? 0,
        income: income.months.get(period) ?? 0,
        categories: categories(expenses.categoriesByMonth.get(period)),
      })),
    years: [...years]
      .sort((a, b) => b.localeCompare(a))
      .map((period) => ({
        period,
        expenses: expenses.years.get(period) ?? 0,
        income: income.years.get(period) ?? 0,
        categories: categories(expenses.categoriesByYear.get(period)),
      })),
    allTime: {
      expenses: expenses.total,
      income: income.total,
      categories: categories(expenses.categoriesAllTime),
    },
  };
}

function sumDays(days: Map<string, number>, from: string, to: string) {
  let total = 0;
  for (const [day, amount] of days) {
    if (day >= from && day <= to) total += amount;
  }
  return total;
}

/** This month's stats for `now` in `timeZone`. */
export function buildAnalyticsStats(
  expenses: AggregatedPeriods,
  now: Date,
  timeZone: string
): AnalyticsStats {
  const bounds = getLocalMonthBounds(now, timeZone);
  const currentMonth = bounds.monthStart.slice(0, 7);
  const monthToDate = sumDays(expenses.days, bounds.monthStart, bounds.today);
  const prevMonthToDate = sumDays(expenses.days, bounds.prevMonthStart, bounds.prevMonthToDateEnd);

  return {
    dailyAverage: dailyAverage(monthToDate, bounds.dayOfMonth),
    biggestExpense: expenses.maxByMonth.get(currentMonth) ?? 0,
    monthOverMonthChange: spendingChangePercent(monthToDate, prevMonthToDate),
  };
}

export function buildMonthlyTrend(
  expenses: AggregatedPeriods,
  income: AggregatedPeriods,
  now: Date,
  timeZone: string
): MonthlyTrendItem[] {
  const monthStart = parseISO(getLocalMonthBounds(now, timeZone).monthStart);
  const trend: MonthlyTrendItem[] = [];
  for (let i = 5; i >= 0; i--) {
    const date = subMonths(monthStart, i);
    const key = format(date, "yyyy-MM");
    trend.push({
      month: format(date, "MMM"),
      expenses: expenses.months.get(key) ?? 0,
      income: income.months.get(key) ?? 0,
    });
  }
  return trend;
}

/**
 * Everything the Analytics page shows, or null when there is no session
 * (the caller must stop loading and send the user to sign in).
 */
export async function loadAnalytics(
  supabase: BrowserClient,
  now: Date,
  timeZone: string
): Promise<AnalyticsData | null> {
  // Local session read: no network round trip. Row-level security still
  // limits every query below to this user's rows.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return null;

  // Two queries (run in parallel) give every row we need; the trend and
  // this month's stats are derived from them.
  const [expensePeriods, incomePeriods] = await Promise.all([
    getAggregatedPeriods(supabase, "expenses", user.id),
    getAggregatedPeriods(supabase, "income", user.id),
  ]);

  return {
    monthlyTrend: buildMonthlyTrend(expensePeriods, incomePeriods, now, timeZone),
    ...combinePeriodAmounts(expensePeriods, incomePeriods),
    stats: buildAnalyticsStats(expensePeriods, now, timeZone),
  };
}
