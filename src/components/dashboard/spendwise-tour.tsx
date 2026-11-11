"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CircleDollarSign,
  ListChecks,
  Sparkles,
  WalletCards,
  X,
} from "lucide-react";

const unsplash = (id: string) =>
  `https://images.unsplash.com/${id}?w=900&h=520&q=75&auto=format&fit=crop`;

const steps = [
  {
    icon: CircleDollarSign,
    eyebrow: "Spend",
    title: "Track expenses",
    text: "Use the Add button to record what you spend, with a category, date, and payment method.",
    image: unsplash("photo-1556742049-0cfed4f6a45d"),
    accent: "#ff9500",
  },
  {
    icon: WalletCards,
    eyebrow: "Earn",
    title: "Record income",
    text: "Add salary, freelance payments, or any other income to keep your balance accurate.",
    image: unsplash("photo-1579621970795-87facc2f976d"),
    accent: "#34c759",
  },
  {
    icon: ListChecks,
    eyebrow: "Plan",
    title: "Plan your money",
    text: "Create categories and set budgets to organize your spending and stay on track.",
    image: unsplash("photo-1554224155-8d04cb21cd6c"),
    accent: "#af52de",
  },
  {
    icon: BarChart3,
    eyebrow: "Learn",
    title: "Understand your finances",
    text: "Review the dashboard and Analytics to see patterns and make better decisions.",
    image: unsplash("photo-1460925895917-afdab827c52f"),
    accent: "#007aff",
  },
];

export function SpendwiseTour({ onClose }: { onClose: () => void }) {
  const [[step, direction], setState] = useState<[number, number]>([0, 0]);
  const reduceMotion = useReducedMotion();
  const primaryRef = useRef<HTMLButtonElement>(null);
  const current = steps[step];
  const Icon = current.icon;
  const isFirstStep = step === 0;
  const isLastStep = step === steps.length - 1;

  const goTo = useCallback((next: number) => {
    setState(([prev]) => {
      const clamped = Math.max(0, Math.min(steps.length - 1, next));
      return [clamped, clamped > prev ? 1 : -1];
    });
  }, []);

  // Keyboard navigation, focus, and scroll lock
  useEffect(() => {
    primaryRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowRight") goTo(step + 1);
      else if (event.key === "ArrowLeft") goTo(step - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, goTo, onClose]);

  const slide = reduceMotion ? 0 : 24;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="spendwise-tour-title"
        aria-describedby="spendwise-tour-text"
        initial={{ opacity: 0, y: reduceMotion ? 0 : 40, scale: reduceMotion ? 1 : 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", damping: 28, stiffness: 320 }}
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-[440px] overflow-hidden rounded-t-[28px] border border-[var(--separator)] bg-[var(--bg-secondary)] shadow-[0_24px_80px_rgba(0,0,0,0.35)] sm:rounded-[28px]"
      >
        {/* Hero image — all images are rendered so switching steps never flashes */}
        <div className="relative h-48 overflow-hidden bg-[rgba(120,120,128,0.12)] sm:h-56">
          {steps.map((item, index) => (
            <Image
              key={item.image}
              src={item.image}
              alt=""
              fill
              priority={index === 0}
              sizes="(max-width: 640px) 100vw, 440px"
              className={`object-cover transition-all duration-500 ease-out ${
                index === step ? "scale-100 opacity-100" : "scale-105 opacity-0"
              }`}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-black/30" />

          <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.6px] text-white backdrop-blur-md">
              <Sparkles className="h-3 w-3" aria-hidden />
              SpendWise tour
            </span>
            <button
              type="button"
              aria-label="Close SpendWise tour"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-md transition-colors hover:bg-black/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <span className="absolute bottom-4 right-4 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[#1d1d1f] backdrop-blur">
            {step + 1} / {steps.length}
          </span>
        </div>

        {/* Icon badge overlapping the image */}
        <div className="relative px-6 sm:px-8">
          <motion.div
            key={`icon-${step}`}
            initial={{ scale: reduceMotion ? 1 : 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", damping: 16, stiffness: 300 }}
            className="-mt-7 flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg ring-4 ring-[var(--bg-secondary)]"
            style={{ backgroundColor: current.accent }}
          >
            <Icon className="h-7 w-7" aria-hidden />
          </motion.div>
        </div>

        <div className="px-6 pb-6 pt-4 sm:px-8 sm:pb-8">
          <div className="relative min-h-[118px]">
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.div
                key={step}
                custom={direction}
                initial={{ opacity: 0, x: direction * slide }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -slide }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                aria-live="polite"
              >
                <p
                  className="text-[11px] font-bold uppercase tracking-[0.8px]"
                  style={{ color: current.accent }}
                >
                  Step {step + 1} · {current.eyebrow}
                </p>
                <h2
                  id="spendwise-tour-title"
                  className="mt-1.5 text-[22px] font-bold tracking-tight text-[var(--text-primary)]"
                >
                  {current.title}
                </h2>
                <p
                  id="spendwise-tour-text"
                  className="mt-2 text-[14px] leading-6 text-[var(--text-secondary)]"
                >
                  {current.text}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Progress dots */}
          <div className="mt-5 flex items-center gap-1.5" role="tablist" aria-label="Tour steps">
            {steps.map((item, index) => (
              <button
                key={item.title}
                type="button"
                role="tab"
                aria-selected={index === step}
                aria-label={`Go to step ${index + 1}: ${item.title}`}
                onClick={() => goTo(index)}
                className="group flex h-4 items-center focus-visible:outline-none"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-300 group-focus-visible:ring-2 group-focus-visible:ring-[var(--apple-blue)] group-focus-visible:ring-offset-2 ${
                    index === step
                      ? "w-6"
                      : "w-1.5 bg-[rgba(120,120,128,0.28)] group-hover:bg-[rgba(120,120,128,0.45)]"
                  }`}
                  style={index === step ? { backgroundColor: current.accent } : undefined}
                />
              </button>
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            {isFirstStep ? (
              <button
                type="button"
                onClick={onClose}
                className="rounded-full px-3 py-2.5 text-[13px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[rgba(120,120,128,0.1)] hover:text-[var(--text-primary)]"
              >
                Skip tour
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goTo(step - 1)}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-2.5 text-[13px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[rgba(120,120,128,0.1)] hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden />
                Back
              </button>
            )}
            <button
              ref={primaryRef}
              type="button"
              onClick={() => (isLastStep ? onClose() : goTo(step + 1))}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--apple-blue)] px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_6px_20px_rgba(0,122,255,0.35)] transition-all hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(0,122,255,0.3)] active:scale-[0.97]"
            >
              {isLastStep ? "Get started" : "Next"}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      </motion.section>
    </motion.div>
  );
}
