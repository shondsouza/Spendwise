import { describe, expect, it } from "vitest";
import { fetchAllPages } from "./paginate";

/** Fake PostgREST: serves `total` rows, never more than `maxRows` per request. */
function fakeTable(total: number, maxRows = 1000) {
  const rows = Array.from({ length: total }, (_, i) => ({ id: i }));
  const calls: Array<[number, number]> = [];
  const fetchPage = async (from: number, to: number) => {
    calls.push([from, to]);
    return { data: rows.slice(from, Math.min(to + 1, from + maxRows)), error: null };
  };
  return { rows, calls, fetchPage };
}

describe("fetchAllPages (#21)", () => {
  it("#21: returns every row past the 1000-row limit", async () => {
    const table = fakeTable(2500);
    const result = await fetchAllPages(table.fetchPage);
    expect(result.error).toBeNull();
    expect(result.data).toHaveLength(2500);
    expect(result.data).toEqual(table.rows);
    expect(table.calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("#21: an exact multiple of the page size makes one extra, empty request", async () => {
    const table = fakeTable(2000);
    const result = await fetchAllPages(table.fetchPage);
    expect(result.data).toHaveLength(2000);
    expect(table.calls).toHaveLength(3);
  });

  it("#21: an empty table makes one request and returns no rows", async () => {
    const table = fakeTable(0);
    const result = await fetchAllPages(table.fetchPage);
    expect(result).toEqual({ data: [], error: null });
    expect(table.calls).toHaveLength(1);
  });

  it("#21: stops and returns the error when a page fails", async () => {
    const failure = { message: "boom" };
    let call = 0;
    const result = await fetchAllPages(async () => {
      call += 1;
      if (call === 2) return { data: null, error: failure };
      return { data: Array.from({ length: 1000 }, (_, i) => i), error: null };
    });
    expect(result.error).toBe(failure);
    expect(result.data).toEqual([]);
    expect(call).toBe(2);
  });
});
