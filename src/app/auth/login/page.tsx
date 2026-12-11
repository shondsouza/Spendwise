"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { toast } from "sonner";
import { ALLOWED_PROVIDERS_LABEL, isAllowedSignupEmail } from "@/lib/auth/allowed-email-domains";
import { useAuthMode } from "../auth-mode";
import { needsOnboarding } from "@/lib/auth/onboarding";
import { playToggleSound } from "@/lib/toggle-sound";


type Pending = "send" | "verify" | "resend" | "google" | null;
type ProviderState = "checking" | "enabled" | "disabled" | "unknown";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Must match Supabase → Authentication → Sign In / Providers → Email → "Email OTP length". */
const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

function friendlyAuthError(message: string) {
  const normalized = message.toLowerCase();
  if (/token has expired|invalid.*(token|otp)|otp.*(expired|invalid)/.test(normalized)) {
    return "That code didn't work. It may have expired, so check your newest email or request a new code.";
  }
  if (normalized.includes("signups not allowed")) {
    return "We couldn't find an account with that email. Create one below to get started.";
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
    return "You've requested a few codes in a row. Please wait a minute, then try again.";
  }
  if (normalized.includes("fetch") || normalized.includes("network")) {
    return "We can't reach SpendWise right now. Check your connection and try again.";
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
  "lg-btn-primary flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-medium text-white transition-all hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(0,122,255,0.3)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40";

const secondaryButton =
  "lg-btn-glass flex h-12 w-full items-center justify-center gap-2.5 rounded-full text-[15px] font-medium text-[var(--text-primary)] transition-all hover:brightness-[1.03] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(0,122,255,0.25)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50";

const textLink =
  "rounded-md text-[var(--apple-blue)] transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] disabled:cursor-not-allowed disabled:opacity-40";

function CodeInput({
  inputRef,
  value,
  onChange,
  disabled,
  invalid,
}: {
  inputRef: React.RefObject<HTMLInputElement>;
  value: string;
  onChange: (digits: string) => void;
  disabled: boolean;
  invalid: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const activeIndex = Math.min(value.length, CODE_LENGTH - 1);

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id="code"
        name="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={CODE_LENGTH}
        aria-label={`${CODE_LENGTH}-digit verification code`}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        disabled={disabled}
        className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
      />
      <div className="grid grid-cols-6 gap-1.5" aria-hidden>
        {Array.from({ length: CODE_LENGTH }, (_, index) => (
          <div
            key={index}
            className={cn(
              "lg-field flex h-14 min-w-0 items-center justify-center rounded-xl text-[22px] font-medium tabular-nums text-[var(--text-primary)] transition-all",
              focused && index === activeIndex && "border-[var(--apple-blue)] ring-4 ring-[rgba(0,122,255,0.15)]",
              invalid && "border-[var(--apple-red)]",
              disabled && "opacity-50"
            )}
          >
            {value[index] ?? ""}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LoginPage() {
  const { mode, setMode } = useAuthMode();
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
          ? "That sign-in link has expired or was already used. Request a new code to continue."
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
      ? "Enter your email to continue."
      : !EMAIL_PATTERN.test(trimmed)
        ? "Enter a valid email address."
        : mode === "signup" && !isAllowedSignupEmail(trimmed)
          ? `Sign-up is limited to ${ALLOWED_PROVIDERS_LABEL} addresses.`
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
          // Sign-in never creates accounts; only "Create account" does.
          shouldCreateUser: mode === "signup",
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
      if (kind === "resend") toast.success("New code sent. Check your inbox.");
    } catch {
      setFormError("We couldn't send your code. Please try again.");
    } finally {
      setPending(null);
    }
  };

  const submitCode = async (token: string) => {
    if (token.length !== CODE_LENGTH) {
      setFormError(`Enter all ${CODE_LENGTH} digits of the code we emailed you.`);
      codeRef.current?.focus();
      return;
    }
    setFormError(null);
    setPending("verify");

    try {
      const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
      if (error) {
        setFormError(friendlyAuthError(error.message));
        setCode("");
        setPending(null);
        codeRef.current?.focus();
        return;
      }
      if (data.session) {
        // A new account is asked for its name and a few details before it's finished;
        // the "Account created" message comes at the end of those steps.
        const setup = data.user ? needsOnboarding(data.user) : false;
        toast.success(setup ? "Email verified. Just a few details to finish." : "Welcome back!");
        // Keep the pending state while navigating so the button doesn't flash back.
        router.replace(setup ? "/auth/welcome" : "/dashboard");
        router.refresh();
      }
    } catch {
      setFormError("We couldn't verify that code. Please try again.");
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
      setFormError("We couldn't start Google sign-in. Please try again.");
      setPending(null);
    }
  };

  const isSignup = mode === "signup";

  return (
    <div className="page-enter">
      {step === "email" ? (
        <div className="text-center">
          <h1 className="text-[34px] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--text-primary)]">
            {isSignup ? "Create your account" : "Sign in"}
          </h1>
          <p className="mx-auto mt-3 max-w-[290px] text-[15px] leading-snug text-[var(--text-secondary)]">
            {isSignup
              ? "Join SpendWise with your email. We'll send a quick code to confirm it's you."
              : "Welcome back. Use your email and we'll send a one-time code to sign you in."}
          </p>
        </div>
      ) : (
        <div className="text-center">
          <h1 className="text-[34px] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--text-primary)]">
            Check your email
          </h1>
          <p className="mx-auto mt-3 max-w-[320px] text-[15px] leading-snug text-[var(--text-secondary)]">
            Enter the {CODE_LENGTH}-digit code we sent to
            {/* Own line so the address stays in one piece; only breaks if it truly cannot fit. */}
            <span className="mt-1 block font-medium text-[var(--text-primary)] [overflow-wrap:anywhere]">
              {email}
            </span>
          </p>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="mt-8 flex items-start gap-2.5 rounded-xl border border-[rgba(255,59,48,0.2)] bg-[rgba(255,59,48,0.08)] px-4 py-3 text-[13px] leading-snug text-[var(--apple-red)]"
        >
          <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden />
          <span>{formError}</span>
        </div>
      )}

      {step === "email" ? (
        <>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              sendCode("send");
            }}
            noValidate
            className="mt-10"
          >
            <div className="relative">
              <input
                ref={emailRef}
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder=" "
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (emailError) setEmailError(null);
                }}
                disabled={busy}
                aria-invalid={!!emailError}
                aria-describedby={emailError ? "email-error" : undefined}
                className={cn(
                  "lg-field peer h-14 w-full rounded-xl px-4 pb-1.5 pt-5 text-[16px] text-[var(--text-primary)] outline-none transition-all disabled:opacity-50",
                  emailError
                    ? "border-[var(--apple-red)] focus:ring-4 focus:ring-[rgba(255,59,48,0.15)]"
                    : "focus:border-[var(--apple-blue)] focus:ring-4 focus:ring-[rgba(0,122,255,0.15)]"
                )}
              />
              <label
                htmlFor="email"
                className="pointer-events-none absolute left-4 top-[9px] text-[12px] text-[var(--text-secondary)] transition-all peer-placeholder-shown:top-[17px] peer-placeholder-shown:text-[16px] peer-focus:top-[9px] peer-focus:text-[12px]"
              >
                Email
              </label>
            </div>
            {emailError && (
              <p id="email-error" className="mt-2 px-1 text-[13px] text-[var(--apple-red)]">
                {emailError}
              </p>
            )}

            <button type="submit" disabled={busy} className={cn(primaryButton, "mt-6")}>
              {pending === "send" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Sending…
                </>
              ) : (
                "Continue"
              )}
            </button>
          </form>

          {showGoogle && (
            <>
              <div className="my-6 flex items-center gap-4" aria-hidden>
                <div className="h-px flex-1 bg-[var(--separator)]" />
                <span className="text-[12px] text-[var(--text-tertiary)]">or</span>
                <div className="h-px flex-1 bg-[var(--separator)]" />
              </div>

              <button type="button" onClick={handleGoogleLogin} disabled={busy} className={secondaryButton}>
                {pending === "google" ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                    Opening Google…
                  </>
                ) : (
                  <>
                    <GoogleLogo className="h-[18px] w-[18px]" />
                    Continue with Google
                  </>
                )}
              </button>
            </>
          )}

          <p className="mt-10 text-center text-[14px] text-[var(--text-secondary)]">
            {isSignup ? "Already have an account?" : "Don't have an account?"}{" "}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                playToggleSound(!isSignup);
                setMode(isSignup ? "signin" : "signup");
                setEmailError(null);
                setFormError(null);
              }}
              className={textLink}
            >
              {isSignup ? "Sign in" : "Create one"}
            </button>
          </p>
        </>
      ) : (
        <form onSubmit={verifyCode} noValidate className="mt-10">
          <CodeInput
            inputRef={codeRef}
            value={code}
            onChange={(digits) => {
              setCode(digits);
              if (formError) setFormError(null);
              // Pasting or autofilling the full code submits it straight away.
              if (digits.length === CODE_LENGTH && !busy) submitCode(digits);
            }}
            disabled={busy}
            invalid={!!formError}
          />

          <button
            type="submit"
            disabled={busy || code.length !== CODE_LENGTH}
            className={cn(primaryButton, "mt-6")}
          >
            {pending === "verify" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Verifying…
              </>
            ) : isSignup ? (
              "Create account"
            ) : (
              "Sign in"
            )}
          </button>

          <div className="mt-8 flex flex-col items-center gap-3 text-[14px]">
            <button
              type="button"
              onClick={() => sendCode("resend")}
              disabled={busy || cooldown > 0}
              className={textLink}
            >
              {pending === "resend" ? "Sending…" : cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setCode("");
                setFormError(null);
              }}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-md text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              Use a different email
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
