"use client";

import { glassTooltipStyle } from "@/lib/utils/glass-tooltip";
import React, { useSyncExternalStore } from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils/currency";
import { DEFAULT_PREFERENCES, getPreferences, subscribePreferences } from "@/lib/preferences";
import { formatAxisAmount } from "@/components/dashboard/currency-format";

interface MonthlyTrendItem {
  month: string;
  expenses: number;
  income: number;
}

interface AnalyticsLineChartProps {
  monthlyTrend: MonthlyTrendItem[];
}

const tooltipStyle = glassTooltipStyle;

export function AnalyticsBarChart({ monthlyTrend }: AnalyticsLineChartProps) {
  // Re-render when currency / hide-amount preferences change
  useSyncExternalStore(subscribePreferences, getPreferences, () => DEFAULT_PREFERENCES);
  return (
    <Card>
      <CardHeader>
        <CardTitle>💡 Income vs Expenses (Last 6 Months)</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={monthlyTrend}>
            <CartesianGrid vertical={false} stroke="var(--separator)" />
            <XAxis dataKey="month" axisLine={false} tickLine={false} stroke="var(--text-tertiary)" />
            <YAxis
              axisLine={false}
              tickLine={false}
              stroke="var(--text-tertiary)"
              tickFormatter={(value: number) => formatAxisAmount(value)}
            />
            <Tooltip
              shared={false}
              contentStyle={tooltipStyle}
              formatter={(value: number) => formatCurrency(value)}
            />
            <Legend wrapperStyle={{ color: "var(--text-secondary)", fontSize: 13 }} />
            <Bar
              dataKey="income"
              stroke="#1d4ed8"
              fill="#3b82f6"
              name="Income"
              radius={[5, 5, 0, 0]}
              activeBar={{ stroke: "#1e40af", strokeWidth: 2 }}
            />
            <Bar
              dataKey="expenses"
              stroke="#b91c1c"
              fill="#ef4444"
              name="Expenses"
              radius={[5, 5, 0, 0]}
              activeBar={{ stroke: "#991b1b", strokeWidth: 2 }}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
