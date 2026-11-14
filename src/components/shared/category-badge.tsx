"use client";

import React, { useState, useEffect } from "react";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/constants/config";
import { cn } from "@/lib/utils/cn";
import { createClient } from "@/lib/supabase/client";
import { Category } from "@/types";

interface CategoryBadgeProps {
  category: string;
  type?: "expense" | "income";
  showIcon?: boolean;
}

// Every badge on a page needs the same list, so share one in-flight request
// instead of having each badge fetch it. Refreshed after a short TTL so
// renames made elsewhere still show up.
const CACHE_TTL_MS = 30_000;
let cachedCategories: { promise: Promise<Category[]>; at: number } | null = null;

function loadCustomCategories(): Promise<Category[]> {
  if (cachedCategories && Date.now() - cachedCategories.at < CACHE_TTL_MS) {
    return cachedCategories.promise;
  }

  const promise = (async () => {
    const supabase = createClient();
    // getSession reads the local session; no extra auth round-trip per load.
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    if (!userId) return [];

    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .eq("user_id", userId);
    if (error) throw error;
    return (data as Category[]) || [];
  })();

  cachedCategories = { promise, at: Date.now() };
  // Don't keep a failed request cached.
  promise.catch(() => {
    if (cachedCategories?.promise === promise) cachedCategories = null;
  });
  return promise;
}

export function CategoryBadge({ category, type = "expense", showIcon = true }: CategoryBadgeProps) {
  const [customCategories, setCustomCategories] = useState<Category[]>([]);

  useEffect(() => {
    let active = true;
    loadCustomCategories()
      .then((categories) => {
        if (active) setCustomCategories(categories);
      })
      .catch((error) => {
        console.error("Error fetching custom categories:", error);
      });
    return () => {
      active = false;
    };
  }, []);

  // Check default categories first
  const defaultCategories = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const defaultCategory = defaultCategories.find((c) => c.value === category);

  // Then check custom categories
  const customCategory = customCategories.find((c) => c.name === category);

  const categoryData = defaultCategory || customCategory;

  if (!categoryData) {
    return <span className="text-[13px] text-[var(--text-secondary)]">{category}</span>;
  }

  const label = "label" in categoryData ? categoryData.label : categoryData.name;
  const emoji = "emoji" in categoryData ? categoryData.emoji : "📁";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-[13px] font-medium text-[var(--text-primary)]"
      )}
    >
      {showIcon && <span className="text-base leading-none">{emoji}</span>}
      {label}
    </span>
  );
}
