"use client";

import React from "react";
import dynamic from "next/dynamic";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/use-media-query";

const ChartSkeleton = () => <div className="h-[380px] rounded-3xl skeleton" />;

const SpendingChart = dynamic(
  () => import("@/components/dashboard/spending-chart").then((mod) => mod.SpendingChart),
  {
    ssr: false,
    loading: ChartSkeleton,
  }
);

const CategoryBreakdownChart = dynamic(
  () =>
    import("@/components/dashboard/expense-category-chart").then(
      (mod) => mod.CategoryBreakdownChart
    ),
  {
    ssr: false,
    loading: ChartSkeleton,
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
      {isDesktop ? <SpendingChart data={dailyData} /> : <ChartSkeleton />}
      <div className="flex flex-col gap-6">
        {isDesktop ? <CategoryBreakdownChart data={categoryData} /> : <ChartSkeleton />}
        {sidebar}
      </div>
    </div>
  );
}
