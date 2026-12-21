import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { groupMonthlyStats } from "./monthly-stats";

describe("groupMonthlyStats", () => {
  // The bug only shows west of UTC, so run as a New York user whatever the
  // machine's timezone is (Node applies a TZ change at runtime).
  const originalTz = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = "America/New_York";
  });
  afterAll(() => {
    process.env.TZ = originalTz;
  });

  it("#33: counts a transaction on the 1st in its own month for users west of UTC", () => {
    const stats = groupMonthlyStats([
      { type: "expense", amount: 100, date: "2026-03-01" },
      { type: "expense", amount: 40, date: "2026-02-28" },
      { type: "income", amount: 500, date: "2026-03-15" },
    ]);

    expect(stats).toEqual([
      { monthYear: "Mar 2026", expenses: 100, income: 500 },
      { monthYear: "Feb 2026", expenses: 40, income: 0 },
    ]);
  });

  it("#33: sorts months newest first across years", () => {
    const stats = groupMonthlyStats([
      { type: "expense", amount: 1, date: "2025-12-31" },
      { type: "expense", amount: 2, date: "2026-01-01" },
    ]);
    expect(stats.map((s) => s.monthYear)).toEqual(["Jan 2026", "Dec 2025"]);
  });
});
