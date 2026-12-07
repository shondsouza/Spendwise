import { describe, expect, it } from "vitest";
import type { Category } from "@/types";
import { buildDisplayCategories } from "./display-categories";

function category(overrides: Partial<Category>): Category {
  return {
    id: "id",
    user_id: "user-1",
    name: "Name",
    type: "expense",
    emoji: "📁",
    color: "#6e6e73",
    created_at: "2026-01-01T00:00:00Z",
    default_key: null,
    is_deleted: false,
    ...overrides,
  };
}

const names = (list: ReturnType<typeof buildDisplayCategories>) => list.map((item) => item.name);

describe("buildDisplayCategories (#20)", () => {
  it("#20: a renamed default category stays listed under its new name", () => {
    const meals = category({ id: "o1", name: "Meals", default_key: "expense:food" });
    // updateDefaultCategory rewrote every "food"/"Food" expense to "Meals".
    const list = buildDisplayCategories([meals], ["Meals"]);
    const food = list.find((item) => item.defaultKey === "expense:food");
    expect(food).toMatchObject({ name: "Meals", routeId: "default::expense::food", isCustom: false });
  });

  it("#20: an unrenamed default is listed when used by value or label", () => {
    expect(names(buildDisplayCategories([], ["food"]))).toEqual(["Food"]);
    expect(names(buildDisplayCategories([], ["Food"]))).toEqual(["Food"]);
  });

  it("#20: unused and deleted defaults stay hidden", () => {
    expect(buildDisplayCategories([], [])).toEqual([]);
    const deleted = category({ id: "o2", name: "Deleted Food", default_key: "expense:food", is_deleted: true });
    expect(buildDisplayCategories([deleted], ["Food"])).toEqual([]);
  });

  it("#20: custom categories are listed only when used", () => {
    const coffee = category({ id: "c1", name: "Coffee" });
    const tea = category({ id: "c2", name: "Tea" });
    const list = buildDisplayCategories([coffee, tea], ["Coffee"]);
    expect(list).toEqual([
      expect.objectContaining({ id: "c1", routeId: "custom::c1", name: "Coffee", isCustom: true }),
    ]);
  });
});
