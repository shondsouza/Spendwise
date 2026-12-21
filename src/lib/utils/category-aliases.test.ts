import { describe, expect, it } from "vitest";
import {
  buildCategoryAliasMap,
  getBudgetCategoryKey,
  getCanonicalCategory,
  getCategoryRenames,
} from "./category-aliases";

describe("getCategoryRenames (#19)", () => {
  it("#19: a custom category rename also rewrites its budgets", () => {
    expect(getCategoryRenames(["Coffee"], "Cafe", ["expenses", "income", "budgets"])).toEqual([
      { table: "expenses", from: "Coffee", to: "Cafe" },
      { table: "income", from: "Coffee", to: "Cafe" },
      { table: "budgets", from: "Coffee", to: "Cafe" },
    ]);
  });

  it("#19: unchanged, empty and duplicate names produce no updates", () => {
    expect(getCategoryRenames(["Coffee"], "Coffee", ["budgets"])).toEqual([]);
    expect(getCategoryRenames(["food", "Food", "food", null, undefined, ""], "Meals", ["expenses"])).toEqual([
      { table: "expenses", from: "food", to: "Meals" },
      { table: "expenses", from: "Food", to: "Meals" },
    ]);
  });

  it("#19: after the rename, the budget key matches the renamed category's spending", () => {
    const [budgetRename] = getCategoryRenames([getBudgetCategoryKey("Coffee")], "Cafe", ["budgets"]);
    const aliasMap = buildCategoryAliasMap([{ name: "Cafe" }]);
    expect(getCanonicalCategory(budgetRename.to, aliasMap)).toBe(getCanonicalCategory("Cafe", aliasMap));
  });
});
