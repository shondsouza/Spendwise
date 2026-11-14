import type { User } from "@supabase/supabase-js";

/**
 * True only right after an account is created: the first sign-in happens within
 * moments of creation. Later sign-ins (or existing accounts) are never asked again.
 */
export function isJustCreated(user: Pick<User, "created_at" | "last_sign_in_at" | "user_metadata">): boolean {
  if (user.user_metadata?.onboarded === true) return false;
  const created = new Date(user.created_at).getTime();
  const lastSignIn = new Date(user.last_sign_in_at ?? user.created_at).getTime();
  return Math.abs(lastSignIn - created) < 2 * 60 * 1000;
}
