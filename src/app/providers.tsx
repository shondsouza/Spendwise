"use client";

import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import React, { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  clearStoredPreferences,
  loadPreferences,
  preferencesFromMetadata,
  updatePreferences,
} from "@/lib/preferences";
import { clearPrivateCaches } from "@/lib/pwa";
import { PWAStatus } from "@/components/shared/pwa-status";

interface ProvidersProps {
  children: React.ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  useEffect(() => {
    loadPreferences();
    const supabase = createClient();
    // Local read (no network): preferences only need the cached metadata.
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) return;
      updatePreferences(preferencesFromMetadata(session.user.user_metadata));
    });
    // Any sign-out (any tab, token expiry, account deletion) drops the
    // offline copies of the signed-in pages.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        clearStoredPreferences();
        void clearPrivateCaches();
        return;
      }
      // OTP sign-in navigates client-side (no reload), so apply the account's
      // saved preferences here; also pick up changes saved on another device.
      if ((event === "SIGNED_IN" || event === "USER_UPDATED") && session) {
        // Deferred: calling Supabase inside this callback can deadlock the auth lock.
        const metadata = session.user.user_metadata;
        setTimeout(() => updatePreferences(preferencesFromMetadata(metadata)), 0);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
      <PWAStatus />
      <Toaster
        position="top-right"
        toastOptions={{
          classNames: {
            toast: "glass-menu !rounded-[18px] !text-[var(--text-primary)]",
            description: "!text-[var(--text-secondary)]",
          },
        }}
      />
    </ThemeProvider>
  );
}
