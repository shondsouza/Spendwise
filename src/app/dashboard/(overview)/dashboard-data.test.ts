import { describe, expect, it } from "vitest";
import { createFakeSupabase, sameDayRows } from "@/components/dashboard/fake-supabase.testutil";
import { fetchAmountsInRange } from "./dashboard-data";

type Client = Parameters<typeof fetchAmountsInRange>[0];

describe("fetchAmountsInRange", () => {
  it("#32: counts every row exactly once across pages of same-day rows", async () => {
    // Distinct amounts (1..2500), so a skipped or repeated row changes the sum.
    const income = sameDayRows(2500, "2026-03-05").map((row, i) => ({ ...row, amount: i + 1 }));
    const { client, calls } = createFakeSupabase({ income });
    const rows = await fetchAmountsInRange(client as unknown as Client, "income", "u1", {
      from: "2026-03-01",
      to: "2026-03-31",
    });

    expect(rows).toHaveLength(2500);
    expect(rows.reduce((sum, row) => sum + row.amount, 0)).toBe((2500 * 2501) / 2);
    expect(calls.orders.every((columns) => columns.includes("id"))).toBe(true);
  });

  it("#32: keeps rows past the old 500-row limit of the daily chart", async () => {
    const { client } = createFakeSupabase({ expenses: sameDayRows(750, "2026-03-05", 2) });
    const rows = await fetchAmountsInRange(client as unknown as Client, "expenses", "u1", {
      from: "2026-03-01",
      to: "2026-03-31",
    });
    expect(rows.reduce((sum, row) => sum + row.amount, 0)).toBe(1500);
  });

  it("#32: throws Supabase errors instead of returning a partial total", async () => {
    const { client } = createFakeSupabase({}, { error: { message: "boom" } });
    await expect(
      fetchAmountsInRange(client as unknown as Client, "income", "u1", {
        from: "2026-03-01",
        to: "2026-03-31",
      })
    ).rejects.toMatchObject({ message: "boom" });
  });
});
