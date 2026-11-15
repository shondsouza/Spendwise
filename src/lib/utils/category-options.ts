import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/constants/config";
import type { Category } from "@/types";

export interface CategoryOption {
  /** Value stored on the transaction. */
  value: string;
  label: string;
  emoji: string;
  /** Other strings older records may have stored for this same category. */
  aliases: string[];
}

/**
 * One flat, alphabetical list of the categories a user can pick for a transaction:
 * built-in defaults (with the user's renames and removals applied) plus their own
 * custom categories. The catch-all "other" default always sorts last.
 */
export function buildCategoryOptions(
  type: "expense" | "income",
  saved: Category[]
): CategoryOption[] {
  const defaults = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const matchesType = (cat: Category) => cat.type === type || cat.type === "both";
  const options: CategoryOption[] = [];
  let catchAll: CategoryOption | null = null;

  for (const item of defaults) {
    const override = saved.find((cat) => cat.default_key === `${type}:${item.value}`);
    if (override && (override.is_deleted || !matchesType(override))) continue;

    const option: CategoryOption = override
      ? {
          // Renaming a default rewrites existing records to the new name, so store that.
          value: override.name,
          label: override.name,
          emoji: override.emoji || item.emoji,
          aliases: [item.value, item.label],
        }
      : { value: item.value, label: item.label, emoji: item.emoji, aliases: [item.label] };

    if (item.value === "other") catchAll = option;
    else options.push(option);
  }

  const seen = new Set(
    [...options, ...(catchAll ? [catchAll] : [])].map((option) => option.label.toLowerCase())
  );
  for (const cat of saved) {
    if (cat.is_deleted || !matchesType(cat)) continue;
    // Overrides of this type's defaults were handled above.
    if (cat.default_key?.startsWith(`${type}:`)) continue;
    const key = cat.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({ value: cat.name, label: cat.name, emoji: cat.emoji, aliases: [] });
  }

  options.sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
  if (catchAll) options.push(catchAll);
  return options;
}

/**
 * Sorts categories A→Z by name (case-insensitive), keeping the catch-all "Other" last,
 * the same order the add-expense and add-income pickers use.
 */
export function sortCategoriesByName<T>(
  items: readonly T[],
  getName: (item: T) => string,
  isCatchAll: (item: T) => boolean = (item) => getName(item).toLowerCase() === "other"
): T[] {
  return [...items].sort((a, b) => {
    const lastA = isCatchAll(a);
    const lastB = isCatchAll(b);
    if (lastA !== lastB) return lastA ? 1 : -1;
    return getName(a).localeCompare(getName(b), undefined, { sensitivity: "base" });
  });
}

/** Maps a stored category (which may be an old value or label) onto its option's value. */
export function resolveCategoryValue(options: CategoryOption[], stored: string): string {
  if (!stored || options.some((option) => option.value === stored)) return stored;
  return options.find((option) => option.aliases.includes(stored))?.value ?? stored;
}
