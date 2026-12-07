import { describe, expect, it } from "vitest";
import { getLocalMonthBounds } from "@/lib/utils/local-date";
import { dailyAverage, spendingChangePercent, sumInDateRange } from "./spending-stats";

describe("spendingChangePercent", () => {
  it("#18: is the real change with its sign, not a constant", () => {
    expect(spendingChangePercent(1200, 1000)).toBeCloseTo(20);
    expect(spendingChangePercent(800, 1000)).toBeCloseTo(-20);
    expect(spendingChangePercent(500, 0)).toBeNull();
  });

  it("#26: compares this month to date with the same days of last month", () => {
    // 2 March: ₹200 spent so far. Last month: ₹100 a day for 28 days.
    const bounds = getLocalMonthBounds(new Date("2026-03-02T06:00:00Z"), "Asia/Kolkata");
    const lastMonth = Array.from({ length: 28 }, (_, i) => ({
      amount: 100,
      date: `2026-02-${String(i + 1).padStart(2, "0")}`,
    }));
    const thisMonth = [
      { amount: 100, date: "2026-03-01" },
      { amount: 100, date: "2026-03-02" },
    ];
    const current = sumInDateRange(thisMonth, bounds.monthStart, bounds.today);
    const previous = sumInDateRange(lastMonth, bounds.prevMonthStart, bounds.prevMonthToDateEnd);

    expect(previous).toBe(200);
    // Same pace as last month: no change (the old code said "93% lower").
    expect(spendingChangePercent(current, previous)).toBe(0);
  });
});

describe("dailyAverage", () => {
  it("#18: divides by the days elapsed, not the whole month", () => {
    // 3 March, ₹3,000 spent: ₹1,000/day, not ₹97/day.
    const bounds = getLocalMonthBounds(new Date("2026-03-03T06:00:00Z"), "Asia/Kolkata");
    expect(dailyAverage(3000, bounds.dayOfMonth)).toBe(1000);
  });

  it("#18: is 0 when no days have elapsed", () => {
    expect(dailyAverage(100, 0)).toBe(0);
  });
});
