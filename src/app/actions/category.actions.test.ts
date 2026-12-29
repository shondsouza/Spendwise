import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFakeSupabase,
  formData,
  type FakeResult,
  type RecordedCall,
} from "./fake-supabase.test-helper";

let fake = createFakeSupabase({});

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/supabase/server", () => ({
  getActionContext: async () => ({
    supabase: fake.client,
    user: (await fake.client.auth.getUser()).data.user,
  }),
}));

const { updateCategory, updateDefaultCategory, getUsedCategoryNames } = await import("./category.actions");

const COFFEE = { id: "cat-1", name: "Coffee", type: "expense", emoji: "☕", color: "#6e6e73" };
const renameForm = (name: string) =>
  formData({ name, type: "expense", emoji: "☕", color: "#6e6e73" });

function renamesOf(calls: RecordedCall[]) {
  return calls
    .filter((call) => call.op === "update" && call.table !== "categories")
    .map((call) => ({
      table: call.table,
      to: (call.values as { category: string }).category,
      from: call.filters.find(([, column]) => column === "category")?.[2],
    }));
}

describe("updateCategory rename (#19)", () => {
  beforeEach(() => {
    fake = createFakeSupabase({
      respond: (call): FakeResult | undefined =>
        call.table === "categories" ? { data: COFFEE, error: null } : undefined,
    });
  });

  it("#19: renaming a custom category moves its budgets to the new name", async () => {
    const result = await updateCategory("cat-1", renameForm("Cafe"));
    expect(result.error).toBeNull();
    expect(renamesOf(fake.calls)).toEqual(
      expect.arrayContaining([
        { table: "expenses", from: "Coffee", to: "Cafe" },
        { table: "income", from: "Coffee", to: "Cafe" },
        { table: "budgets", from: "Coffee", to: "Cafe" },
      ])
    );
  });

  it("#19: every rename is scoped to the signed-in user", async () => {
    await updateCategory("cat-1", renameForm("Cafe"));
    for (const call of fake.calls.filter((c) => c.op === "update")) {
      expect(call.filters).toContainEqual(["eq", "user_id", "user-1"]);
    }
  });

  it("#19: a failed follow-up update is reported instead of ignored", async () => {
    fake = createFakeSupabase({
      respond: (call) => {
        if (call.table === "categories") return { data: COFFEE, error: null };
        if (call.table === "income") return { data: null, error: { message: "income locked" } };
        return undefined;
      },
    });
    const result = await updateCategory("cat-1", renameForm("Cafe"));
    expect(result.error).toContain("income locked");
  });

  it("#19: keeping the same name rewrites nothing", async () => {
    await updateCategory("cat-1", renameForm("Coffee"));
    expect(renamesOf(fake.calls)).toEqual([]);
  });
});

describe("updateDefaultCategory rename (#19)", () => {
  it("#19: renaming a renamed default again moves budgets set under the previous name", async () => {
    fake = createFakeSupabase({
      respond: (call) => {
        if (call.table !== "categories") return undefined;
        if (call.op === "select") return { data: { name: "Meals" }, error: null };
        return { data: { id: "cat-2", name: "Snacks" }, error: null };
      },
    });
    const result = await updateDefaultCategory(
      "expense:food",
      formData({ name: "Snacks", type: "expense", emoji: "🍔", color: "#ff9500" })
    );
    expect(result.error).toBeNull();
    const renames = renamesOf(fake.calls);
    expect(renames).toContainEqual({ table: "budgets", from: "Meals", to: "Snacks" });
    expect(renames).toEqual(
      expect.arrayContaining([
        { table: "expenses", from: "food", to: "Snacks" },
        { table: "expenses", from: "Meals", to: "Snacks" },
      ])
    );
  });

  it("#19: a failed transaction rename is reported", async () => {
    fake = createFakeSupabase({
      respond: (call) => {
        if (call.table === "categories") return { data: { name: "Meals" }, error: null };
        if (call.table === "expenses") return { data: null, error: { message: "expenses locked" } };
        return undefined;
      },
    });
    const result = await updateDefaultCategory(
      "expense:food",
      formData({ name: "Snacks", type: "expense", emoji: "🍔", color: "#ff9500" })
    );
    expect(result.error).toContain("expenses locked");
  });
});

describe("getUsedCategoryNames (#20)", () => {
  it("#20: finds categories used only in rows past the first 1000", async () => {
    // 1500 expenses: the 500 oldest are "food", the rest "Coffee".
    const expenses = Array.from({ length: 1500 }, (_, i) => ({ category: i < 500 ? "food" : "Coffee" }));
    fake = createFakeSupabase({
      respond: (call) => {
        const rows = call.table === "expenses" ? expenses : [];
        const [from, to] = call.range ?? [0, Number.POSITIVE_INFINITY];
        // PostgREST never returns more than max-rows (1000) rows.
        return { data: rows.slice(from, Math.min(to + 1, from + 1000)), error: null };
      },
    });
    const result = await getUsedCategoryNames();
    expect(result.error).toBeNull();
    expect([...result.data].sort()).toEqual(["Coffee", "food"]);
  });

  it("#20: reports a failed read", async () => {
    fake = createFakeSupabase({
      respond: (call) =>
        call.table === "income" ? { data: null, error: { message: "income down" } } : { data: [], error: null },
    });
    const result = await getUsedCategoryNames();
    expect(result).toEqual({ data: [], error: "income down" });
  });
});
