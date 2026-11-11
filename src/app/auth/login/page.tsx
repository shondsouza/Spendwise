"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { toast } from "sonner";

type Pending = "password" | "guest" | null;
type FieldErrors = { email?: string; password?: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function friendlyAuthError(message: string) {
  const normalized = message.toLowerCase();
  if (normalized.includes("invalid login credentials")) {
    return "That email and password don't match. Please try again.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Please confirm your email before signing in. Check your inbox for the link.";
  }
  if (normalized.includes("rate limit") || normalized.includes("too many")) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (normalized.includes("fetch") || normalized.includes("network")) {
    return "Can't reach the server. Check your connection and try again.";
  }
  return message;
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const supabase = createClient();
  const busy = pending !== null;

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const errorDescription = params.get("error_description");
    const errorCode = params.get("error_code");

    if (errorDescription) {
      setFormError(
        errorCode === "otp_expired"
          ? "This confirmation link has expired or was already used."
          : errorDescription
      );
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {};
    if (!email.trim()) errors.email = "Enter your email address.";
    else if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Enter a valid email address.";
    if (!password) errors.password = "Enter your password.";
    else if (password.length < 6) errors.password = "Password must be at least 6 characters.";
    return errors;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const errors = validate();
    setFieldErrors(errors);
    if (errors.email) return emailRef.current?.focus();
    if (errors.password) return passwordRef.current?.focus();

    setPending("password");

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setFormError(friendlyAuthError(error.message));
        setPending(null);
        passwordRef.current?.select();
        return;
      }

      if (data.user) {
        toast.success("Welcome back!");
        // Keep the pending state while navigating so the button doesn't flash back.
        router.replace("/dashboard");
        router.refresh();
      }
    } catch {
      setFormError("Unable to sign in. Please try again.");
      setPending(null);
    }
  };

  const handleGuestLogin = async () => {
    setFormError(null);
    setFieldErrors({});
    setPending("guest");

    try {
      const { data, error } = await supabase.auth.signInAnonymously();

      if (error) {
        setFormError(friendlyAuthError(error.message));
        setPending(null);
        return;
      }

      if (data.user) {
        toast.success("Guest session started!");
        router.replace("/dashboard");
        router.refresh();
      }
    } catch {
      setFormError("Unable to start a guest session. Please try again.");
      setPending(null);
    }
  };

  const handlePasswordKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLock(event.getModifierState?.("CapsLock") ?? false);
  };

  const fieldClass = (hasError: boolean) =>
    cn(
      "h-12 rounded-xl border-transparent bg-[#f4f6fa] px-4 text-[14px] dark:bg-[rgba(120,120,128,0.14)]",
      hasError &&
        "border-[var(--apple-red)] focus:border-[var(--apple-red)] focus:ring-[rgba(255,59,48,0.15)]"
    );

  return (
    <div className="page-enter">
      <div className="text-center">
        <h1 className="text-[32px] font-bold tracking-tight text-[var(--text-primary)]">
          Welcome back!
        </h1>
        <p className="mx-auto mt-2 max-w-[280px] text-[13px] leading-relaxed text-[var(--text-secondary)]">
          To sign in to your account, enter your email address and password.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-xl border border-[rgba(255,59,48,0.25)] bg-[rgba(255,59,48,0.08)] px-3.5 py-3 text-[13px] leading-snug text-[var(--apple-red)]"
        >
          <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-3.5">
        <div>
          <Label htmlFor="email" className="sr-only">
            Email address
          </Label>
          <Input
            ref={emailRef}
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            placeholder="Your email address"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (fieldErrors.email) setFieldErrors((e) => ({ ...e, email: undefined }));
            }}
            disabled={busy}
            aria-invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            className={fieldClass(!!fieldErrors.email)}
          />
          {fieldErrors.email && (
            <p id="email-error" className="mt-1.5 pl-1 text-xs text-[var(--apple-red)]">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="password" className="sr-only">
            Password
          </Label>
          <div className="relative">
            <Input
              ref={passwordRef}
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) setFieldErrors((e) => ({ ...e, password: undefined }));
              }}
              onKeyDown={handlePasswordKey}
              onKeyUp={handlePasswordKey}
              onBlur={() => setCapsLock(false)}
              disabled={busy}
              aria-invalid={!!fieldErrors.password}
              aria-describedby={
                fieldErrors.password ? "password-error" : capsLock ? "caps-lock" : undefined
              }
              className={cn(fieldClass(!!fieldErrors.password), "pr-12")}
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((visible) => !visible)}
              disabled={busy}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.password ? (
            <p id="password-error" className="mt-1.5 pl-1 text-xs text-[var(--apple-red)]">
              {fieldErrors.password}
            </p>
          ) : (
            capsLock && (
              <p id="caps-lock" className="mt-1.5 pl-1 text-xs text-[var(--apple-orange)]">
                Caps Lock is on.
              </p>
            )
          )}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="!mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#111214] text-[14px] font-semibold text-white transition-all hover:bg-black focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(0,122,255,0.25)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-[#111214] dark:hover:bg-white/90"
        >
          {pending === "password" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </button>
      </form>

      <div className="mt-10 text-center">
        <p className="text-[13px] font-medium text-[var(--text-primary)]">New to SpendWise?</p>
        <button
          type="button"
          onClick={handleGuestLogin}
          disabled={busy}
          className="mt-1 inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-[var(--apple-blue)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending === "guest" ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              Starting guest session…
            </>
          ) : (
            <>
              Explore it as a guest
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </>
          )}
        </button>
        <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">No account needed.</p>
      </div>
    </div>
  );
}
