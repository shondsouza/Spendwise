"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronRight, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { AddExpenseDialog } from "@/components/expenses/add-expense-dialog";
import { AddIncomeDialog } from "@/components/income/add-income-dialog";
import { formatCurrency } from "@/lib/utils/currency";
import { formatDateShort } from "@/lib/utils/date";
import { getCategoryMeta } from "@/lib/utils/category-meta";
import { DEFAULT_PREFERENCES, getPreferences, subscribePreferences } from "@/lib/preferences";

type Transaction = {
  id: string;
  type: "expense" | "income";
  title: string;
  amount: number;
  category: string;
  date: string;
};

interface MobileDashboardProps {
  netBalance: number;
  totalIncome: number;
  totalSpent: number;
  monthOverMonthChange: number;
  categoryData: { name: string; value: number }[];
  transactions: Transaction[];
}

const categoryColors = ["#007aff", "#af52de", "#ff2d55", "#34c759"];

export function MobileDashboard({
  netBalance,
  totalIncome,
  totalSpent,
  monthOverMonthChange,
  categoryData,
  transactions,
}: MobileDashboardProps) {
  useSyncExternalStore(subscribePreferences, getPreferences, () => DEFAULT_PREFERENCES);

  const sorted = [...categoryData].sort((a, b) => b.value - a.value);
  const topCategories = sorted.slice(0, 3);
  const otherTotal = sorted.slice(3).reduce((total, c) => total + c.value, 0);
  const categoryTotal = sorted.reduce((total, c) => total + c.value, 0);
  const rows = otherTotal > 0 ? [...topCategories, { name: "Other", value: otherTotal }] : topCategories;

  const hasActivity = totalIncome > 0 || totalSpent > 0;
  const hasComparison = monthOverMonthChange !== 0;
  const spendingDown = monthOverMonthChange > 0;
  const savingsRate = totalIncome > 0 ? Math.round((netBalance / totalIncome) * 100) : null;

  let pill: { tone: "positive" | "negative" | "neutral"; text: string; icon?: "down" | "up" };
  if (hasComparison) {
    pill = {
      tone: spendingDown ? "positive" : "negative",
      icon: spendingDown ? "down" : "up",
      text: `Spending ${Math.abs(monthOverMonthChange).toFixed(1)}% ${spendingDown ? "lower" : "higher"} than last month`,
    };
  } else if (netBalance < 0) {
    pill = { tone: "negative", text: "Spent more than you earned" };
  } else if (savingsRate !== null) {
    pill = { tone: "positive", text: `You've kept ${savingsRate}% of your income` };
  } else {
    pill = { tone: "neutral", text: hasActivity ? "Add income to track savings" : "Your month starts here" };
  }

  return (
    <div className="mobile-dashboard md:hidden">
      <section className="mobile-balance-card">
        <p className="mobile-overline">Balance this month</p>
        <p className="mobile-balance-amount">{formatCurrency(netBalance)}</p>
        <div className={`mobile-trend-pill is-${pill.tone}`}>
          {pill.icon === "down" && <TrendingDown className="h-4 w-4" />}
          {pill.icon === "up" && <TrendingUp className="h-4 w-4" />}
          <span>{pill.text}</span>
        </div>

        <div className="mobile-quick-actions mt-5">
          <AddExpenseDialog
            trigger={
              <button type="button" className="mobile-quick-action primary">
                <Plus className="h-4 w-4" />
                Add expense
              </button>
            }
          />
          <AddIncomeDialog
            trigger={
              <button type="button" className="mobile-quick-action secondary">
                <ArrowDown className="h-4 w-4" />
                Add income
              </button>
            }
          />
        </div>
      </section>

      <section className="mobile-stat-grid" aria-label="Monthly totals">
        <Link href="/dashboard/income" className="mobile-stat-card income">
          <span className="mobile-stat-icon">
            <ArrowDown className="h-4 w-4" />
          </span>
          <p>Income</p>
          <strong>{formatCurrency(totalIncome)}</strong>
        </Link>
        <Link href="/dashboard/expenses" className="mobile-stat-card expense">
          <span className="mobile-stat-icon">
            <ArrowUp className="h-4 w-4" />
          </span>
          <p>Expenses</p>
          <strong>{formatCurrency(totalSpent)}</strong>
        </Link>
      </section>

      <section className="mobile-glass-card mobile-spending-card">
        <div className="mobile-section-heading">
          <h2>Where it went</h2>
          <Link href="/dashboard/analytics">
            Analytics <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        {rows.length > 0 ? (
          <>
            <div className="mobile-spending-bar" aria-hidden>
              {rows.map((category, index) => (
                <span
                  key={category.name}
                  style={{
                    width: `${(category.value / categoryTotal) * 100}%`,
                    backgroundColor: categoryColors[index] ?? "#8e8e93",
                  }}
                />
              ))}
            </div>
            <div className="mt-2">
              {rows.map((category, index) => {
                const percentage = categoryTotal
                  ? Math.round((category.value / categoryTotal) * 100)
                  : 0;
                const meta = getCategoryMeta(category.name, "expense");
                return (
                  <div className="mobile-category-row" key={category.name}>
                    <span
                      className="mobile-category-dot"
                      style={{ backgroundColor: categoryColors[index] ?? "#8e8e93" }}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {category.name === "Other" ? "Other" : meta.label}
                    </span>
                    <span className="mobile-category-amount">{formatCurrency(category.value)}</span>
                    <strong>{percentage}%</strong>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <p className="mobile-empty-copy">
            Add an expense and you&apos;ll see your top categories here.
          </p>
        )}
      </section>

      <section className="mobile-glass-card mobile-transactions-card">
        <div className="mobile-section-heading">
          <h2>Recent activity</h2>
          <Link href="/dashboard/expenses">
            See all <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        {transactions.length > 0 ? (
          <div className="mt-1 divide-y divide-[var(--separator)]">
            {transactions.slice(0, 5).map((transaction) => {
              const isIncome = transaction.type === "income";
              const meta = getCategoryMeta(transaction.category, transaction.type);
              return (
                <div className="mobile-transaction" key={transaction.id}>
                  <span
                    className="mobile-transaction-icon"
                    aria-hidden
                  >
                    {meta.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p>{transaction.title}</p>
                    <span>
                      {meta.label} · {formatDateShort(transaction.date)}
                    </span>
                  </div>
                  <strong
                    className={
                      isIncome ? "text-[var(--apple-green)]" : "text-[var(--text-primary)]"
                    }
                  >
                    {isIncome ? "+" : "−"}
                    {formatCurrency(transaction.amount)}
                  </strong>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mobile-empty-copy">
            No transactions yet. Tap <strong>Add expense</strong> above to log your first one.
          </p>
        )}
      </section>
    </div>
  );
}
