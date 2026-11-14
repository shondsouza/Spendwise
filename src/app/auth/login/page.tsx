"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, Loader2, MailCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { toast } from "sonner";

type Pending = "send" | "verify" | "resend" | "google" | "guest" | null;
type ProviderState = "checking" | "enabled" | "disabled" | "unknown";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Must match Supabase → Authentication → Sign In / Providers → Email → "Email OTP length". */
const CODE_LENGTH = 8;
const RESEND_SECONDS = 60;

function friendlyAuthError(message: string) {
  const normalized = message.toLowerCase();
  if (/token has expired|invalid.*(token|otp)|otp.*(expired|invalid)/.test(normalized)) {
    return "That code is wrong or has expired. Check the latest email or send a new code.";
  }
  if (normalized.includes("signups not allowed")) {
    return "There's no account for that email yet.";
  }
  if (normalized === "auth_callback_failed") {
    return "Sign-in didn't complete. Please try again.";
  }
  if (normalized.includes("access_denied") || normalized.includes("cancel")) {
    return "Sign-in was cancelled.";
  }
  if (normalized.includes("provider is not enabled")) {
    return "Google sign-in isn't available right now. Please use your email instead.";
  }
  if (normalized.includes("rate limit") || normalized.includes("too many") || normalized.includes("security purposes")) {
    return "Too many emails sent. Please wait a minute and try again.";
  }
  if (normalized.includes("fetch") || normalized.includes("network")) {
    return "Can't reach the server. Check your connection and try again.";
  }
  return message;
}

/**
 * Asks Supabase whether Google sign-in is switched on, so the button only shows when it
 * works (a disabled provider otherwise redirects to a raw JSON error page).
 */
async function getGoogleProviderState(): Promise<ProviderState> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return "unknown";
  try {
    const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
    if (!response.ok) return "unknown";
    const settings = await response.json();
    return settings?.external?.google === true ? "enabled" : "disabled";
  } catch {
    return "unknown";
  }
}

function GoogleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}

const primaryButton =
  "flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#111214] text-[14px] font-semibold text-white transition-all hover:bg-black focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(0,122,255,0.25)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-[#111214] dark:hover:bg-white/90";

const fieldClass = (hasError: boolean) =>
  cn(
    "h-12 rounded-xl border-transparent bg-[#f4f6fa] px-4 text-[14px] dark:bg-[rgba(120,120,128,0.14)]",
    hasError &&
      "border-[var(--apple-red)] focus:border-[var(--apple-red)] focus:ring-[rgba(255,59,48,0.15)]"
  );

export default function LoginPage() {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [googleState, setGoogleState] = useState<ProviderState>("checking");
  // Forms stay disabled until React is running, so an early tap can't submit natively.
  const [hydrated, setHydrated] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const supabase = createClient();
  const busy = pending !== null || !hydrated;
  const showGoogle = googleState === "enabled" || googleState === "unknown";

  useEffect(() => setHydrated(true), []);

  // Surface errors returned by Supabase (hash) or by /auth/callback (query string)
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const errorCode = hash.get("error_code");
    const message =
      hash.get("error_description") ||
      query.get("error_description") ||
      query.get("error") ||
      hash.get("error");

    if (message) {
      setFormError(
        errorCode === "otp_expired"
          ? "That sign-in link has expired or was already used. Send yourself a new code."
          : friendlyAuthError(message)
      );
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    getGoogleProviderState().then(setGoogleState);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (step === "code") codeRef.current?.focus();
    else emailRef.current?.focus();
  }, [step]);

  const sendCode = async (kind: "send" | "resend") => {
    setFormError(null);
    const trimmed = email.trim();
    const invalid = !trimmed
      ? "Enter your email address."
      : !EMAIL_PATTERN.test(trimmed)
        ? "Enter a valid email address."
        : null;
    if (invalid) {
      setEmailError(invalid);
      emailRef.current?.focus();
      return;
    }
    setEmailError(null);
    setPending(kind);

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: trimmed,
        options: {
          shouldCreateUser: true,
          // Used if the email template also includes a sign-in link.
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setFormError(friendlyAuthError(error.message));
        return;
      }
      setEmail(trimmed);
      setCode("");
      setStep("code");
      setCooldown(RESEND_SECONDS);
      if (kind === "resend") toast.success("New code sent");
    } catch {
      setFormError("Unable to send a code. Please try again.");
    } finally {
      setPending(null);
    }
  };

  const submitCode = async (token: string) => {
    if (token.length !== CODE_LENGTH) {
      setFormError(`Enter the ${CODE_LENGTH}-digit code from the email.`);
      codeRef.current?.focus();
      return;
    }
    setFormError(null);
    setPending("verify");

    try {
      const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
      if (error) {
        setFormError(friendlyAuthError(error.message));
        setPending(null);
        codeRef.current?.select();
        return;
      }
      if (data.session) {
        toast.success("Welcome to SpendWise!");
        // Keep the pending state while navigating so the button doesn't flash back.
        router.replace("/dashboard");
        router.refresh();
      }
    } catch {
      setFormError("Unable to verify the code. Please try again.");
      setPending(null);
    }
  };

  const verifyCode = (event: React.FormEvent) => {
    event.preventDefault();
    submitCode(code);
  };

  const handleGoogleLogin = async () => {
    setFormError(null);
    setPending("google");
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) {
        setFormError(friendlyAuthError(error.message));
        setPending(null);
      }
      // On success the browser is redirected to Google — keep the loading state.
    } catch {
      setFormError("Unable to start Google sign-in. Please try again.");
      setPending(null);
    }
  };

  const handleGuestLogin = async () => {
    setFormError(null);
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

  return (
    <div className="page-enter">
      {step === "email" ? (
        <div className="text-center">
          <h1 className="text-[32px] font-bold tracking-tight text-[var(--text-primary)]">Welcome!</h1>
          <p className="mx-auto mt-2 max-w-[290px] text-[13px] leading-relaxed text-[var(--text-secondary)]">
            Enter your email and we&apos;ll send you a sign-in code. No password needed.
          </p>
        </div>
      ) : (
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[rgba(0,122,255,0.1)] text-[var(--apple-blue)]">
            <MailCheck className="h-6 w-6" aria-hidden />
          </span>
          <h1 className="mt-4 text-[28px] font-bold tracking-tight text-[var(--text-primary)]">Check your email</h1>
          <p className="mx-auto mt-2 max-w-[300px] text-[13px] leading-relaxed text-[var(--text-secondary)]">
            We sent a sign-in email to{" "}
            <span className="font-semibold text-[var(--text-primary)]">{email}</span>. Enter the code from it, or
            open the link in the email on this device.
          </p>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-xl border border-[rgba(255,59,48,0.25)] bg-[rgba(255,59,48,0.08)] px-3.5 py-3 text-[13px] leading-snug text-[var(--apple-red)]"
        >
          <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden />
          <span>{formError}</span>
        </div>
      )}

      {step === "email" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            sendCode("send");
          }}
          noValidate
          className="mt-8 space-y-3.5"
        >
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
              placeholder="Your email address"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailError) setEmailError(null);
              }}
              disabled={busy}
              aria-invalid={!!emailError}
              aria-describedby={emailError ? "email-error" : undefined}
              className={fieldClass(!!emailError)}
            />
            {emailError && (
              <p id="email-error" className="mt-1.5 pl-1 text-xs text-[var(--apple-red)]">
                {emailError}
              </p>
            )}
          </div>

          <button type="submit" disabled={busy} className={cn(primaryButton, "!mt-5")}>
            {pending === "send" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Sending code…
              </>
            ) : (
              "Email me a code"
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} noValidate className="mt-8 space-y-3.5">
          <div>
            <Label htmlFor="code" className="sr-only">
              Sign-in code
            </Label>
            <Input
              ref={codeRef}
              id="code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={CODE_LENGTH}
              placeholder={"•".repeat(CODE_LENGTH)}
              value={code}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
                setCode(digits);
                if (formError) setFormError(null);
                // Pasting or autofilling the full code signs in straight away.
                if (digits.length === CODE_LENGTH && !busy) submitCode(digits);
              }}
              disabled={busy}
              className={cn(fieldClass(false), "h-14 text-center font-mono text-[24px] font-semibold tracking-[0.35em]")}
            />
          </div>

          <button type="submit" disabled={busy || code.length !== CODE_LENGTH} className={cn(primaryButton, "!mt-5")}>
            {pending === "verify" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Verifying…
              </>
            ) : (
              "Verify and sign in"
            )}
          </button>

          <div className="flex items-center justify-between pt-1 text-[13px]">
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setCode("");
                setFormError(null);
              }}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-md font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] disabled:opacity-60"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              Different email
            </button>
            <button
              type="button"
              onClick={() => sendCode("resend")}
              disabled={busy || cooldown > 0}
              className="rounded-md font-medium text-[var(--apple-blue)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] disabled:cursor-not-allowed disabled:text-[var(--text-tertiary)] disabled:no-underline"
            >
              {pending === "resend" ? "Sending…" : cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
            </button>
          </div>
        </form>
      )}

      {step === "email" && showGoogle && (
        <>
          <div className="my-6 flex items-center gap-3" aria-hidden>
            <div className="h-px flex-1 bg-[var(--separator)]" />
            <span className="text-[11px] uppercase tracking-wide text-[var(--text-tertiary)]">or</span>
            <div className="h-px flex-1 bg-[var(--separator)]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={busy}
            className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-secondary)] text-[14px] font-semibold text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-all hover:bg-[#f7f8fa] hover:shadow-[0_4px_14px_rgba(0,0,0,0.08)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(0,122,255,0.25)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-[rgba(255,255,255,0.06)]"
          >
            {pending === "google" ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                Redirecting to Google…
              </>
            ) : (
              <>
                <GoogleLogo className="h-5 w-5" />
                Continue with Google
              </>
            )}
          </button>
        </>
      )}

      {step === "email" && (
        <div className="mt-10 text-center">
          <p className="text-[13px] font-medium text-[var(--text-primary)]">Just looking around?</p>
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
      )}
    </div>
  );
}
