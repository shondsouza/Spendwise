"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getPageRange, isIsoDate, sumAllPages } from "@/lib/utils/ledger";
import { expenseSchema } from "@/lib/validations/expense.schema";

export async function addExpense(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return { data: null, error: "Unauthorized" };
  }

  const parsed = expenseSchema.safeParse({
    title: formData.get("title"),
    amount: formData.get("amount"),
    category: formData.get("category"),
    date: formData.get("date"),
    payment_method: formData.get("payment_method"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0].message };
  }

  const { data, error } = await supabase
    .from("expenses")
    .insert({ ...parsed.data, user_id: user.id })
    .select("id, user_id, title, amount, category, date, notes, payment_method, created_at")
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  revalidatePath("/dashboard/expenses");
  revalidatePath("/dashboard/budgets");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/analytics");
  return { data, error: null };
}

export async function updateExpense(id: string, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return { data: null, error: "Unauthorized" };
  }

  const parsed = expenseSchema.safeParse({
    title: formData.get("title"),
    amount: formData.get("amount"),
    category: formData.get("category"),
    date: formData.get("date"),
    payment_method: formData.get("payment_method"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0].message };
  }

  const { data, error } = await supabase
    .from("expenses")
    .update(parsed.data)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, user_id, title, amount, category, date, notes, payment_method, created_at")
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  revalidatePath("/dashboard/expenses");
  revalidatePath("/dashboard/budgets");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/analytics");
  return { data, error: null };
}

export async function deleteExpense(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return { success: false, error: "Unauthorized" };
  }

  const { error } = await supabase.from("expenses").delete().eq("id", id).eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/expenses");
  revalidatePath("/dashboard/budgets");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/analytics");
  return { success: true, error: null };
}

export async function getExpenses(
  limit = 20,
  offset = 0,
  filters?: {
    startDate?: string;
    endDate?: string;
    category?: string;
    paymentMethod?: string;
    minAmount?: number;
    maxAmount?: number;
  }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return { data: null, error: "Unauthorized", count: 0 };
  }

  const { from, to } = getPageRange(offset, limit);

  let query = supabase
    .from("expenses")
    .select("id, user_id, title, amount, category, date, notes, payment_method, created_at", {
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
  if (filters?.paymentMethod) {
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

/** Total and number of expenses rows dated startDate..endDate (inclusive), across every row, not one page. */
export async function getExpensePeriodSummary(startDate: string, endDate: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return { data: null, error: "Unauthorized" };
  }

  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    return { data: null, error: "Invalid date range" };
  }

  const result = await sumAllPages(async (from, to) =>
    supabase
      .from("expenses")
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
