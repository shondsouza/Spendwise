import { revalidatePath } from "next/cache";
import { getActionContext } from "@/lib/supabase/server";
import { getPageRange, isIsoDate, sumAllPages } from "@/lib/utils/ledger";
import { expenseSchema, incomeSchema } from "@/lib/validations/expense.schema";

export interface LedgerFilters {
  startDate?: string;
  endDate?: string;
  category?: string;
  minAmount?: number;
  maxAmount?: number;
}
export interface ExpenseFilters extends LedgerFilters {
  paymentMethod?: string;
}

// Capture only table configuration. Resolve authentication inside every call.
export function createLedger(table: "expenses" | "income") {
  const schema = table === "expenses" ? expenseSchema : incomeSchema;
  const columns =
    table === "expenses"
      ? "id, user_id, title, amount, category, date, notes, payment_method, created_at"
      : "id, user_id, title, amount, category, date, notes, source, created_at";
  function refresh() {
    revalidatePath("/dashboard/" + table);
    if (table === "expenses") revalidatePath("/dashboard/budgets");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/analytics");
  }
  async function save(formData: FormData, target: "new" | { id: string }) {
    const { supabase, user } = await getActionContext();
    if (!user) {
      return { data: null, error: "Unauthorized" };
    }

    if (target !== "new" && !target.id) return { data: null, error: "Missing record ID" };
    const parsed = schema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { data: null, error: parsed.error.errors[0].message };

    const rows = supabase.from(table);
    const mutation =
      target === "new"
        ? rows.insert({ ...parsed.data, user_id: user.id })
        : rows.update(parsed.data).eq("id", target.id).eq("user_id", user.id);
    const { data, error } = await mutation.select(columns).single();

    if (error) {
      return { data: null, error: error.message };
    }

    refresh();
    return { data, error: null };
  }

  async function remove(id: string) {
    const { supabase, user } = await getActionContext();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const { error } = await supabase.from(table).delete().eq("id", id).eq("user_id", user.id);

    if (error) {
      return { success: false, error: error.message };
    }

    refresh();
    return { success: true, error: null };
  }

  async function list(limit = 20, offset = 0, filters?: ExpenseFilters) {
    const { supabase, user } = await getActionContext();
    if (!user) {
      return { data: null, error: "Unauthorized", count: 0 };
    }

    const { from, to } = getPageRange(offset, limit);

    let query = supabase
      .from(table)
      .select(columns, {
        count: "exact",
      })
      .eq("user_id", user.id);

    if (filters?.startDate) {
      query = query.gte("date", filters.startDate);
    }
    if (filters?.endDate) {
      query = query.lte("date", filters.endDate);
    }
    if (filters?.category) {
      query = query.eq("category", filters.category);
    }
    if (table === "expenses" && filters?.paymentMethod) {
      query = query.eq("payment_method", filters.paymentMethod);
    }
    if (filters?.minAmount !== undefined) {
      query = query.gte("amount", filters.minAmount);
    }
    if (filters?.maxAmount !== undefined) {
      query = query.lte("amount", filters.maxAmount);
    }

    // Tie-break on created_at and id so offset pages never repeat or skip rows with the same date.
    const { data, error, count } = await query
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);

    if (error) {
      return { data: null, error: error.message, count: 0 };
    }

    return { data, error: null, count: count || 0 };
  }

  async function summary(startDate: string, endDate: string) {
    const { supabase, user } = await getActionContext();
    if (!user) {
      return { data: null, error: "Unauthorized" };
    }

    if (!isIsoDate(startDate) || !isIsoDate(endDate) || startDate > endDate) {
      return { data: null, error: "Invalid date range" };
    }

    const result = await sumAllPages(async (from, to) =>
      supabase
        .from(table)
        .select("amount", { count: from === 0 ? "exact" : undefined })
        .eq("user_id", user.id)
        .gte("date", startDate)
        .lte("date", endDate)
        .order("id")
        .range(from, to)
    );

    if (result.error) {
      return { data: null, error: result.error };
    }

    return { data: { total: result.total, count: result.count }, error: null };
  }

  return { save, remove, list, summary };
}
