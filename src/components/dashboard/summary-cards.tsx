"use client";

import React, { useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  CalendarDays,
  ChevronRight,
  Receipt,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils/currency";
import { DEFAULT_PREFERENCES, getPreferences, subscribePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils/cn";

interface SummaryCardsProps {
  totalSpentToday: number;
  totalSpentMonth: number;
  totalIncome: number;
  netBalance: number;
  monthOverMonthChange: number;
  categoryData: { name: string; value: number }[];
}

export function SummaryCards({
  totalSpentToday,
  totalSpentMonth,
  totalIncome,
  netBalance,
  monthOverMonthChange,
}: SummaryCardsProps) {
  // Re-render when currency / hide-amount preferences change
  useSyncExternalStore(subscribePreferences, getPreferences, () => DEFAULT_PREFERENCES);

  const hasActivity = totalIncome > 0 || totalSpentMonth > 0;
  const overspent = netBalance < 0;
  const savingsRate = totalIncome > 0 ? Math.round((netBalance / totalIncome) * 100) : null;
  const spentShare =
    totalIncome > 0 ? Math.min(100, (totalSpentMonth / totalIncome) * 100) : totalSpentMonth > 0 ? 100 : 0;

  let balanceInsight = "Add your income and expenses to see how your month is going.";
  if (hasActivity) {
    if (overspent) balanceInsight = `You've spent ${formatCurrency(Math.abs(netBalance))} more than you earned.`;
    else if (savingsRate !== null) balanceInsight = `You've kept ${savingsRate}% of your income so far.`;
    else balanceInsight = "Add your income to see how much you're keeping.";
  }

  const changeAbs = Math.abs(monthOverMonthChange);
  const spendingDown = monthOverMonthChange > 0;

  const stats = [
    {
      label: "Spent today",
      value: totalSpentToday,
      icon: Receipt,
      tint: "#ff9500",
      href: "/dashboard/expenses",
      note: totalSpentToday > 0 ? "Logged so far today" : "Nothing logged today",
    },
    {
      label: "Spent this month",
      value: totalSpentMonth,
      icon: CalendarDays,
      tint: "#ff3b30",
      href: "/dashboard/analytics",
      note:
        changeAbs > 0
          ? `${changeAbs.toFixed(1)}% ${spendingDown ? "less" : "more"} than last month`
          : "Nothing to compare yet",
      badge:
        changeAbs > 0
          ? { up: !spendingDown, text: `${changeAbs.toFixed(0)}%` }
          : undefined,
    },
    {
      label: "Income this month",
      value: totalIncome,
      icon: ArrowDownLeft,
      tint: "#34c759",
      href: "/dashboard/income",
      note: totalIncome > 0 ? "Earned so far this month" : "No income added yet",
    },
  ];

  return (
    <section aria-label="Monthly overview" className="grid gap-4 md:grid-cols-3 xl:grid-cols-[1.5fr_1fr_1fr_1fr]">
      {/* Hero balance card */}
      <div
        className={cn(
          "relative overflow-hidden rounded-[24px] p-6 text-white shadow-[0_16px_40px_rgba(0,90,200,0.22)] md:col-span-3 xl:col-span-1",
          overspent
            ? "bg-gradient-to-br from-[#ff6b5a] via-[#ff3b30] to-[#c81e5a]"
            : "bg-gradient-to-br from-[#0a84ff] via-[#0066e0] to-[#4b3fd1]"
        )}
      >
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10" />
        <div aria-hidden className="pointer-events-none absolute -bottom-20 right-16 h-40 w-40 rounded-full bg-white/[0.07]" />

        <div className="relative flex items-center justify-between">
          <p className="text-[13px] font-medium text-white/80">Balance this month</p>
          {savingsRate !== null && !overspent && (
            <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold">
              {savingsRate}% saved
            </span>
          )}
        </div>
        <p className="relative mt-2 text-[34px] font-bold leading-none tracking-[-1px] tabular-nums">
          {formatCurrency(netBalance)}
        </p>
        <p className="relative mt-2.5 text-[13px] text-white/85">{balanceInsight}</p>

        <div className="relative mt-5">
          <div className="h-2 overflow-hidden rounded-full bg-white/20" aria-hidden>
            <div
              className="h-full rounded-full bg-white transition-[width] duration-700"
              style={{ width: `${spentShare}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-[12px] text-white/80">
            <span>Spent {formatCurrency(totalSpentMonth)}</span>
            <span>Earned {formatCurrency(totalIncome)}</span>
          </div>
        </div>
      </div>

      {stats.map(({ label, value, icon: Icon, tint, href, note, badge }) => (
        <Link
          key={label}
          href={href}
          className="group flex flex-col rounded-[24px] border border-[var(--separator)] bg-[var(--bg-secondary)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_rgba(0,0,0,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(0,0,0,0.08)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(0,122,255,0.2)]"
        >
          <div className="flex items-center justify-between">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl"
              style={{ background: `${tint}1a`, color: tint }}
            >
              <Icon className="h-5 w-5" strokeWidth={2.2} />
            </span>
            {badge ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold",
                  badge.up
                    ? "bg-[rgba(255,59,48,0.10)] text-[var(--apple-red)]"
                    : "bg-[rgba(52,199,89,0.12)] text-[#1f9d47]"
                )}
              >
                {badge.up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {badge.text}
              </span>
            ) : (
              <ChevronRight className="h-4 w-4 text-[var(--text-tertiary)] transition-transform group-hover:translate-x-0.5" />
            )}
          </div>
          <div className="mt-5">
            <p className="text-[13px] font-medium text-[var(--text-secondary)]">{label}</p>
            <p className="mt-1 text-[24px] font-bold tracking-[-0.6px] tabular-nums text-[var(--text-primary)]">
              {formatCurrency(value)}
            </p>
            <p className="mt-1.5 text-[12px] text-[var(--text-tertiary)]">{note}</p>
          </div>
        </Link>
      ))}
    </section>
  );
}
