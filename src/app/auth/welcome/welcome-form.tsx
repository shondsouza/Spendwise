"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Banknote, Check, CreditCard, Landmark, Loader2, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { CURRENCIES, DEFAULT_PREFERENCES, updatePreferences, type CurrencyCode } from "@/lib/preferences";
import { cn } from "@/lib/utils/cn";
import { playToggleSound } from "@/lib/toggle-sound";
import { useAuthMode } from "../auth-mode";

const STEPS = ["name", "currency", "payment"] as const;
type Step = (typeof STEPS)[number];

const COPY: Record<Step, { title: string; body: string }> = {
  name: {
    title: "What should we call you?",
    body: "This is how SpendWise will greet you. You can change it anytime in Settings.",
  },
  currency: {
    title: "Pick your currency",
    body: "Every amount in the app will be shown in this currency.",
  },
  payment: {
    title: "How do you usually pay?",
    body: "We'll pick this for you when you add an expense, so logging takes one tap less.",
  },
};

const PAYMENT_METHODS = [
  { value: "Cash", icon: Banknote },
  { value: "Card", icon: CreditCard },
  { value: "UPI", icon: Smartphone },
  { value: "Bank Transfer", icon: Landmark },
] as const;

/** "Indian Rupee (₹)" → { name: "Indian Rupee", symbol: "₹" } */
function splitLabel(label: string) {
  const match = label.match(/^(.*?)\s*\((.*)\)$/);
  return match ? { name: match[1], symbol: match[2] } : { name: label, symbol: "" };
}

const primaryButton =
  "lg-btn-primary flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-medium text-white transition-all hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(0,122,255,0.3)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40";

/** A selectable liquid-glass tile; the selected one gets a blue rim and check badge. */
function GlassOption({
  selected,
  disabled,
  onSelect,
  className,
  children,
}: {
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "lg-btn-glass relative rounded-2xl text-left transition-all duration-200 hover:brightness-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] active:scale-[0.97] disabled:opacity-50",
        selected && "!border-[var(--apple-blue)] ring-[3px] ring-[rgba(0,122,255,0.18)]",
        className
      )}
    >
      {children}
      <span
        aria-hidden
        className={cn(
          "absolute right-2 top-2 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[var(--apple-blue)] text-white shadow-[0_2px_6px_rgba(0,122,255,0.4)] transition-all duration-200",
          selected ? "scale-100 opacity-100" : "scale-50 opacity-0"
        )}
      >
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
    </button>
  );
}

export default function WelcomeForm({ suggestedName }: { suggestedName: string }) {
  const { setMode } = useAuthMode();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const nameRef = useRef<HTMLInputElement>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [name, setName] = useState(suggestedName);
  const [currency, setCurrency] = useState<CurrencyCode>(DEFAULT_PREFERENCES.currency);
  const [paymentMethod, setPaymentMethod] = useState<string>(DEFAULT_PREFERENCES.paymentMethod);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;
  const trimmedName = name.trim();
  const initial = (trimmedName || "?").charAt(0).toUpperCase();

  useEffect(() => setMode("welcome"), [setMode]);

  useEffect(() => {
    if (step === "name") nameRef.current?.focus();
  }, [step]);

  const goTo = (next: number) => {
    setDirection(next > stepIndex ? 1 : -1);
    setStepIndex(next);
  };

  const finish = async () => {
    setSaving(true);
    try {
      const prefs = updatePreferences({ currency, paymentMethod });
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        data: { ...prefs, full_name: trimmedName, name: trimmedName, onboarded: true },
      });
      if (error) throw error;
      toast.success(`Account created. Welcome to SpendWise, ${trimmedName.split(/\s+/)[0]}!`);
      // Keep the saving state while navigating so the button doesn't flash back.
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save your details. Please try again.");
      setSaving(false);
    }
  };

  // Setup is required before the dashboard opens, so offer a way out of it.
  const signOut = async () => {
    setSaving(true);
    await createClient().auth.signOut();
    router.replace("/auth/login?mode=signup");
    router.refresh();
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (step === "name" && !trimmedName) {
      setNameError("Enter your name to continue.");
      nameRef.current?.focus();
      return;
    }
    if (isLast) finish();
    else goTo(stepIndex + 1);
  };

  // Variants take the direction as `custom`, so the leaving step slides the right way too.
  const slide = {
    enter: (dir: number) => (reduceMotion ? { opacity: 0 } : { opacity: 0, x: dir * 28 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => (reduceMotion ? { opacity: 0 } : { opacity: 0, x: dir * -28 }),
  };

  return (
    <div className="page-enter">
      {/* iOS-style segmented progress */}
      <div
        className="mb-8 flex items-center gap-1.5"
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={1}
        aria-valuemax={STEPS.length}
        aria-valuenow={stepIndex + 1}
        aria-valuetext={`Step ${stepIndex + 1} of ${STEPS.length}`}
      >
        {STEPS.map((key, index) => (
          <span key={key} className="h-1 flex-1 overflow-hidden rounded-full bg-[rgba(120,120,128,0.18)]">
            <span
              className={cn(
                "block h-full rounded-full bg-[var(--apple-blue)] transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] origin-left",
                index <= stepIndex ? "scale-x-100" : "scale-x-0"
              )}
            />
          </span>
        ))}
      </div>

      <form onSubmit={submit} noValidate>
        <div className="relative overflow-hidden">
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              variants={slide}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduceMotion ? 0.15 : 0.32, ease: [0.32, 0.72, 0, 1] }}
            >
              <div className="text-center">
                {step === "name" && (
                  <div
                    aria-hidden
                    className="lg-btn-glass mx-auto mb-5 flex h-[72px] w-[72px] items-center justify-center rounded-full"
                  >
                    <span
                      className={cn(
                        "text-[30px] font-semibold tracking-tight transition-colors",
                        trimmedName ? "text-[var(--apple-blue)]" : "text-[var(--text-tertiary)]"
                      )}
                    >
                      {initial}
                    </span>
                  </div>
                )}
                <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--text-tertiary)]">
                  Step {stepIndex + 1} of {STEPS.length}
                </p>
                <h1 className="mt-2 text-[30px] font-semibold leading-[1.12] tracking-[-0.025em] text-[var(--text-primary)]">
                  {COPY[step].title}
                </h1>
                <p className="mx-auto mt-3 max-w-[300px] text-[15px] leading-snug text-[var(--text-secondary)]">
                  {COPY[step].body}
                </p>
              </div>

              <div className="mt-8">
                {step === "name" && (
                  <>
                    <div className="relative">
                      <input
                        ref={nameRef}
                        id="name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        autoCapitalize="words"
                        maxLength={60}
                        placeholder=" "
                        value={name}
                        onChange={(event) => {
                          setName(event.target.value);
                          if (nameError) setNameError(null);
                        }}
                        disabled={saving}
                        aria-invalid={!!nameError}
                        aria-describedby={nameError ? "name-error" : undefined}
                        className={cn(
                          "lg-field peer h-14 w-full rounded-xl px-4 pb-1.5 pt-5 text-[16px] text-[var(--text-primary)] outline-none transition-all disabled:opacity-50",
                          nameError
                            ? "border-[var(--apple-red)] focus:ring-4 focus:ring-[rgba(255,59,48,0.15)]"
                            : "focus:border-[var(--apple-blue)] focus:ring-4 focus:ring-[rgba(0,122,255,0.15)]"
                        )}
                      />
                      <label
                        htmlFor="name"
                        className="pointer-events-none absolute left-4 top-[9px] text-[12px] text-[var(--text-secondary)] transition-all peer-placeholder-shown:top-[17px] peer-placeholder-shown:text-[16px] peer-focus:top-[9px] peer-focus:text-[12px]"
                      >
                        Your name
                      </label>
                    </div>
                    {nameError && (
                      <p id="name-error" className="mt-2 px-1 text-[13px] text-[var(--apple-red)]">
                        {nameError}
                      </p>
                    )}
                  </>
                )}

                {step === "currency" && (
                  <div
                    role="radiogroup"
                    aria-label="Currency"
                    className="-mx-1 grid max-h-[300px] grid-cols-2 gap-2 overflow-y-auto px-1 py-1"
                  >
                    {CURRENCIES.map((item) => {
                      const { name: currencyName, symbol } = splitLabel(item.label);
                      return (
                        <GlassOption
                          key={item.code}
                          selected={currency === item.code}
                          disabled={saving}
                          onSelect={() => setCurrency(item.code)}
                          className="flex items-center gap-3 px-3 py-2.5"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[rgba(0,122,255,0.1)] text-[14px] font-semibold text-[var(--apple-blue)]">
                            {symbol.length <= 2 ? symbol : item.code.charAt(0)}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[14px] font-semibold text-[var(--text-primary)]">
                              {item.code}
                            </span>
                            <span className="block truncate text-[11px] text-[var(--text-secondary)]">
                              {currencyName}
                            </span>
                          </span>
                        </GlassOption>
                      );
                    })}
                  </div>
                )}

                {step === "payment" && (
                  <div role="radiogroup" aria-label="Usual payment method" className="grid grid-cols-2 gap-2.5">
                    {PAYMENT_METHODS.map(({ value, icon: Icon }) => {
                      const selected = paymentMethod === value;
                      return (
                        <GlassOption
                          key={value}
                          selected={selected}
                          disabled={saving}
                          onSelect={() => setPaymentMethod(value)}
                          className="flex flex-col items-start gap-3 px-4 py-4"
                        >
                          <span
                            className={cn(
                              "flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
                              selected
                                ? "bg-[var(--apple-blue)] text-white shadow-[0_4px_12px_rgba(0,122,255,0.35)]"
                                : "bg-[rgba(120,120,128,0.12)] text-[var(--text-secondary)]"
                            )}
                          >
                            <Icon className="h-5 w-5" aria-hidden />
                          </span>
                          <span className="text-[14px] font-semibold text-[var(--text-primary)]">{value}</span>
                        </GlassOption>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <button type="submit" disabled={saving} className={cn(primaryButton, "mt-8")}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Creating your account…
            </>
          ) : isLast ? (
            "Create account"
          ) : (
            "Continue"
          )}
        </button>

        <div className="mt-6 flex h-5 justify-center">
          {stepIndex === 0 && (
            <button
              type="button"
              onClick={signOut}
              disabled={saving}
              className="rounded-md text-[14px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] disabled:opacity-40"
            >
              Use a different email
            </button>
          )}
          {stepIndex > 0 && (
            <button
              type="button"
              onClick={() => {
                playToggleSound(false);
                goTo(stepIndex - 1);
              }}
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-md text-[14px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              Back
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
