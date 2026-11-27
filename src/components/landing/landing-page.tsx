"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { BrandLogo } from "@/components/shared/brand-logo";
import Link from "next/link";
import { Outfit } from "next/font/google";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Check,
  Download,
  HandCoins,
  Landmark,
  Lock,
  Menu,
  Minus,
  PiggyBank,
  Plus,
  Smartphone,
  Wallet,
  X,
} from "lucide-react";

const outfit = Outfit({ subsets: ["latin"], display: "swap" });

const LOGIN_HREF = "/auth/login";
const SIGNUP_HREF = "/auth/login?mode=signup";

const unsplash = (id: string, w = 1600) =>
  `https://images.unsplash.com/${id}?w=${w}&q=80&auto=format&fit=crop`;

const IMAGES = {
  hero: unsplash("photo-1501630834273-4b5604d2ee31", 2400),
  closing: unsplash("photo-1513002749550-c59d786b8e6c", 2400),
  phone: unsplash("photo-1601972599720-36938d4ecd31", 900),
  counter: unsplash("photo-1556740758-90de374c12ad", 900),
  sprout: unsplash("photo-1579621970588-a35d0e7ab9b6", 900),
  coins: unsplash("photo-1604594849809-dfedbc827105", 900),
};

const NAV_LINKS = [
  { href: "#why", label: "Why" },
  { href: "#how", label: "How" },
  { href: "#features", label: "Features" },
  { href: "#faq", label: "FAQ" },
];

/* ------------------------------------------------------------------ */
/* Motion helper                                                       */
/* ------------------------------------------------------------------ */

function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <BrandLogo size={28} priority />
      <span className="text-[15px] font-semibold tracking-tight text-zinc-900">
        Spend<span className="text-[#007aff]">Wise</span>
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Navbar                                                              */
/* ------------------------------------------------------------------ */

function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-4 pt-[max(1.25rem,env(safe-area-inset-top))] md:pt-6">
      <nav
        className={`pointer-events-auto relative flex h-12 w-full max-w-3xl items-center justify-between gap-3 rounded-full border px-2 pl-3 backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] md:pl-4 ${
          scrolled || open
            ? "border-[#007aff]/20 bg-white/85 shadow-[0_8px_40px_rgba(0,82,204,0.12)]"
            : "border-white/60 bg-white/55 shadow-[0_4px_24px_rgba(0,40,120,0.06)]"
        }`}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(ellipse_at_20%_50%,rgba(0,122,255,0.08),transparent_55%)]"
        />
        <Link href="/" className="relative flex items-center" aria-label="SpendWise home">
          <Logo />
        </Link>

        <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-full px-3 py-1.5 text-[13px] font-medium text-zinc-500 transition-colors duration-300 hover:bg-[#007aff]/[0.08] hover:text-[#007aff]"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="relative flex items-center gap-1.5">
          <Link
            href={LOGIN_HREF}
            className="inline-flex h-9 items-center rounded-full px-3.5 text-[13px] font-semibold text-zinc-800 transition-colors duration-300 hover:bg-zinc-950/[0.05]"
          >
            Log in
          </Link>
          <Link
            href={SIGNUP_HREF}
            className="hidden h-9 items-center rounded-full bg-[#007aff] px-4 text-[13px] font-semibold text-white transition-[background-color,transform] duration-300 hover:bg-[#0062cc] active:scale-[0.98] sm:inline-flex"
          >
            Get started
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex size-9 items-center justify-center rounded-full text-zinc-900 hover:bg-zinc-950/[0.05] md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="size-[18px]" /> : <Menu className="size-[18px]" />}
          </button>
        </div>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-x-0 top-[calc(100%+8px)] rounded-[1.5rem] border border-[#007aff]/15 bg-white/95 p-2 shadow-[0_16px_48px_rgba(0,40,120,0.14)] backdrop-blur-xl md:hidden"
            >
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-2xl px-4 py-3 text-[15px] font-medium text-zinc-700 hover:bg-[#007aff]/[0.06] hover:text-[#007aff]"
                >
                  {link.label}
                </a>
              ))}
              <Link
                href={SIGNUP_HREF}
                className="mt-1 flex h-11 items-center justify-center rounded-full bg-[#007aff] text-[15px] font-semibold text-white"
              >
                Get started free
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

function Hero() {
  const reduce = useReducedMotion();
  const item = (i: number) => ({
    initial: reduce ? false : { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, delay: 0.1 + i * 0.1, ease: [0.22, 1, 0.36, 1] as const },
  });

  return (
    <section className="relative isolate min-h-[100dvh] overflow-hidden">
      <Image
        src={IMAGES.hero}
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-10 object-cover object-[center_55%]"
      />
      <div className="absolute inset-0 -z-10 bg-white/35" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-white via-white/80 to-transparent" />

      <div className="mx-auto flex min-h-[100dvh] max-w-3xl flex-col items-center justify-center px-5 pb-24 pt-28 text-center">
        <motion.span
          {...item(0)}
          className="inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/60 px-3.5 py-1.5 text-[12px] font-medium text-zinc-700 backdrop-blur-md"
        >
          <span className="size-1.5 rounded-full bg-[#34c759]" />
          Free daily expense tracker · Works on any phone
        </motion.span>
        <motion.h1
          {...item(1)}
          className="mt-6 text-balance text-[40px] font-semibold leading-[1.05] tracking-tight !text-zinc-950 md:text-[64px]"
        >
          Know where every rupee goes
        </motion.h1>
        <motion.p
          {...item(2)}
          className="mt-5 max-w-lg !text-base leading-[1.75] text-zinc-700 md:!text-lg"
        >
          Log a spend in two taps, set budgets that keep you honest, and watch your savings grow.
          Calm money tracking for people with busy days.
        </motion.p>
        <motion.div {...item(3)} className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={SIGNUP_HREF}
            className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#007aff] px-6 text-base font-semibold text-white shadow-[0_10px_30px_rgba(0,122,255,0.3)] transition-colors hover:bg-[#0062cc]"
          >
            Start tracking free
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <a
            href="#how"
            className="inline-flex h-12 items-center justify-center rounded-full border border-zinc-950/10 bg-white/70 px-6 text-base font-semibold text-zinc-800 backdrop-blur-md transition-opacity hover:opacity-80"
          >
            See how it works
          </a>
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Problem                                                             */
/* ------------------------------------------------------------------ */

const PROBLEMS = [
  {
    title: "Small spends vanish",
    body: "₹20 chai, ₹99 delivery fee, ₹149 subscription. None feel like much, until they add up to rent.",
  },
  {
    title: "Month-end surprises",
    body: "Salary lands, then disappears. By the 25th you're guessing what happened instead of knowing.",
  },
  {
    title: "Spreadsheets quit on you",
    body: "Every budget sheet starts strong and dies in week two. Tracking has to be faster than forgetting.",
  },
];

function Problem() {
  return (
    <section id="why" className="scroll-mt-24 bg-white px-4 py-24 md:py-32">
      <div className="mx-auto max-w-5xl">
        <Reveal className="mx-auto max-w-4xl text-center">
          <h2 className="text-pretty text-[30px] font-semibold leading-tight tracking-tight !text-zinc-950 md:text-5xl md:leading-[1.1]">
            You&apos;re not bad with money.
            <br />
            You just can&apos;t see it.
          </h2>
          <p className="mx-auto mt-4 max-w-2xl !text-base leading-[1.7] text-zinc-600">
            Banking apps show balances, not habits. SpendWise turns every small payment into a clear
            picture of where your money actually goes.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-px overflow-hidden rounded-[1.75rem] bg-zinc-200/70 md:grid-cols-3">
          {PROBLEMS.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.08} className="h-full">
              <article className="flex h-full flex-col bg-[#f7f8fb] px-6 py-7 md:px-7 md:py-8">
                <p className="font-mono !text-xs tracking-wide text-[#007aff]">0{i + 1}</p>
                <h3 className="mt-4 !text-xl font-semibold tracking-tight !text-zinc-950">
                  {p.title}
                </h3>
                <p className="mt-2 !text-base leading-[1.6] text-zinc-600">{p.body}</p>
              </article>
            </Reveal>
          ))}
        </div>

        <Reveal>
          <div className="mt-14 rounded-[1.75rem] bg-[#eef5ff] px-6 py-10 md:px-12 md:py-12">
            <p className="!text-xl font-medium leading-[1.4] tracking-tight text-zinc-950 md:!text-2xl md:leading-[1.35]">
              SpendWise started as a simple question: where did this month&apos;s money go? Not a
              bank, not a finance course, just a quick place to write it down and actually look
              back.
            </p>
            <p className="mt-5 max-w-2xl !text-base leading-[1.7] text-zinc-600">
              A few weeks of logging changes things. You notice the late-night orders, the forgotten
              subscriptions, the EMI that eats a third of your salary. Then you start choosing, not
              guessing.
            </p>
            <p className="mt-6 !text-base font-semibold text-[#007aff]">
              The idea behind SpendWise
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Everyday gallery                                                    */
/* ------------------------------------------------------------------ */

// `focus` is the CSS object-position that keeps each photo's subject in the tall card crop.
const MOMENTS = [
  {
    image: IMAGES.counter,
    alt: "Customer paying at a café counter",
    focus: "65% center",
    label: "At the counter",
    body: "UPI, card or cash: log it before you walk out.",
  },
  {
    image: IMAGES.phone,
    alt: "Hand holding a smartphone",
    focus: "center 40%",
    label: "On the go",
    body: "Installs like an app on your home screen.",
  },
  {
    image: IMAGES.coins,
    alt: "Figurine reading on top of a stack of coins",
    focus: "center",
    label: "Saving up",
    body: "Budgets that warn you before you overshoot.",
  },
  {
    image: IMAGES.sprout,
    alt: "Plant sprouting from a jar of coins",
    focus: "center 45%",
    label: "Growing",
    body: "Watch small, steady habits compound.",
  },
];

function Moments() {
  return (
    <section className="bg-white px-4 pb-24 md:pb-32">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <h2 className="text-center text-[30px] font-semibold tracking-tight !text-zinc-950 md:text-5xl">
            Built for everyday money
          </h2>
        </Reveal>
        <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {MOMENTS.map((m, i) => (
            <Reveal key={m.label} delay={i * 0.08}>
              <figure className="group relative aspect-[3/4] overflow-hidden rounded-[1.5rem] bg-zinc-100">
                <Image
                  src={m.image}
                  alt={m.alt}
                  fill
                  sizes="(min-width: 1152px) 280px, (min-width: 768px) 25vw, 50vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                  style={{ objectPosition: m.focus }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-transparent" />
                <figcaption className="absolute inset-x-3 bottom-3 rounded-2xl border border-white/30 bg-white/15 p-3 text-white backdrop-blur-xl md:inset-x-4 md:bottom-4 md:p-4">
                  <p className="!text-[14px] font-semibold !text-white">{m.label}</p>
                  <p className="mt-0.5 hidden !text-[12.5px] leading-snug !text-white/85 sm:block">
                    {m.body}
                  </p>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* How it works                                                        */
/* ------------------------------------------------------------------ */

function PanelFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(ellipse_at_top,#e8f1ff,transparent_70%)] p-5 md:p-10">
      <div className="w-full max-w-sm rounded-[1.5rem] border border-zinc-200/80 bg-white p-5 shadow-[0_24px_60px_rgba(15,23,42,0.10)]">
        {children}
      </div>
    </div>
  );
}

function LogPanel() {
  return (
    <PanelFrame>
      <p className="!text-xs font-medium uppercase tracking-wider text-zinc-400">New expense</p>
      <p className="mt-2 text-4xl font-semibold tracking-tight text-zinc-950">₹180</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {["🍔 Food", "🚗 Transport", "🛍️ Shopping"].map((c, i) => (
          <span
            key={c}
            className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${
              i === 0 ? "bg-[#007aff] text-white" : "bg-zinc-100 text-zinc-600"
            }`}
          >
            {c}
          </span>
        ))}
      </div>
      <div className="mt-4 space-y-2 text-[13px]">
        <div className="flex justify-between rounded-xl bg-zinc-50 px-3 py-2.5">
          <span className="text-zinc-500">Paid via</span>
          <span className="font-medium text-zinc-900">UPI</span>
        </div>
        <div className="flex justify-between rounded-xl bg-zinc-50 px-3 py-2.5">
          <span className="text-zinc-500">Note</span>
          <span className="font-medium text-zinc-900">Chai + samosa with team</span>
        </div>
      </div>
      <div className="mt-4 flex h-11 items-center justify-center rounded-full bg-zinc-950 text-[14px] font-semibold text-white">
        Save expense
      </div>
    </PanelFrame>
  );
}

function BudgetPanel() {
  const rows = [
    { label: "Food", used: 72, color: "bg-[#007aff]" },
    { label: "Transport", used: 41, color: "bg-[#34c759]" },
    { label: "Shopping", used: 94, color: "bg-[#ff9500]" },
  ];
  return (
    <PanelFrame>
      <p className="!text-xs font-medium uppercase tracking-wider text-zinc-400">
        November budgets
      </p>
      <div className="mt-4 space-y-4">
        {rows.map((r) => (
          <div key={r.label}>
            <div className="flex justify-between text-[13px]">
              <span className="font-medium text-zinc-900">{r.label}</span>
              <span className={r.used > 90 ? "font-semibold text-[#ff9500]" : "text-zinc-500"}>
                {r.used}%
              </span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-zinc-100">
              <div className={`h-full rounded-full ${r.color}`} style={{ width: `${r.used}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 rounded-xl bg-[#fff6e8] px-3 py-2.5 text-[13px] text-[#9a5b00]">
        Heads up: Shopping is almost at its limit.
      </div>
    </PanelFrame>
  );
}

function InsightPanel() {
  const bars = [38, 62, 45, 80, 52, 96, 30];
  return (
    <PanelFrame>
      <div className="flex items-baseline justify-between">
        <p className="!text-xs font-medium uppercase tracking-wider text-zinc-400">This week</p>
        <span className="text-[12px] font-medium text-[#34c759]">−12% vs last</span>
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950">₹3,460</p>
      <div className="mt-5 flex h-28 items-end gap-2">
        {bars.map((h, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
            <div
              className={`w-full rounded-md ${i === 5 ? "bg-[#007aff]" : "bg-[#007aff]/20"}`}
              style={{ height: `${h}%` }}
            />
            <span className="text-[10px] text-zinc-400">{"MTWTFSS"[i]}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[12px]">
        {[
          ["Food", "42%"],
          ["Travel", "23%"],
          ["Bills", "18%"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-zinc-50 py-2">
            <p className="font-semibold text-zinc-900">{v}</p>
            <p className="text-zinc-500">{k}</p>
          </div>
        ))}
      </div>
    </PanelFrame>
  );
}

function AskPanel() {
  return (
    <PanelFrame>
      <p className="!text-xs font-medium uppercase tracking-wider text-zinc-400">
        SpendWise assistant
      </p>
      <div className="mt-4 space-y-3 text-[13.5px] leading-relaxed">
        <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[#007aff] px-3.5 py-2.5 text-white">
          How much did I spend on food this month?
        </div>
        <div className="w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-zinc-100 px-3.5 py-2.5 text-zinc-800">
          <strong className="font-semibold text-zinc-950">₹4,320</strong> across 23 entries.
          That&apos;s 18% less than October, nice work. Weekend orders are your biggest chunk.
        </div>
        <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[#007aff] px-3.5 py-2.5 text-white">
          When will my bike loan be done?
        </div>
        <div className="flex w-fit gap-1 rounded-2xl rounded-bl-md bg-zinc-100 px-4 py-3.5">
          {[0, 1, 2].map((d) => (
            <span
              key={d}
              className="size-1.5 animate-bounce rounded-full bg-zinc-400"
              style={{ animationDelay: `${d * 0.15}s` }}
            />
          ))}
        </div>
      </div>
    </PanelFrame>
  );
}

const STEPS = [
  {
    key: "log",
    label: "Log",
    title: "Log it in two taps",
    body: "Amount, category, done. Notes and payment method if you want them.",
    Panel: LogPanel,
  },
  {
    key: "budget",
    label: "Budget",
    title: "Set limits that nudge",
    body: "Monthly budgets per category, with a heads-up before you overshoot.",
    Panel: BudgetPanel,
  },
  {
    key: "see",
    label: "See",
    title: "Spot the pattern",
    body: "Daily, weekly and monthly charts show exactly where money leaks.",
    Panel: InsightPanel,
  },
  {
    key: "ask",
    label: "Ask",
    title: "Just ask",
    body: "Chat with the assistant about your own spending, loans and budgets.",
    Panel: AskPanel,
  },
];

function HowItWorks() {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  const ActivePanel = STEPS[active].Panel;

  return (
    <section id="how" className="scroll-mt-24 bg-[#f7f8fb] px-4 py-24 md:py-32">
      <div className="mx-auto max-w-6xl">
        <Reveal className="mx-auto max-w-3xl text-center">
          <h2 className="text-[30px] font-semibold tracking-tight !text-zinc-950 md:text-5xl">
            One minute a day in SpendWise
          </h2>
          <p className="mx-auto mt-4 max-w-xl !text-base leading-[1.7] text-zinc-600">
            Four small habits. That&apos;s the whole system.
          </p>
        </Reveal>

        <Reveal className="mt-12 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="grid gap-2" role="tablist" aria-label="How SpendWise works">
            {STEPS.map((s, i) => {
              const on = i === active;
              return (
                <button
                  key={s.key}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setActive(i)}
                  className={`rounded-[1.25rem] border px-5 py-4 text-left transition-all duration-300 md:px-6 md:py-5 ${
                    on
                      ? "border-[#007aff]/25 bg-white shadow-[0_12px_32px_rgba(0,60,160,0.08)]"
                      : "border-transparent hover:bg-white/60"
                  }`}
                >
                  <div className="flex items-baseline gap-3">
                    <span
                      className={`font-mono text-xs ${on ? "text-[#007aff]" : "text-zinc-400"}`}
                    >
                      0{i + 1}
                    </span>
                    <span
                      className={`text-lg font-semibold tracking-tight ${on ? "text-zinc-950" : "text-zinc-500"}`}
                    >
                      {s.label} · <span className="font-medium">{s.title}</span>
                    </span>
                  </div>
                  <div
                    className={`grid transition-[grid-template-rows] duration-300 ${on ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                  >
                    <p className="overflow-hidden pl-7 !text-[15px] leading-relaxed text-zinc-600">
                      <span className="block pt-2">{s.body}</span>
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="relative min-h-[420px] overflow-hidden rounded-[1.75rem] border border-zinc-200/70 bg-white md:min-h-[480px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={STEPS[active].key}
                initial={reduce ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.3 }}
                className="absolute inset-0"
              >
                <ActivePanel />
              </motion.div>
            </AnimatePresence>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Features                                                            */
/* ------------------------------------------------------------------ */

const FEATURES = [
  {
    icon: Wallet,
    title: "Expenses & income",
    body: "Every rupee in and out, with categories, notes and payment methods.",
  },
  {
    icon: PiggyBank,
    title: "Budgets",
    body: "Monthly limits per category with live progress and gentle warnings.",
  },
  {
    icon: BarChart3,
    title: "Analytics",
    body: "Trends, category splits and period totals that make habits obvious.",
  },
  {
    icon: Landmark,
    title: "Loans & EMIs",
    body: "Amortization, health score, payoff simulator, even education-loan moratoriums.",
  },
  {
    icon: HandCoins,
    title: "Lent & borrowed",
    body: "Track money you gave or took from friends, with partial repayments.",
  },
  {
    icon: Bot,
    title: "AI assistant",
    body: "Ask questions about your own data in plain language.",
  },
  {
    icon: Smartphone,
    title: "Installable app",
    body: "Add to home screen on Android or iPhone. Light and dark mode.",
  },
  {
    icon: Download,
    title: "Your data, exportable",
    body: "Back up everything to a file whenever you like.",
  },
  {
    icon: Lock,
    title: "Private by default",
    body: "Passwordless sign-in. Your records are only visible to you.",
  },
];

function Features() {
  return (
    <section id="features" className="scroll-mt-24 bg-white px-4 py-24 md:py-32">
      <div className="mx-auto max-w-6xl">
        <Reveal className="mx-auto max-w-3xl text-center">
          <h2 className="text-[30px] font-semibold tracking-tight !text-zinc-950 md:text-5xl">
            Everything your money touches
          </h2>
          <p className="mx-auto mt-4 max-w-xl !text-base leading-[1.7] text-zinc-600">
            From a ₹10 auto fare to a ten-year home loan, in one calm place.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-px overflow-hidden rounded-[1.75rem] bg-zinc-200/70 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }, i) => (
            <Reveal key={title} delay={(i % 3) * 0.06} className="h-full">
              <article className="flex h-full flex-col bg-[#f7f8fb] px-6 py-7 transition-colors duration-300 hover:bg-white md:px-7 md:py-8">
                <span className="flex size-10 items-center justify-center rounded-xl bg-[#007aff]/10 text-[#007aff]">
                  <Icon className="size-5" strokeWidth={1.9} />
                </span>
                <h3 className="mt-5 !text-lg font-semibold tracking-tight !text-zinc-950">
                  {title}
                </h3>
                <p className="mt-1.5 !text-[15px] leading-[1.6] text-zinc-600">{body}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Comparison                                                          */
/* ------------------------------------------------------------------ */

const COMPARE: { label: string; values: [boolean, boolean, boolean] }[] = [
  { label: "Log a spend in seconds", values: [true, false, true] },
  { label: "Category budgets with alerts", values: [true, false, false] },
  { label: "Charts without formulas", values: [true, false, false] },
  { label: "Loans, EMIs & money lent", values: [true, true, false] },
  { label: "Ask questions in plain language", values: [true, false, false] },
  { label: "Free to use", values: [true, true, true] },
];

function Compare() {
  const cols = ["SpendWise", "Sheets", "Notes"];
  return (
    <section className="bg-[#f7f8fb] px-4 py-24 md:py-32">
      <div className="mx-auto max-w-4xl">
        <Reveal className="text-center">
          <h2 className="text-[30px] font-semibold tracking-tight !text-zinc-950 md:text-5xl">
            Why not just a spreadsheet?
          </h2>
        </Reveal>
        <Reveal className="mt-10 overflow-x-auto rounded-[1.75rem] border border-zinc-200/70 bg-white">
          <table className="w-full text-left text-[13px] sm:text-[14px]">
            <thead>
              <tr className="border-b border-zinc-100">
                <th className="px-4 py-4 font-medium text-zinc-400 md:px-7" />
                {cols.map((c, i) => (
                  <th
                    key={c}
                    className={`px-1.5 py-4 text-center font-semibold sm:px-3 ${i === 0 ? "bg-[#eef5ff] text-[#007aff]" : "text-zinc-500"}`}
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((row) => (
                <tr key={row.label} className="border-b border-zinc-100 last:border-0">
                  <td className="px-4 py-4 font-medium text-zinc-800 md:px-7">{row.label}</td>
                  {row.values.map((v, i) => (
                    <td
                      key={i}
                      className={`px-1.5 py-4 text-center sm:px-3 ${i === 0 ? "bg-[#eef5ff]" : ""}`}
                    >
                      {v ? (
                        <Check
                          className={`mx-auto size-[18px] ${i === 0 ? "text-[#007aff]" : "text-zinc-500"}`}
                          strokeWidth={2.4}
                          aria-label="Yes"
                        />
                      ) : (
                        <Minus className="mx-auto size-[18px] text-zinc-300" aria-label="No" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

const FAQS = [
  {
    q: "Is SpendWise free?",
    a: "Yes. Create an account and start tracking. There's no card to add and no trial timer.",
  },
  {
    q: "Does it connect to my bank?",
    a: "No. You log spends yourself, which takes seconds and keeps you aware of every payment. Nothing is read from your bank or SMS.",
  },
  {
    q: "How do I sign in?",
    a: "With a one-time code sent to your email, or with Google. There's no password to remember or leak.",
  },
  {
    q: "Can I use it on my phone?",
    a: "Yes. Open it in your browser and add it to your home screen. It works like a native app.",
  },
  {
    q: "Who can see my data?",
    a: "Only you. Every record is tied to your account, and you can export a full backup any time from Settings.",
  },
  {
    q: "Which currency does it use?",
    a: "You pick your currency during setup and can change it later in Settings.",
  },
];

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="scroll-mt-24 bg-white px-4 py-24 md:py-32">
      <div className="mx-auto max-w-3xl">
        <Reveal className="text-center">
          <h2 className="text-[30px] font-semibold tracking-tight !text-zinc-950 md:text-5xl">
            Questions, answered
          </h2>
        </Reveal>
        <Reveal className="mt-10 divide-y divide-zinc-200/80 rounded-[1.75rem] bg-[#f7f8fb] px-2">
          {FAQS.map((f, i) => {
            const on = open === i;
            return (
              <div key={f.q}>
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => setOpen(on ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-4 py-5 text-left md:px-5"
                >
                  <span className="text-[16px] font-semibold tracking-tight text-zinc-950 md:text-[17px]">
                    {f.q}
                  </span>
                  <Plus
                    className={`size-5 shrink-0 text-[#007aff] transition-transform duration-300 ${on ? "rotate-45" : ""}`}
                  />
                </button>
                <div
                  className={`grid transition-[grid-template-rows] duration-300 ${on ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                >
                  <p className="overflow-hidden px-4 !text-[15px] leading-[1.7] text-zinc-600 md:px-5">
                    <span className="block pb-5">{f.a}</span>
                  </p>
                </div>
              </div>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Closing + footer                                                    */
/* ------------------------------------------------------------------ */

function Closing() {
  return (
    <section className="bg-white px-3 pb-3 sm:px-4 sm:pb-4">
      <div className="relative isolate overflow-hidden rounded-[2rem] px-5 py-24 text-center md:py-32">
        <Image src={IMAGES.closing} alt="" fill sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-white/20 via-white/30 to-white/60" />
        <Reveal className="mx-auto max-w-2xl">
          <h2 className="text-balance text-[32px] font-semibold leading-tight tracking-tight !text-zinc-950 md:text-[52px]">
            Start today. Thank yourself at month-end.
          </h2>
          <p className="mx-auto mt-4 max-w-md !text-base leading-[1.7] text-zinc-700">
            Takes a minute to set up. Your first expense takes two taps.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href={SIGNUP_HREF}
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#007aff] px-6 text-base font-semibold text-white shadow-[0_10px_30px_rgba(0,122,255,0.3)] transition-colors hover:bg-[#0062cc]"
            >
              Create free account
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href={LOGIN_HREF}
              className="inline-flex h-12 items-center rounded-full border border-zinc-950/10 bg-white/75 px-6 text-base font-semibold text-zinc-800 backdrop-blur-md hover:opacity-80"
            >
              I have an account
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Footer() {
  const reduce = useReducedMotion();
  return (
    <motion.footer
      initial={reduce ? false : "hidden"}
      whileInView="shown"
      viewport={{ once: true, amount: 0.2 }}
      className="relative isolate overflow-hidden bg-white px-4 pb-[15vw] pt-12"
    >
      {/* Big background wordmark, like learnist.ramx.in */}
      <motion.p
        aria-hidden
        variants={{
          hidden: { opacity: 0, y: 80, scale: 0.94 },
          shown: { opacity: 1, y: 0, scale: 1 },
        }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-x-0 bottom-[-1.5vw] -z-10 select-none whitespace-nowrap text-center !text-[16vw] font-semibold leading-none tracking-tighter"
      >
        <span className="bg-gradient-to-b from-zinc-950/[0.10] to-zinc-950/[0.02] bg-clip-text text-transparent">
          SPENDWISE
        </span>
      </motion.p>

      <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row md:items-start md:justify-between">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs !text-[14px] leading-relaxed text-zinc-500">
            A calm, private daily expense tracker for busy days and small budgets.
          </p>
        </div>
        <div className="flex gap-16">
          <div>
            <p className="!text-[13px] font-semibold text-zinc-900">Explore</p>
            <ul className="mt-3 space-y-2 text-[14px] text-zinc-500">
              {NAV_LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="hover:text-[#007aff]">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="!text-[13px] font-semibold text-zinc-900">Account</p>
            <ul className="mt-3 space-y-2 text-[14px] text-zinc-500">
              <li>
                <Link href={LOGIN_HREF} className="hover:text-[#007aff]">
                  Log in
                </Link>
              </li>
              <li>
                <Link href={SIGNUP_HREF} className="hover:text-[#007aff]">
                  Sign up
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
      <div className="mx-auto mt-10 flex max-w-6xl flex-col gap-2 border-t border-zinc-100 pt-6 text-[13px] text-zinc-400 sm:flex-row sm:justify-between">
        <span>© {new Date().getFullYear()} SpendWise. All rights reserved.</span>
        <span>Made for people who&apos;d rather know than guess.</span>
      </div>
    </motion.footer>
  );
}

/* ------------------------------------------------------------------ */

export function LandingPage() {
  return (
    <div
      className={`${outfit.className} landing-root min-h-dvh bg-white text-zinc-950 [color-scheme:light]`}
    >
      <Navbar />
      <main>
        <Hero />
        <Problem />
        <Moments />
        <HowItWorks />
        <Features />
        <Compare />
        <Faq />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}
