/**
 * Test-only stand-in for the Supabase query builder (`from().select().eq()
 * .gte().lte().order().range()`), enough for the paged aggregation queries.
 *
 * Like Postgres, it gives no stable order among rows that tie on every
 * ORDER BY column: every other query returns tied rows in reverse. Paging
 * that orders by `date` alone therefore skips or repeats rows here, while
 * ordering by a unique column (`id`) is stable.
 */

export interface FakeRow {
  id: string;
  user_id: string;
  date: string;
  amount: number;
  category?: string | null;
}

type Filter = (row: FakeRow) => boolean;

export function createFakeSupabase(
  tables: Record<string, FakeRow[]>,
  options: { error?: { message: string } } = {}
) {
  let queryCount = 0;
  const calls: { orders: string[][] } = { orders: [] };

  function from(table: string) {
    const filters: Filter[] = [];
    const orders: Array<{ column: keyof FakeRow; ascending: boolean }> = [];
    const builder = {
      select: () => builder,
      eq: (column: keyof FakeRow, value: unknown) => {
        filters.push((row) => row[column] === value);
        return builder;
      },
      gte: (column: keyof FakeRow, value: string) => {
        filters.push((row) => String(row[column]) >= value);
        return builder;
      },
      lte: (column: keyof FakeRow, value: string) => {
        filters.push((row) => String(row[column]) <= value);
        return builder;
      },
      order: (column: keyof FakeRow, opts?: { ascending?: boolean }) => {
        orders.push({ column, ascending: opts?.ascending !== false });
        return builder;
      },
      range: async (start: number, end: number) => {
        calls.orders.push(orders.map((o) => String(o.column)));
        if (options.error) return { data: null, error: options.error };
        queryCount += 1;
        let rows = (tables[table] ?? []).filter((row) => filters.every((f) => f(row)));
        if (queryCount % 2 === 0) rows = [...rows].reverse();
        rows = [...rows].sort((a, b) => {
          for (const { column, ascending } of orders) {
            const left = String(a[column]);
            const right = String(b[column]);
            if (left !== right) return (left < right ? -1 : 1) * (ascending ? 1 : -1);
          }
          return 0;
        });
        return { data: rows.slice(start, end + 1), error: null };
      },
    };
    return builder;
  }

  return { client: { from }, calls };
}

/** `count` rows of `amount` for one user, all on the same date. */
export function sameDayRows(count: number, date: string, amount = 1, userId = "u1"): FakeRow[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `row-${String(i).padStart(5, "0")}`,
    user_id: userId,
    date,
    amount,
    category: "Food",
  }));
}
