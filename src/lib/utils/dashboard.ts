import type { createClient } from "@/lib/supabase/server";
import { sumAllPages } from "./ledger";

type Client = Awaited<ReturnType<typeof createClient>>;

export async function periodTotal(
  client: Client,
  table: "expenses" | "income",
  userId: string,
  start: string,
  end: string
) {
  const result = await sumAllPages(async (from, to) =>
    client
      .from(table)
      .select("amount", { count: from === 0 ? "exact" : undefined })
      .eq("user_id", userId)
      .gte("date", start)
      .lte("date", end)
      .order("id")
      .range(from, to)
  );
  if (result.error) throw new Error(result.error);
  return result.total;
}

export async function monthSpending(client: Client, userId: string, start: string, end: string) {
  const days = new Map<string, number>();
  const categories = new Map<string, number>();
  // Build both charts from the same rows as the total, keeping only the grouped cents.
  const result = await sumAllPages(async (from, to) => {
    const page = await client
      .from("expenses")
      .select("amount, date, category", { count: from === 0 ? "exact" : undefined })
      .eq("user_id", userId)
      .gte("date", start)
      .lte("date", end)
      .order("id")
      .range(from, to);
    for (const row of page.data ?? []) {
      const cents = Math.round((Number(row.amount) || 0) * 100);
      const category = row.category?.trim() || "Uncategorized";
      days.set(row.date, (days.get(row.date) ?? 0) + cents);
      categories.set(category, (categories.get(category) ?? 0) + cents);
    }
    return page;
  });
  if (result.error) throw new Error(result.error);
  return {
    total: result.total,
    spentOn: (date: string) => (days.get(date) ?? 0) / 100,
    categoryData: Array.from(categories, ([name, cents]) => ({ name, value: cents / 100 })),
  };
}
