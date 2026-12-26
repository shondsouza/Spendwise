"use client";

import React from "react";
import dynamic from "next/dynamic";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Placeholders mirror each chart's card (span, header, plot height) so nothing shifts when it loads.
const SpendingChartSkeleton = () => (
  <Card className="col-span-1 self-start lg:col-span-2" aria-hidden>
    <CardHeader className="pb-2">
      <CardTitle className="text-[17px] font-bold tracking-[-0.3px]">Daily Spending</CardTitle>
      <div className="flex h-5 items-center"><div className="skeleton h-[11px] w-40 rounded-full" /></div>
    </CardHeader>
    <CardContent className="px-6 pb-3">
      <div className="skeleton h-[260px] rounded-2xl" />
    </CardContent>
  </Card>
);

const CategoryChartSkeleton = () => (
  <Card className="col-span-1 flex flex-col" aria-hidden>
    <CardHeader className="pb-0">
      <CardTitle className="text-[17px] font-bold tracking-[-0.3px]">Spending by Category</CardTitle>
      <div className="flex h-5 items-center"><div className="skeleton h-[11px] w-full rounded-full" /></div>
      <div className="flex h-5 items-center"><div className="skeleton h-[11px] w-16 rounded-full" /></div>
    </CardHeader>
    <CardContent className="flex flex-1 flex-col items-center justify-center pt-6">
      <div className="flex h-[220px] w-full items-center justify-center">
        <div className="h-[200px] w-[200px] animate-pulse rounded-full border-[30px] border-[rgba(120,120,128,0.14)]" />
      </div>
      <div className="mt-4 grid w-full grid-cols-2 gap-x-2 gap-y-3 px-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex h-5 items-center gap-2">
            <div className="h-3 w-3 rounded-full bg-[rgba(120,120,128,0.16)]" />
            <div className="skeleton h-[11px] w-20 rounded-full" />
          </div>
        ))}
      </div>
    </CardContent>
  </Card>
);

const SpendingChart = dynamic(
  () => import("@/components/dashboard/spending-chart").then((mod) => mod.SpendingChart),
  {
    ssr: false,
    loading: SpendingChartSkeleton,
  }
);

const CategoryBreakdownChart = dynamic(
  () =>
    import("@/components/dashboard/expense-category-chart").then(
      (mod) => mod.CategoryBreakdownChart
    ),
  {
    ssr: false,
    loading: CategoryChartSkeleton,
  }
);

interface ChartsClientProps {
  dailyData: { day: number; amount: number }[];
  categoryData: { name: string; value: number }[];
  sidebar?: React.ReactNode;
}

export default function ChartsClient({ dailyData, categoryData, sidebar }: ChartsClientProps) {
  // These charts live in the desktop-only section. Mounting them only on wide
  // screens keeps phones from downloading recharts for charts they never show.
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  return (
    <div className="grid gap-6 lg:col-span-3 lg:grid-cols-3">
      {isDesktop ? <SpendingChart data={dailyData} /> : <SpendingChartSkeleton />}
      <div className="flex flex-col gap-6">
        {isDesktop ? <CategoryBreakdownChart data={categoryData} /> : <CategoryChartSkeleton />}
        {sidebar}
      </div>
    </div>
  );
}
