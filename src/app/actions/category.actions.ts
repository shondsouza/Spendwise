"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { categorySchema } from "@/lib/validations/expense.schema";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/constants/config";
import { getCategoryRenames, type CategoryRename } from "@/lib/utils/category-aliases";
import { fetchAllPages } from "@/lib/paginate";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Point rows stored under an old category name at the new one. Stops at the
 * first failure and returns its message. Not atomic: an earlier table may
 * already be renamed when a later one fails.
 */
async function applyCategoryRenames(
  supabase: ServerClient,
  userId: string,
  renames: CategoryRename[]
): Promise<string | null> {
  for (const { table, from, to } of renames) {
    const { error } = await supabase
      .from(table)
      .update({ category: to })
      .eq("user_id", userId)
      .eq("category", from);
    if (error) return `Category saved, but updating ${table} failed: ${error.message}`;
  }
  return null;
}

function getDefaultCategory(defaultKey: string) {
  const [type, value] = defaultKey.split(":");
  const categories = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const category = categories.find((item) => item.value === value);
  return category ? { type, category } : null;
}

export async function createCategory(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return { data: null, error: "Unauthorized" };
  }

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    emoji: formData.get("emoji"),
    color: formData.get("color"),
  });

  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0].message };
  }

  const { data, error } = await supabase
    .from("categories")
    .insert({
      user_id: user.id,
      ...parsed.data,
    })
    .select("*")
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  revalidatePath("/dashboard/categories");
  revalidatePath("/dashboard");
  return { data, error: null };
}

export async function updateCategory(id: string, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return { data: null, error: "Unauthorized" };
  }

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    emoji: formData.get("emoji"),
    color: formData.get("color"),
  });

  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0].message };
  }

  const { data: existingCategory, error: existingError } = await supabase
    .from("categories")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (existingError || !existingCategory) {
    return { data: null, error: existingError?.message || "Category not found" };
  }

  const { data, error } = await supabase
    .from("categories")
    .update({
      name: parsed.data.name,
      type: parsed.data.type,
      emoji: parsed.data.emoji,
      color: parsed.data.color,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  // Budgets for custom categories are keyed by name, so they move too.
  const renameError = await applyCategoryRenames(
    supabase,
    user.id,
    getCategoryRenames([existingCategory.name], parsed.data.name, ["expenses", "income", "budgets"])
  );
  if (renameError) return { data: null, error: renameError };

  revalidatePath("/dashboard/categories");
  revalidatePath("/dashboard");
  return { data, error: null };
}

export async function deleteCategory(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return { data: null, error: "Unauthorized" };
  }

  const { error } = await supabase.from("categories").delete().eq("id", id).eq("user_id", user.id);

  if (error) {
    return { data: null, error: error.message };
  }

  revalidatePath("/dashboard/categories");
  revalidatePath("/dashboard");
  return { data: null, error: null };
}

export async function updateDefaultCategory(defaultKey: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { data: null, error: "Unauthorized" };

  const defaultCategory = getDefaultCategory(defaultKey);
  if (!defaultCategory) return { data: null, error: "Default category not found" };

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    emoji: formData.get("emoji"),
    color: formData.get("color"),
  });
  if (!parsed.success) return { data: null, error: parsed.error.errors[0].message };

  const { data: existing, error: existingError } = await supabase
    .from("categories")
    .select("name")
    .eq("user_id", user.id)
    .eq("default_key", defaultKey)
    .maybeSingle();
  if (existingError) return { data: null, error: existingError.message };

  const oldNames = [defaultCategory.category.value, defaultCategory.category.label, existing?.name].filter(
    (name): name is string => Boolean(name)
  );
  const { data, error } = await supabase
    .from("categories")
    .upsert(
      { user_id: user.id, default_key: defaultKey, is_deleted: false, ...parsed.data },
      { onConflict: "user_id,default_key" }
    )
    .select("*")
    .single();
  if (error) return { data: null, error: error.message };

  const table = defaultCategory.type === "expense" ? "expenses" : "income";
  // Budgets use the default's value as their key; only one set under an
  // earlier custom name (e.g. "Meals") needs to follow the rename.
  const renameError = await applyCategoryRenames(supabase, user.id, [
    ...getCategoryRenames(oldNames, parsed.data.name, [table]),
    ...getCategoryRenames([existing?.name], parsed.data.name, ["budgets"]),
  ]);
  if (renameError) return { data: null, error: renameError };

  revalidatePath("/dashboard/categories");
  revalidatePath("/dashboard");
  return { data, error: null };
}

export async function deleteDefaultCategory(defaultKey: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { data: null, error: "Unauthorized" };

  const defaultCategory = getDefaultCategory(defaultKey);
  if (!defaultCategory) return { data: null, error: "Default category not found" };

  const { data, error } = await supabase
    .from("categories")
    .upsert(
      {
        user_id: user.id,
        default_key: defaultKey,
        name: `Deleted ${defaultCategory.category.label}`,
        type: defaultCategory.type,
        emoji: defaultCategory.category.emoji,
        color: defaultCategory.category.color,
        is_deleted: true,
      },
      { onConflict: "user_id,default_key" }
    )
    .select("*")
    .single();
  if (error) return { data: null, error: error.message };

  revalidatePath("/dashboard/categories");
  return { data, error: null };
}

export async function getCategories() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return { data: [], error: "Unauthorized" };
  }

  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("user_id", user.id)
    .order("name");

  if (error) {
    return { data: [], error: error.message };
  }

  return { data, error: null };
}

export async function getUsedCategoryNames() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return { data: [], error: "Unauthorized" };
  }

  // Page through every row: a plain select stops at PostgREST's 1000-row
  // limit, hiding categories used only in older transactions.
  const usedIn = (table: "expenses" | "income") =>
    fetchAllPages<{ category: string }, { message: string }>((from, to) =>
      supabase.from(table).select("category").eq("user_id", user.id).order("id").range(from, to)
    );
  const [{ data: expenses, error: expensesError }, { data: income, error: incomeError }] =
    await Promise.all([usedIn("expenses"), usedIn("income")]);

  if (expensesError || incomeError) {
    return {
      data: [],
      error: expensesError?.message || incomeError?.message || "Failed to load used categories",
    };
  }

  const names = new Set([...expenses, ...income].map((row) => row.category));
  return { data: Array.from(names), error: null };
}

export async function getCategoryWithTransactions(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return { data: null, error: "Unauthorized" };
  }

  // Get category
  const { data: category, error: categoryError } = await supabase
    .from("categories")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (categoryError) {
    return { data: null, error: categoryError.message };
  }

  // Get expenses for this category
  const { data: expenses, error: expensesError } = await supabase
    .from("expenses")
    .select("*")
    .eq("user_id", user.id)
    .eq("category", category.name)
    .order("date", { ascending: false });

  if (expensesError) {
    return { data: null, error: expensesError.message };
  }

  // Get income for this category
  const { data: income, error: incomeError } = await supabase
    .from("income")
    .select("*")
    .eq("user_id", user.id)
    .eq("category", category.name)
    .order("date", { ascending: false });

  if (incomeError) {
    return { data: null, error: incomeError.message };
  }

  return {
    data: {
      category,
      expenses: expenses || [],
      income: income || [],
    },
    error: null,
  };
}
