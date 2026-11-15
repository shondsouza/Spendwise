import type { User } from "@supabase/supabase-js";

/**
 * Accounts created before the welcome flow shipped were never asked for their details,
 * so they are not sent through it now.
 */
const ONBOARDING_LAUNCHED_AT = new Date("2026-11-14T00:00:00+05:30").getTime();

/**
 * True until a new account has finished the welcome steps (name, currency, payment method).
 * The account is only treated as fully created once those are saved (`onboarded: true`),
 * so the dashboard sends anyone who skipped or abandoned the steps back to them.
 */
export function needsOnboarding(user: Pick<User, "created_at" | "user_metadata">): boolean {
  if (user.user_metadata?.onboarded === true) return false;
  return new Date(user.created_at).getTime() >= ONBOARDING_LAUNCHED_AT;
}
