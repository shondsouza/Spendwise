import { describe, expect, it, vi } from "vitest";
import { monthSpending, periodTotal } from "./dashboard";

const start = "2026-03-01";
const end = "2026-03-31";

function ledger(failSecondPage = false) {
  const rows = Array.from({ length: 1050 }, (_, id) => ({
    amount: "1.01",
    date: start,
    category: "category-" + (id % 21),
  }));
  const query = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn((from: number, to: number) => {
      if (failSecondPage && from > 0) return { error: { message: "read failed" } };
      // The server returns fewer rows than requested, with every date tied.
      return {
        data: rows.slice(from, Math.min(to + 1, from + 300)),
        count: from === 0 ? rows.length : null,
        error: null,
      };
    }),
  };
  return { query, client: query as unknown as Parameters<typeof monthSpending>[0] };
}

describe("dashboard totals", () => {
  it("includes every page in the monthly, daily and category totals", async () => {
    const { client, query } = ledger();
    const month = await monthSpending(client, "user", start, end);
    expect(month.total).toBe(1060.5);
    expect(month.spentOn(start)).toBe(month.total);
    expect(month.spentOn(end)).toBe(0);
    expect(month.categoryData).toHaveLength(21);
    expect(month.categoryData.every(({ value }) => value === 50.5)).toBe(true);
    expect(query.range.mock.calls.map(([from]) => from)).toEqual([0, 300, 600, 900]);
    expect(query.order).toHaveBeenCalledWith("id");
  });

  it("orders income pages by a unique key", async () => {
    const { client, query } = ledger();
    expect(await periodTotal(client, "income", "user", start, end)).toBe(1060.5);
    expect(query.order).toHaveBeenCalledWith("id");
  });

  it("does not publish partial totals when a later page fails", async () => {
    const { client } = ledger(true);
    await expect(monthSpending(client, "user", start, end)).rejects.toThrow("read failed");
    await expect(periodTotal(client, "expenses", "user", start, end)).rejects.toThrow(
      "read failed"
    );
  });
});
