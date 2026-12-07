import type { createClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export const PAGE_SIZE = 1000;

export interface AmountOnDate {
  amount: number;
  date: string;
}

/**
 * Every row's amount and date between `from` and `to` (both included), paged
 * so no row is lost past PostgREST's row limit. The order has a unique
 * tiebreaker (`id`): ordering by `date` alone is not stable among rows on the
 * same day, so pages could skip or repeat rows. Supabase errors are thrown.
 */
export async function fetchAmountsInRange(
  supabase: ServerClient,
  table: "expenses" | "income",
  userId: string,
  range: { from: string; to: string }
): Promise<AmountOnDate[]> {
  const rows: AmountOnDate[] = [];

  for (let start = 0; ; start += PAGE_SIZE) {
    const { data, error } = await supabase
      .from(table)
      .select("amount, date")
      .eq("user_id", userId)
      .gte("date", range.from)
      .lte("date", range.to)
      .order("date", { ascending: true })
      .order("id", { ascending: true })
      .range(start, start + PAGE_SIZE - 1);
    if (error) throw error;
    if (!data?.length) break;
    for (const row of data as Array<{ amount: number | string | null; date: string }>) {
      rows.push({ amount: Number(row.amount) || 0, date: row.date });
    }
    if (data.length < PAGE_SIZE) break;
  }

  return rows;
}
