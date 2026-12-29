import { deleteMoneyTaken, getMoneyTaken } from "@/app/actions/money.actions";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";
import {
  addExpense,
  updateExpense,
  getExpensePeriodSummary,
  getExpenses,
} from "@/app/actions/expense.actions";
import { addIncome, deleteIncome } from "@/app/actions/income.actions";

const db = vi.hoisted(() => ({
  from: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  insert: vi.fn().mockReturnThis(),
  update: vi.fn().mockReturnThis(),
  delete: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  range: vi.fn(),
  single: vi.fn(),
  auth: { getUser: vi.fn() },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: () => ({}) }));
vi.mock("@supabase/ssr", () => ({ createServerClient: () => db }));
vi.mock("./fallback-client", () => ({ hasSupabaseConfig: () => true }));
vi.mock("react", () => ({ cache: (fn: unknown) => fn }));

function form() {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    title: "Coffee",
    category: "Food",
    date: "2024-02-29",
    amount: "1.25",
    payment_method: "Cash",
    user_id: "other",
    source: "Gift",
  }))
    data.set(key, value);
  return data;
}

describe("ledger server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.auth.getUser.mockResolvedValue({ data: { user: { id: "owner" } } });
    db.single.mockResolvedValue({ data: { id: "row" }, error: null });
  });

  it.each([null, { id: "guest", is_anonymous: true }])(
    "rejects unregistered users before querying",
    async (user) => {
      db.auth.getUser.mockResolvedValueOnce({ data: { user } });
      expect(await addIncome(form())).toMatchObject({ error: "Unauthorized" });
      expect(db.from).not.toHaveBeenCalled();
    }
  );

  it("uses the expense schema and verified owner, then refreshes budgets", async () => {
    await addExpense(form());
    expect(db.from).toHaveBeenCalledWith("expenses");
    expect(db.insert).toHaveBeenCalledWith({
      title: "Coffee",
      category: "Food",
      date: "2024-02-29",
      amount: 1.25,
      payment_method: "Cash",
      notes: "",
      user_id: "owner",
    });
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/budgets");
  });

  it("keeps income fields separate and skips budget refresh", async () => {
    await addIncome(form());
    expect(db.from).toHaveBeenCalledWith("income");
    expect(db.insert.mock.calls[0][0]).toMatchObject({ source: "Gift", user_id: "owner" });
    expect(db.insert.mock.calls[0][0]).not.toHaveProperty("payment_method");
    expect(revalidatePath).not.toHaveBeenCalledWith("/dashboard/budgets");
  });

  it("scopes edits and deletes by record and owner", async () => {
    await updateExpense("one", form());
    await deleteIncome("two");
    expect(db.eq.mock.calls).toEqual([
      ["id", "one"],
      ["user_id", "owner"],
      ["id", "two"],
      ["user_id", "owner"],
    ]);
    expect(db.update.mock.calls[0][0]).not.toHaveProperty("user_id");
  });

  it("never inserts for a missing edit ID", async () => {
    expect((await updateExpense("", form())).error).toBeTruthy();
    expect(db.from).not.toHaveBeenCalled();
  });

  it("reports database failures without invalidating pages", async () => {
    db.single.mockResolvedValueOnce({ error: { message: "failed" } });
    expect(await addExpense(form())).toEqual({ data: null, error: "failed" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("filters payment method and uses deterministic capped pages", async () => {
    db.range.mockResolvedValueOnce({ data: [], count: 0 });
    await getExpenses(300, 10, { paymentMethod: "Cash" });
    expect(db.eq.mock.calls).toEqual([
      ["user_id", "owner"],
      ["payment_method", "Cash"],
    ]);
    expect(db.order.mock.calls.map(([key]) => key)).toEqual(["date", "created_at", "id"]);
    expect(db.range).toHaveBeenCalledWith(10, 109);
  });

  it("rejects inverted periods before querying", async () => {
    expect((await getExpensePeriodSummary("2026-03-02", "2026-03-01")).error).toBeTruthy();
    expect(db.from).not.toHaveBeenCalled();
  });

  it("refreshes the borrowed page after deleting a borrowing", async () => {
    await deleteMoneyTaken("one");
    expect(db.from).toHaveBeenCalledWith("money_taken");
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard/borrowed");
  });

  it("breaks same-day ties when loading borrowed money", async () => {
    db.range.mockResolvedValueOnce({ data: [], count: 0 });
    await getMoneyTaken(200, -1);
    expect(db.order.mock.calls.map(([key]) => key)).toEqual(["taken_date", "id"]);
    expect(db.range).toHaveBeenCalledWith(0, 99);
  });

  it("rejects a failed auth check even when the response contains a user", async () => {
    db.auth.getUser.mockResolvedValueOnce({
      data: { user: { id: "owner" } },
      error: { message: "expired" },
    });
    expect((await getExpenses()).error).toBe("Unauthorized");
    expect(db.from).not.toHaveBeenCalled();
  });
});
