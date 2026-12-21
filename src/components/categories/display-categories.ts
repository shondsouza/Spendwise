import type { Category } from "@/types";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/constants/config";
import { buildCategoryAliasMap, getCategoryAliases } from "@/lib/utils/category-aliases";

export interface DisplayCategory {
  id: string;
  routeId: string;
  name: string;
  type: "expense" | "income" | "both";
  emoji: string;
  color: string;
  isCustom: boolean;
  defaultKey?: string;
}

/**
 * Cards for the Categories page: defaults (with the user's overrides applied)
 * and custom categories, keeping only those with at least one transaction.
 */
export function buildDisplayCategories(
  customCategories: Category[],
  usedCategoryNames: string[]
): DisplayCategory[] {
  const usedNames = new Set(usedCategoryNames);
  const overrideFor = (defaultKey: string) =>
    customCategories.find((item) => item.default_key === defaultKey);
  // Renaming a default rewrites its transactions to the new name, so a default
  // counts as used when any alias (value, label or override name) appears.
  const aliasMap = buildCategoryAliasMap(
    customCategories.filter((item) => item.default_key && !item.is_deleted)
  );
  const isDefaultUsed = (value: string) =>
    getCategoryAliases(value, aliasMap).some((alias) => usedNames.has(alias));

  const defaults = (type: "expense" | "income", list: typeof EXPENSE_CATEGORIES | typeof INCOME_CATEGORIES) =>
    list
      .filter((cat) => {
        const override = overrideFor(`${type}:${cat.value}`);
        return isDefaultUsed(cat.value) && !override?.is_deleted;
      })
      .map((cat): DisplayCategory => {
        const defaultKey = `${type}:${cat.value}`;
        const override = overrideFor(defaultKey);
        return {
          id: `${type}-default-${cat.value}`,
          routeId: `default::${type}::${cat.value}`,
          name: override?.name ?? cat.label,
          type: override?.type ?? type,
          emoji: override?.emoji ?? cat.emoji,
          color: override?.color ?? cat.color,
          isCustom: false,
          defaultKey,
        };
      });

  return [
    ...defaults("expense", EXPENSE_CATEGORIES),
    ...defaults("income", INCOME_CATEGORIES),
    ...customCategories
      .filter((cat) => usedNames.has(cat.name) && !cat.default_key && !cat.is_deleted)
      .map((cat) => ({
        id: cat.id,
        routeId: `custom::${cat.id}`,
        name: cat.name,
        type: cat.type,
        emoji: cat.emoji,
        color: cat.color,
        isCustom: true,
      })),
  ];
}
