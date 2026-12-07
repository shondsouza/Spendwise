import { describe, expect, it } from "vitest";
import {
  attachGivenRepayments,
  attachTakenRepayments,
  exceedsRemaining,
  givenRemaining,
  sumAmounts,
  takenRemaining,
} from "./balance";
import type { GivenRepayment, MoneyGiven, MoneyTaken, TakenRepayment } from "@/types/money.types";

describe("exceedsRemaining", () => {
  it("#23 allows repaying exactly the remaining amount despite float error", () => {
    // 100.10 - 50.10 is 49.99999999999999 in floating point
    const remaining = givenRemaining(100.1, [{ amount: 50.1 }]);
    expect(exceedsRemaining(50, remaining)).toBe(false);
  });

  it("#23 allows repaying the exact remaining amount after several repayments", () => {
    const remaining = givenRemaining("0.3", [{ amount: "0.1" }, { amount: "0.1" }]);
    expect(exceedsRemaining(0.1, remaining)).toBe(false);
  });

  it("#23 still rejects paying one paisa more than remaining", () => {
    const remaining = givenRemaining(100.1, [{ amount: 50.1 }]);
    expect(exceedsRemaining(50.01, remaining)).toBe(true);
  });

  it("#23 sums NUMERIC strings returned by Supabase", () => {
    expect(sumAmounts([{ amount: "10.10" }, { amount: "20.20" }])).toBeCloseTo(30.3, 10);
    expect(sumAmounts(null)).toBe(0);
  });
});

describe("takenRemaining", () => {
  const base: MoneyTaken = {
    id: "t",
    user_id: "u",
    person_name: "R",
    amount: 10000,
    taken_date: "2020-01-01",
    reason: null,
    due_date: null,
    status: "Pending",
    created_at: "2020-01-01T00:00:00Z",
  };

  it("#16 includes interest accrued up to today", () => {
    const entry: MoneyTaken = {
      ...base,
      has_interest: true,
      simple_interest_rate: 10,
      simple_interest_years: 1,
      compound_interest_rate: 12,
      compounding_frequency: 12,
      total_tenure_years: 3,
    };
    const remaining = takenRemaining(entry, [], new Date("2021-01-01"));
    expect(remaining).toBeCloseTo(11000, 2);
    // the borrower can record repaying the interest, not just the principal
    expect(exceedsRemaining(11000, remaining)).toBe(false);
  });

  it("#16 is principal minus repayments when there is no interest", () => {
    const remaining = takenRemaining(
      base,
      [
        {
          id: "p",
          taken_id: "t",
          user_id: "u",
          amount: 2500,
          paid_date: "2020-02-01",
          note: null,
          created_at: "2020-02-01",
        },
      ],
      new Date("2021-01-01")
    );
    expect(remaining).toBe(7500);
  });
});

function givenRepayment(id: string, amount: number, received_date: string): GivenRepayment {
  return { id, given_id: "g", user_id: "u", amount, received_date, note: null, created_at: received_date };
}

function takenRepayment(id: string, amount: number, paid_date: string): TakenRepayment {
  return { id, taken_id: "t", user_id: "u", amount, paid_date, note: null, created_at: paid_date };
}

describe("attachGivenRepayments", () => {
  const entry: MoneyGiven = {
    id: "g",
    user_id: "u",
    person_name: "A",
    amount: 1000,
    given_date: "2026-01-01",
    reason: null,
    expected_return: null,
    status: "Returned",
    created_at: "2026-01-01",
  };
  const given_repayments = [
    givenRepayment("r1", 400, "2026-02-01"),
    givenRepayment("r2", 600, "2026-03-01"),
  ];

  it("#15 knows a fully repaid entry has nothing remaining without expanding it", () => {
    const result = attachGivenRepayments({ ...entry, given_repayments });
    expect(result.remaining).toBe(0);
    expect(result.total_returned).toBe(1000);
    expect(result.repayments).toHaveLength(2);
  });

  it("#15 lists repayments newest first and drops the embedded key", () => {
    const result = attachGivenRepayments({ ...entry, given_repayments });
    expect(result.repayments?.map((r) => r.id)).toEqual(["r2", "r1"]);
    expect("given_repayments" in result).toBe(false);
  });

  it("#15 treats a missing embed as no repayments", () => {
    const result = attachGivenRepayments({ ...entry, given_repayments: null });
    expect(result.remaining).toBe(1000);
    expect(result.repayments).toEqual([]);
  });
});

describe("attachTakenRepayments", () => {
  it("#15 attaches repayments and the total paid to a borrowed entry", () => {
    const result = attachTakenRepayments({
      id: "t",
      user_id: "u",
      person_name: "R",
      amount: 500,
      taken_date: "2026-01-01",
      reason: null,
      due_date: null,
      status: "Partially Repaid",
      created_at: "2026-01-01",
      taken_repayments: [takenRepayment("p1", 100.1, "2026-02-01"), takenRepayment("p2", 50, "2026-03-01")],
    });
    expect(result.repayments?.map((r) => r.id)).toEqual(["p2", "p1"]);
    expect(result.total_paid).toBe(150.1);
    expect(takenRemaining(result, result.repayments ?? [], new Date("2026-04-01"))).toBe(349.9);
  });
});
