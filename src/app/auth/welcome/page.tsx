import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { needsOnboarding } from "@/lib/auth/onboarding";
import WelcomeForm from "./welcome-form";

export default async function WelcomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) redirect("/auth/login");
  // Only for new accounts that haven't finished setting up yet.
  if (!needsOnboarding(user)) redirect("/dashboard");

  const suggestedName = user.user_metadata?.full_name || user.user_metadata?.name || "";
  return <WelcomeForm suggestedName={suggestedName} />;
}
