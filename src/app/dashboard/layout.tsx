import React from "react";
import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import DashboardShell from "./dashboard-shell";
import { needsOnboarding } from "@/lib/auth/onboarding";
import { RefreshOnLaunch } from "@/components/shared/refresh-on-launch";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default async function DashboardLayout({ children }: DashboardLayoutProps) {
  const user = await getCurrentUser();

  if (!user || user.is_anonymous || !user.email_confirmed_at) {
    // Guest (anonymous) sessions are no longer supported: end any leftover one.
    if (user?.is_anonymous) await (await createClient()).auth.signOut();
    redirect("/auth/login");
  }

  // A new account isn't finished until its name and details are saved.
  if (needsOnboarding(user)) redirect("/auth/welcome");

  const userName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split("@")[0] ||
    "User";

  return (
    <DashboardShell userName={userName}>
      {/* The installed app may open this page from its saved copy: refresh it if so. */}
      <RefreshOnLaunch renderedAt={Date.now()} />
      {children}
    </DashboardShell>
  );
}
