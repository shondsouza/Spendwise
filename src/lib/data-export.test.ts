import { beforeEach, describe, expect, it, vi } from "vitest";

const MAX_ROWS = 1000;
const tables = new Map<string, Array<{ id: number }>>();
const failing = new Set<string>();

/** Minimal PostgREST stand-in: honours order/range and caps every response at MAX_ROWS. */
function query(table: string) {
  let from = 0;
  let to = Number.POSITIVE_INFINITY;
  const builder = {
    select: () => builder,
    order: () => builder,
    range: (start: number, end: number) => {
      from = start;
      to = end;
      return builder;
    },
    then<R>(resolve: (value: { data: unknown[] | null; error: { message: string } | null }) => R) {
      if (failing.has(table)) return Promise.resolve(resolve({ data: null, error: { message: `${table} failed` } }));
      const rows = (tables.get(table) ?? []).slice(from, Math.min(to + 1, from + MAX_ROWS));
      return Promise.resolve(resolve({ data: rows, error: null }));
    },
  };
  return builder;
}

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ from: (table: string) => query(table) }),
}));

const { fetchBackup, countRecords } = await import("./data-export");

function seed(table: string, count: number) {
  tables.set(
    table,
    Array.from({ length: count }, (_, i) => ({ id: i }))
  );
}

describe("fetchBackup (#21)", () => {
  beforeEach(() => {
    tables.clear();
    failing.clear();
  });

  it("#21: exports every expense past the 1000-row limit", async () => {
    seed("expenses", 2345);
    const backup = await fetchBackup();
    expect(backup.expenses).toHaveLength(2345);
    expect(new Set(backup.expenses.map((row) => row.id)).size).toBe(2345);
  });

  it("#21: includes bank statement entries (loan_statement_entries)", async () => {
    seed("loan_statement_entries", 3);
    const backup = await fetchBackup();
    expect(backup.loan_statement_entries).toHaveLength(3);
    expect(countRecords(backup)).toBe(3);
  });

  it("#21: throws when a table fails instead of exporting a partial backup", async () => {
    seed("expenses", 10);
    failing.add("income");
    await expect(fetchBackup()).rejects.toMatchObject({ message: "income failed" });
  });
});
