"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export type AuthMode = "signin" | "signup" | "welcome";

const AuthModeContext = createContext<{ mode: AuthMode; setMode: (mode: AuthMode) => void } | null>(
  null
);

export function AuthModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<AuthMode>("signin");

  // The landing page links to /auth/login?mode=signup for its "Get started" buttons.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") === "signup") setMode("signup");
  }, []);
  const value = useMemo(() => ({ mode, setMode }), [mode]);
  return <AuthModeContext.Provider value={value}>{children}</AuthModeContext.Provider>;
}

export function useAuthMode() {
  const context = useContext(AuthModeContext);
  if (!context) throw new Error("useAuthMode must be used inside AuthModeProvider");
  return context;
}
