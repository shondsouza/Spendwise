"use server";

import { revalidatePath } from "next/cache";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Every table holding a user's records, ordered so rows that point at other rows
 * (repayments, loan payments, transactions) are removed before what they reference.
 */
const USER_TABLES = [
  "given_repayments",
  "taken_repayments",
  "loan_payments",
  "expenses",
  "income",
  "budgets",
  "money_given",
  "money_taken",
  "user_loans",
  "categories",
] as const;

type ActionResult = { error: string | null };

async function deleteUserRecords(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<ActionResult> {
  for (const table of USER_TABLES) {
    const { error } = await supabase.from(table).delete().eq("user_id", userId);
    if (error) return { error: `Couldn't clear ${table.replace(/_/g, " ")}: ${error.message}` };
  }
  return { error: null };
}

export async function clearAllData(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { error: "Unauthorized" };

  const result = await deleteUserRecords(supabase, user.id);
  revalidatePath("/dashboard", "layout");
  return result;
}

/**
 * Deleting an auth user needs the service-role key, so this only works when
 * SUPABASE_SERVICE_ROLE_KEY is set on the server. The user is always taken from
 * the session cookie, never from client input.
 */
export async function deleteAccount(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { error: "Unauthorized" };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return {
      error:
        "Account deletion isn't enabled on this server yet. You can still clear all your data.",
    };
  }

  const cleared = await deleteUserRecords(supabase, user.id);
  if (cleared.error) return cleared;

  const admin = createAdminClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: error.message };

  await supabase.auth.signOut();
  return { error: null };
}
