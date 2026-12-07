import React from "react";
import { redirect } from "next/navigation";
import { format, parseISO } from "date-fns";
import { cookies } from "next/headers";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { MobileDashboard } from "@/components/dashboard/mobile-dashboard";
import { RecentTransactions } from "@/components/dashboard/recent-transactions";
import ChartsClient from "@/components/dashboard/charts-client";
import { AddExpenseDialog } from "@/components/expenses/add-expense-dialog";
import { AddIncomeDialog } from "@/components/income/add-income-dialog";
import { ArrowDownLeft, Plus } from "lucide-react";
import { DashboardChatLazy } from "@/components/dashboard/dashboard-chat-lazy";
import { TimeZoneSync } from "@/components/dashboard/time-zone-sync";
import { canUseChatbot } from "@/lib/constants/chatbot";
import { getLocalMonthBounds, resolveTimeZone, TIME_ZONE_COOKIE } from "@/lib/utils/local-date";
import { spendingChangePercent, sumAmounts, sumInDateRange } from "@/components/dashboard/spending-stats";
import { fetchAmountsInRange } from "./dashboard-data";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [supabase, user, cookieStore] = await Promise.all([
    createClient(),
    getCurrentUser(),
    cookies(),
  ]);

  if (!user || user.is_anonymous || !user.email_confirmed_at) {
    redirect("/auth/login");
  }

  // "Today" and "this month" follow the user's calendar, not the server's
  // (UTC on Vercel). The timezone comes from a cookie set by <TimeZoneSync>.
  const timeZone = resolveTimeZone(cookieStore.get(TIME_ZONE_COOKIE)?.value);
  const bounds = getLocalMonthBounds(new Date(), timeZone);
  // Local midnight of the user's calendar day, only for formatting labels.
  const today = parseISO(bounds.today);

  const [
    monthExpenses,
    prevMonthToDateExpenses,
    { data: monthExpenseSummaryData, error: monthSummaryError },
    monthIncome,
    { data: recentExpensesData, error: recentExpensesError },
    { data: recentIncomeData, error: recentIncomeError },
  ] = await Promise.all([
    fetchAmountsInRange(supabase, "expenses", user.id, {
      from: bounds.monthStart,
      to: bounds.monthEnd,
    }),
    // Same days of last month, so the comparison is like for like.
    fetchAmountsInRange(supabase, "expenses", user.id, {
      from: bounds.prevMonthStart,
      to: bounds.prevMonthToDateEnd,
    }),
    supabase
      .from("monthly_expense_summary")
      .select("category, total")
      .eq("user_id", user.id)
      .eq("month", bounds.monthStart),
    fetchAmountsInRange(supabase, "income", user.id, {
      from: bounds.monthStart,
      to: bounds.monthEnd,
    }),
    supabase
      .from("expenses")
      .select("id, title, amount, category, date")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .range(0, 9),
    supabase
      .from("income")
      .select("id, title, amount, category, date")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .range(0, 9),
  ]);

  const queryError = monthSummaryError ?? recentExpensesError ?? recentIncomeError;
  if (queryError) throw queryError;

  const monthExpenseSummary = monthExpenseSummaryData ?? [];
  const recentExpenses = recentExpensesData ?? [];
  const recentIncome = recentIncomeData ?? [];

  const totalSpentToday = sumInDateRange(monthExpenses, bounds.today, bounds.today);
  // Summed from every row of the month (paged), so no category is left out.
  const totalSpentMonth = sumAmounts(monthExpenses);
  const totalIncomeMonth = sumAmounts(monthIncome);
  const netBalance = totalIncomeMonth - totalSpentMonth;
  // Month to date against the same days of last month. Positive means
  // spending is down (the convention of the summary cards).
  const change = spendingChangePercent(
    sumInDateRange(monthExpenses, bounds.monthStart, bounds.today),
    sumAmounts(prevMonthToDateExpenses)
  );
  const monthOverMonthChange = change === null || change === 0 ? 0 : -change;

  const dailyTotals = new Map<string, number>();
  for (const expense of monthExpenses) {
    dailyTotals.set(expense.date, (dailyTotals.get(expense.date) ?? 0) + expense.amount);
  }
  const dailyData = Array.from({ length: bounds.daysInMonth }, (_, i) => {
    const day = i + 1;
    const dayString = `${bounds.monthStart.slice(0, 8)}${String(day).padStart(2, "0")}`;
    return { day, amount: dailyTotals.get(dayString) ?? 0 };
  });

  const categoryData = monthExpenseSummary.map((item) => ({
    name: item.category,
    value: Number(item.total) || 0,
  }));
  const allTransactions = [
    ...recentExpenses.map((expense) => ({
      id: expense.id,
      type: "expense" as const,
      title: expense.title,
      amount: expense.amount,
      category: expense.category,
      date: expense.date,
    })),
    ...recentIncome.map((income) => ({
      id: income.id,
      type: "income" as const,
      title: income.title,
      amount: income.amount,
      category: income.category,
      date: income.date,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const displayName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split("@")[0] ||
    "there";
  const firstName = displayName.split(" ")[0];

  return (
    <div className="page-enter space-y-8">
      <TimeZoneSync serverTimeZone={timeZone} />
      <MobileDashboard
        netBalance={netBalance}
        totalIncome={totalIncomeMonth}
        totalSpent={totalSpentMonth}
        monthOverMonthChange={monthOverMonthChange}
        categoryData={categoryData}
        transactions={allTransactions}
      />

      <div className="desktop-dashboard hidden space-y-8 md:block">
        <header className="desktop-dashboard-header">
          <div>
            <p className="desktop-dashboard-date">{format(today, "EEEE, MMMM d")}</p>
            <h1>Good to see you, {firstName}</h1>
            <p>Here&apos;s your financial pulse for this month.</p>
          </div>
          <div className="desktop-dashboard-actions">
            <AddIncomeDialog
              trigger={
                <button type="button" className="desktop-secondary-action">
                  <ArrowDownLeft className="h-4 w-4" />
                  Add income
                </button>
              }
            />
            <AddExpenseDialog
              trigger={
                <button type="button" className="desktop-primary-action">
                  <Plus className="h-4 w-4" />
                  Add expense
                </button>
              }
            />
          </div>
        </header>

        <SummaryCards
          totalSpentToday={totalSpentToday}
          totalSpentMonth={totalSpentMonth}
          totalIncome={totalIncomeMonth}
          netBalance={netBalance}
          monthOverMonthChange={monthOverMonthChange}
          categoryData={categoryData}
        />

        <section className="desktop-analytics-section">
          <div className="desktop-section-title">
            <div>
              <p>Analytics</p>
              <h2>Spending insights</h2>
            </div>
            <span>{format(today, "MMMM yyyy")}</span>
          </div>
          <ChartsClient dailyData={dailyData} categoryData={categoryData} />
        </section>

        <section className="desktop-transactions-section">
          <RecentTransactions transactions={allTransactions} />
        </section>
      </div>
      {canUseChatbot(user.email) && <DashboardChatLazy />}
    </div>
  );
}
