import { afterEach, describe, expect, it } from "vitest";
import {
  getLedgerPeriod,
  getPageRange,
  isIsoDate,
  localDateString,
  sumAllPages,
  sumAmounts,
  type AmountPage,
} from "./ledger";

type Row = { amount: number | string | null };

/** Fake paged source that behaves like PostgREST, including a server-side max-rows cap. */
function fakeSource(rows: Row[], maxRows = 1000) {
  const calls: Array<[number, number]> = [];
  const fetchPage = async (from: number, to: number): Promise<AmountPage> => {
    calls.push([from, to]);
    const end = Math.min(to + 1, from + maxRows);
    return { data: rows.slice(from, end), error: null, count: rows.length };
  };
  return { fetchPage, calls };
}

describe("getPageRange", () => {
  it("#8: lets a page hold more than 20 rows", () => {
    expect(getPageRange(0, 50)).toEqual({ from: 0, to: 49 });
  });

  it("#8: offsets the range for later pages", () => {
    expect(getPageRange(50, 50)).toEqual({ from: 50, to: 99 });
  });

  it("#8: clamps silly limits and offsets", () => {
    expect(getPageRange(-5, 0)).toEqual({ from: 0, to: 0 });
    expect(getPageRange(0, 10_000)).toEqual({ from: 0, to: 99 });
  });
});

describe("sumAmounts", () => {
  it("#8: sums numeric and string amounts without float drift", () => {
    expect(sumAmounts([{ amount: 0.1 }, { amount: "0.2" }, { amount: null }])).toBe(0.3);
  });
});

describe("sumAllPages", () => {
  it("#8: totals every row in the period, not just the first page", async () => {
    const rows = Array.from({ length: 25 }, () => ({ amount: 10 }));
    const { fetchPage } = fakeSource(rows);
    await expect(sumAllPages(fetchPage)).resolves.toEqual({ total: 250, count: 25, error: null });
  });

  it("#8: keeps paging when the server caps rows below the batch size", async () => {
    const rows = Array.from({ length: 2_500 }, () => ({ amount: 1.5 }));
    const { fetchPage, calls } = fakeSource(rows, 1000);
    await expect(sumAllPages(fetchPage, 1000)).resolves.toEqual({ total: 3750, count: 2500, error: null });
    expect(calls.length).toBe(3);

    const capped = fakeSource(rows, 500);
    await expect(sumAllPages(capped.fetchPage, 1000)).resolves.toEqual({
      total: 3750,
      count: 2500,
      error: null,
    });
  });

  it("#8: surfaces Supabase errors instead of returning a partial total", async () => {
    const result = await sumAllPages(async () => ({
      data: null,
      error: { message: "boom" },
      count: null,
    }));
    expect(result).toEqual({ total: 0, count: 0, error: "boom" });
  });
});

describe("getLedgerPeriod", () => {
  const now = new Date(2026, 2, 18, 15, 0, 0); // 18 Mar 2026, local time

  it("#8: Week covers the last 7 days up to today", () => {
    expect(getLedgerPeriod("Week", now)).toEqual({ startDate: "2026-03-12", endDate: "2026-03-18" });
  });

  it("#8: Month starts on the 1st", () => {
    expect(getLedgerPeriod("Month", now)).toEqual({ startDate: "2026-03-01", endDate: "2026-03-18" });
  });

  it("#8: Year starts on 1 January", () => {
    expect(getLedgerPeriod("Year", now)).toEqual({ startDate: "2026-01-01", endDate: "2026-03-18" });
  });
});

describe("isIsoDate", () => {
  it("#8: accepts yyyy-MM-dd and rejects anything else", () => {
    expect(isIsoDate("2026-03-01")).toBe(true);
    expect(isIsoDate("2026-3-1")).toBe(false);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-03-01'); drop table x;--")).toBe(false);
  });
});

describe("localDateString", () => {
  const originalTz = process.env.TZ;
  afterEach(() => {
    process.env.TZ = originalTz;
  });

  it("#17: uses the local calendar day, not the UTC day", () => {
    process.env.TZ = "Asia/Kolkata";
    // 00:30 on 1 March in India is still 28 February in UTC.
    const justAfterMidnightIst = new Date("2026-02-28T19:00:00Z");
    expect(localDateString(justAfterMidnightIst)).toBe("2026-03-01");
  });
});
