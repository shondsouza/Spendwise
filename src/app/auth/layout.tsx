"use client";

import React from "react";
import Image from "next/image";
import { BarChart3, PiggyBank, Sparkles, Wallet } from "lucide-react";

const BG_IMAGE =
  "https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=1400&q=80&auto=format&fit=crop";

const chips = [
  { icon: Wallet, label: "Expenses" },
  { icon: PiggyBank, label: "Budgets" },
  { icon: BarChart3, label: "Insights" },
];

/** Soft floating rounded squares, like the reference backdrop */
const shapes = [
  "left-[6%] top-[8%] h-40 w-40 rotate-12",
  "right-[10%] top-[4%] h-16 w-16 -rotate-12",
  "right-[4%] bottom-[14%] h-48 w-48 rotate-[20deg]",
  "left-[10%] bottom-[10%] h-12 w-12 rotate-45",
  "left-[44%] bottom-[3%] h-20 w-20 -rotate-6",
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate flex min-h-screen min-h-dvh items-center justify-center overflow-hidden bg-[#eaf2ff] px-4 py-8 dark:bg-[#05070c] sm:px-8">
      {/* Backdrop shapes */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        {shapes.map((cls) => (
          <span
            key={cls}
            className={`absolute rounded-[28%] bg-white/60 dark:bg-white/[0.03] ${cls}`}
          />
        ))}
      </div>

      <div className="grid w-full max-w-[1040px] overflow-hidden rounded-[28px] bg-[var(--bg-secondary)] shadow-[0_30px_80px_rgba(0,64,160,0.12)] ring-1 ring-black/5 dark:ring-white/10 md:min-h-[620px] md:grid-cols-[1fr_1.05fr]">
        {/* Left: form column */}
        <section className="flex flex-col px-6 py-7 sm:px-12 sm:py-9">
          <header className="flex items-center gap-2.5">
            <Image
              src="/logo/login-logo.png"
              alt=""
              width={30}
              height={30}
              className="rounded-lg"
              priority
            />
            <span className="text-[17px] font-semibold tracking-tight text-[var(--text-primary)]">
              Spend<span className="text-[var(--apple-blue)]">Wise</span>
            </span>
          </header>

          <main className="flex flex-1 items-center justify-center py-10">
            <div className="w-full max-w-[340px]">{children}</div>
          </main>

          <footer className="text-center text-[11px] text-[var(--text-tertiary)]">
            © {new Date().getFullYear()} SpendWise. Your data stays private.
          </footer>
        </section>

        {/* Right: photo with frosted caption (hidden on small screens) */}
        <aside className="relative hidden overflow-hidden md:block">
          <Image
            src={BG_IMAGE}
            alt=""
            fill
            priority
            sizes="(min-width: 768px) 540px, 0px"
            className="object-cover object-[35%_60%]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent" />

          <div className="absolute inset-x-8 bottom-10 rounded-3xl border border-white/25 bg-black/25 p-7 text-white shadow-[0_20px_50px_rgba(0,0,0,0.15)] backdrop-blur-xl lg:inset-x-12 lg:p-8">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/80">
              <Sparkles className="h-4 w-4" aria-hidden />
            </span>
            <h2 className="mt-5 text-[26px] font-semibold leading-tight tracking-tight !text-white [text-shadow:0_1px_12px_rgba(0,0,0,0.15)]">
              Spend with intention.
              <br />
              Save without thinking.
            </h2>
            <p className="mt-3 max-w-[340px] text-[13px] leading-relaxed text-white/90">
              Track every expense, set budgets that keep you honest, and see clear insights on
              loans and repayments, all in one calm dashboard.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {chips.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/25 px-3 py-1.5 text-[12px] font-medium"
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
