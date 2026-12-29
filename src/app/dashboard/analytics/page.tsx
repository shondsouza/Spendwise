"use client";

import React, { useState, useEffect } from "react";
import { useRefreshListener } from "@/components/shared/pull-to-refresh";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { AmountDisplay } from "@/components/shared/amount-display";
import { PeriodTotals } from "@/components/dashboard/period-totals";
import { getBrowserTimeZone } from "@/lib/utils/local-date";
import { loadAnalytics, type AnalyticsData } from "./analytics-data";

const AnalyticsBarChart = dynamic(
  () => import("@/components/dashboard/analytics-chart").then((mod) => mod.AnalyticsBarChart),
  {
    ssr: false,
    loading: () => <div className="apple-card h-80 animate-pulse" />,
  }
);

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData>({
    monthlyTrend: [],
    months: [],
    years: [],
    allTime: { expenses: 0, income: 0, categories: [] },
    stats: {
      dailyAverage: 0,
      biggestExpense: 0,
      monthOverMonthChange: null,
    },
  });
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchAnalytics = React.useCallback(async () => {
    setLoading(true);

    try {
      const result = await loadAnalytics(createClient(), new Date(), getBrowserTimeZone());
      if (!result) {
        // No session (expired or signed out in another tab): don't leave the
        // page on the loading skeleton.
        toast.error("Your session has expired. Please sign in again.");
        router.replace("/auth/login");
        return;
      }
      setData(result);
    } catch {
      toast.error("Failed to fetch analytics");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // Reload this page's data when the user pulls to refresh.
  useRefreshListener(fetchAnalytics);

  if (loading) {
    return (
      <div className="page-enter">
        <PageHeader title="📊 Analytics" description="Insights into your spending and income patterns" />
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="apple-card h-32 animate-pulse" />
            ))}
          </div>
          <div className="apple-card h-80 animate-pulse" />
        </div>
      </div>
    );
  }

  const change = data.stats.monthOverMonthChange;

  return (
    <div className="page-enter">
      <PageHeader title="📊 Analytics" description="Insights into your spending and income patterns" />

      <div className="space-y-6">
        <PeriodTotals months={data.months} years={data.years} allTime={data.allTime} />

        {/* Stats Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-[13px] font-medium text-[var(--text-secondary)]">
                📅 Daily Average
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[28px] font-semibold">
                <AmountDisplay amount={data.stats.dailyAverage} />
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-[13px] font-medium text-[var(--text-secondary)]">
                🔥 Biggest Expense
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-[28px] font-semibold">
                <AmountDisplay amount={data.stats.biggestExpense} variant="danger" />
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-[13px] font-medium text-[var(--text-secondary)]">
                📈 Month-over-Month
              </CardTitle>
            </CardHeader>
            <CardContent>
              {change === null ? (
                <p className="text-[28px] font-semibold text-[var(--text-secondary)]">—</p>
              ) : (
                // More spending than last month is bad news: red; less is green.
                <p
                  className={`text-[28px] font-semibold ${
                    change > 0 ? "text-[var(--apple-red)]" : "text-[var(--apple-green)]"
                  }`}
                >
                  {change > 0 ? "+" : ""}
                  {change.toFixed(1)}%
                </p>
              )}
              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                This month so far vs the same days last month
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Monthly Trend Chart */}
        <AnalyticsBarChart monthlyTrend={data.monthlyTrend} />
      </div>
    </div>
  );
}
