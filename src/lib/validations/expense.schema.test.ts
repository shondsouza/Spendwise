import { describe, expect, it } from "vitest";
import { budgetSchema, expenseSchema, incomeSchema } from "./expense.schema";

const expense = {
  title: "Coffee",
  category: "Food",
  date: "2026-03-01",
  payment_method: "Cash",
  notes: "",
};
const income = { title: "Salary", category: "Salary", date: "2026-03-01", source: "", notes: "" };
const budget = { category: "Food", amount: "5000" };

const cases = [
  ["expenseSchema", expenseSchema, expense],
  ["incomeSchema", incomeSchema, income],
  ["budgetSchema", budgetSchema, budget],
] as const;

describe.each(cases)("%s amount", (_name, schema, base) => {
  it("#36: rejects amounts above NUMERIC(10,2) with a friendly message", () => {
    const result = schema.safeParse({ ...base, amount: "1000000000" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0].message).toMatch(/at most/i);
    }
  });

  it("#36: accepts the largest NUMERIC(10,2) value", () => {
    expect(schema.safeParse({ ...base, amount: "99999999.99" }).success).toBe(true);
  });

  it("#36: rejects more than 2 decimal places", () => {
    expect(schema.safeParse({ ...base, amount: "10.005" }).success).toBe(false);
  });

  it("#36: accepts ordinary 2-decimal amounts", () => {
    for (const amount of ["0.01", "0.07", "19.99", "1234.56"]) {
      expect(schema.safeParse({ ...base, amount }).success).toBe(true);
    }
  });
});
