import React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardShell from "./dashboard-shell";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default async function DashboardLayout({ children }: DashboardLayoutProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous || !user.email_confirmed_at) {
    // Guest (anonymous) sessions are no longer supported: end any leftover one.
    if (user?.is_anonymous) await supabase.auth.signOut();
    redirect("/auth/login");
  }

  const userName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split("@")[0] ||
    "User";

  return (
    <DashboardShell userName={userName}>
      {children}
    </DashboardShell>
  );
}
