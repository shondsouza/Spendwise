import React from "react";
import { redirect } from "next/navigation";
import { format, startOfDay, endOfMonth, subMonths } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { MobileDashboard } from "@/components/dashboard/mobile-dashboard";
import { RecentTransactions } from "@/components/dashboard/recent-transactions";
import ChartsClient from "@/components/dashboard/charts-client";
import { AddExpenseDialog } from "@/components/expenses/add-expense-dialog";
import { AddIncomeDialog } from "@/components/income/add-income-dialog";
import { ArrowDownLeft, Plus } from "lucide-react";
import { DashboardChat } from "@/components/dashboard/dashboard-chat";
import { canUseChatbot } from "@/lib/constants/chatbot";
import { GuestDashboard } from "@/components/dashboard/guest-dashboard";

export const dynamic = "force-dynamic";

async function sumAmounts(
  supabase: Awaited<ReturnType<typeof createClient>>,
  table: "expenses" | "income",
  userId: string,
  range?: { from: string; to: string }
) {
  const pageSize = 1000;
  let start = 0;
  let total = 0;

  for (;;) {
    let query = supabase.from(table).select("amount").eq("user_id", userId);
    if (range) query = query.gte("date", range.from).lte("date", range.to);
    const { data, error } = await query.range(start, start + pageSize - 1);
    if (error || !data?.length) break;
    total += data.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
    if (data.length < pageSize) break;
    start += pageSize;
  }

  return total;
}

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || (!user.is_anonymous && !user.email_confirmed_at)) {
    redirect("/auth/login");
  }
  if (user.is_anonymous) {
    return <GuestDashboard displayName="Guest" />;
  }

  const today = new Date();
  const todayStart = startOfDay(today);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const monthEnd = endOfMonth(today);
  const prevMonthStart = subMonths(monthStart, 1);

  const todayDate = format(todayStart, "yyyy-MM-dd");
  const monthStartDate = format(monthStart, "yyyy-MM-dd");
  const monthEndDate = format(monthEnd, "yyyy-MM-dd");
  const prevMonthDate = format(prevMonthStart, "yyyy-MM-dd");
  const [
    { data: todayExpensesData },
    { data: monthExpensesData },
    { data: monthExpenseSummaryData },
    { data: prevMonthExpenseSummary },
    monthIncomeTotal,
    { data: recentExpensesData },
    { data: recentIncomeData },
  ] = await Promise.all([
    supabase
      .from("expenses")
      .select("amount")
      .eq("user_id", user.id)
      .eq("date", todayDate)
      .range(0, 99),
    supabase
      .from("expenses")
      .select("amount, category, date")
      .eq("user_id", user.id)
      .gte("date", monthStartDate)
      .lte("date", monthEndDate)
      .range(0, 499),
    supabase
      .from("monthly_expense_summary")
      .select("category, total")
      .eq("user_id", user.id)
      .eq("month", monthStartDate)
      .range(0, 19),
    supabase
      .from("monthly_expense_summary")
      .select("total")
      .eq("user_id", user.id)
      .eq("month", prevMonthDate)
      .range(0, 99),
    sumAmounts(supabase, "income", user.id, { from: monthStartDate, to: monthEndDate }),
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

  const todayExpenses = todayExpensesData ?? [];
  const monthExpenses = monthExpensesData ?? [];
  const monthExpenseSummary = monthExpenseSummaryData ?? [];
  const prevMonthExpenses = prevMonthExpenseSummary ?? [];
  const recentExpenses = recentExpensesData ?? [];
  const recentIncome = recentIncomeData ?? [];

  const totalSpentToday = todayExpenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);
  const summarySpentMonth = monthExpenseSummary.reduce(
    (sum, item) => sum + (Number(item.total) || 0),
    0
  );
  const totalSpentMonth =
    summarySpentMonth ||
    monthExpenses.reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0);
  const totalSpentPrevMonth = prevMonthExpenses.reduce(
    (sum, item) => sum + (Number(item.total) || 0),
    0
  );
  const totalIncomeMonth = monthIncomeTotal;
  const netBalance = totalIncomeMonth - totalSpentMonth;
  let monthOverMonthChange = 0;
  if (totalSpentPrevMonth > 0) {
    monthOverMonthChange = ((totalSpentPrevMonth - totalSpentMonth) / totalSpentPrevMonth) * 100;
  }

  const dailyData = Array.from(
    { length: new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() },
    (_, i) => {
      const day = i + 1;
      const dayString = format(new Date(today.getFullYear(), today.getMonth(), day), "yyyy-MM-dd");
      const dayExpenses = monthExpenses.filter((expense) => expense.date === dayString);
      const amount = dayExpenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);
      return { day, amount };
    }
  );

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
    (user.is_anonymous ? "Guest" : undefined) ||
    "there";
  const firstName = displayName.split(" ")[0];

  return (
    <div className="page-enter space-y-8">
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
      {canUseChatbot(user.email) && <DashboardChat />}
    </div>
  );
}
