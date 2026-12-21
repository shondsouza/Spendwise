import { describe, expect, it } from "vitest";
import {
  createFakeSupabase,
  sameDayRows,
  type FakeRow,
} from "@/components/dashboard/fake-supabase.testutil";
import { buildAnalyticsStats, getAggregatedPeriods, loadAnalytics } from "./analytics-data";

type Client = Parameters<typeof loadAnalytics>[0];

function fakeClient(tables: Record<string, FakeRow[]>, signedIn = true) {
  const { client, calls } = createFakeSupabase(tables);
  const session = signedIn ? { user: { id: "u1" } } : null;
  const withAuth = { ...client, auth: { getSession: async () => ({ data: { session } }) } };
  return { client: withAuth as unknown as Client, calls };
}

const row = (date: string, amount: number, id = `${date}-${amount}`): FakeRow => ({
  id,
  user_id: "u1",
  date,
  amount,
  category: "Food",
});

// 3 March 2026, midday in India.
const NOW = new Date("2026-03-03T06:30:00Z");
const TZ = "Asia/Kolkata";

describe("buildAnalyticsStats", () => {
  it("#18: works out the real month-over-month change, not a hardcoded +5.2%", async () => {
    const { client } = fakeClient({
      expenses: [
        // Last month: ₹1,000 by 3 Feb, then more later in the month.
        row("2026-02-01", 400),
        row("2026-02-03", 600),
        row("2026-02-20", 5000),
        // This month to date: ₹1,500.
        row("2026-03-01", 1000),
        row("2026-03-03", 500),
      ],
    });
    const periods = await getAggregatedPeriods(client, "expenses", "u1");
    const stats = buildAnalyticsStats(periods, NOW, TZ);

    expect(stats.monthOverMonthChange).toBeCloseTo(50);
  });

  it("#18: shows a decrease as a negative change", async () => {
    const { client } = fakeClient({
      expenses: [row("2026-02-02", 1000), row("2026-03-02", 250)],
    });
    const stats = buildAnalyticsStats(await getAggregatedPeriods(client, "expenses", "u1"), NOW, TZ);
    expect(stats.monthOverMonthChange).toBeCloseTo(-75);
  });

  it("#18: has no month-over-month change without last month's data", async () => {
    const { client } = fakeClient({ expenses: [row("2026-03-02", 250)] });
    const stats = buildAnalyticsStats(await getAggregatedPeriods(client, "expenses", "u1"), NOW, TZ);
    expect(stats.monthOverMonthChange).toBeNull();
  });

  it("#18: averages over the days elapsed (₹3,000 on 3 March is ₹1,000/day)", async () => {
    const { client } = fakeClient({
      expenses: [row("2026-03-01", 1000), row("2026-03-02", 1000), row("2026-03-03", 1000)],
    });
    const stats = buildAnalyticsStats(await getAggregatedPeriods(client, "expenses", "u1"), NOW, TZ);
    expect(stats.dailyAverage).toBe(1000);
  });

  it("#17: uses the month in the given timezone on the 1st just after midnight", async () => {
    const { client } = fakeClient({ expenses: [row("2026-03-01", 300), row("2026-02-28", 900)] });
    const periods = await getAggregatedPeriods(client, "expenses", "u1");
    // 1 March 00:30 IST is still 28 February in UTC.
    const stats = buildAnalyticsStats(periods, new Date("2026-02-28T19:00:00Z"), TZ);
    expect(stats.biggestExpense).toBe(300);
    expect(stats.dailyAverage).toBe(300);
  });
});

describe("getAggregatedPeriods", () => {
  it("#32: counts every row exactly once across pages of same-day rows", async () => {
    const expenses = sameDayRows(2500, "2026-03-02").map((r, i) => ({ ...r, amount: i + 1 }));
    const { client, calls } = fakeClient({ expenses });
    const periods = await getAggregatedPeriods(client, "expenses", "u1");

    expect(periods.total).toBe((2500 * 2501) / 2);
    expect(calls.orders.every((columns) => columns.includes("id"))).toBe(true);
  });
});

describe("loadAnalytics", () => {
  it("#35: resolves to null without a session so the page can stop loading", async () => {
    const { client } = fakeClient({}, false);
    await expect(loadAnalytics(client, NOW, TZ)).resolves.toBeNull();
  });

  it("#35: loads the data with a session", async () => {
    const { client } = fakeClient({ expenses: [row("2026-03-02", 100)], income: [] });
    const data = await loadAnalytics(client, NOW, TZ);
    expect(data?.allTime.expenses).toBe(100);
    expect(data?.monthlyTrend.at(-1)).toMatchObject({ month: "Mar", expenses: 100 });
  });
});
