import { describe, expect, it } from "vitest";
import {
  addGivenRepaymentSchema,
  addMoneyGivenSchema,
  addMoneyTakenSchema,
  addTakenRepaymentSchema,
} from "./money.schema";

const UUID = "123e4567-e89b-12d3-a456-426614174000";

const given = {
  person_name: "Asha",
  amount: "1000",
  given_date: "2026-01-01",
  reason: "",
};

const taken = {
  person_name: "Ravi",
  amount: "1000",
  taken_date: "2026-01-01",
  reason: "",
};

const interest = {
  has_interest: "on",
  simple_interest_rate: "10",
  simple_interest_years: "1",
  compound_interest_rate: "12",
  compounding_frequency: "12",
  total_tenure_years: "3",
};

describe("money schemas: optional dates", () => {
  it("#9 turns a blank expected_return into null instead of an empty string", () => {
    const parsed = addMoneyGivenSchema.parse({ ...given, expected_return: "" });
    expect(parsed.expected_return).toBeNull();
  });

  it("#9 turns a missing expected_return into null", () => {
    const parsed = addMoneyGivenSchema.parse(given);
    expect(parsed.expected_return).toBeNull();
  });

  it("#9 keeps a filled-in expected_return", () => {
    const parsed = addMoneyGivenSchema.parse({ ...given, expected_return: "2026-06-01" });
    expect(parsed.expected_return).toBe("2026-06-01");
  });

  it("#9 rejects an invalid expected_return", () => {
    const result = addMoneyGivenSchema.safeParse({ ...given, expected_return: "not-a-date" });
    expect(result.success).toBe(false);
  });

  it("#9 turns a blank due_date into null", () => {
    const parsed = addMoneyTakenSchema.parse({ ...taken, due_date: "" });
    expect(parsed.due_date).toBeNull();
  });

  it("#9 keeps a filled-in due_date", () => {
    const parsed = addMoneyTakenSchema.parse({ ...taken, due_date: "2026-06-01" });
    expect(parsed.due_date).toBe("2026-06-01");
  });
});

describe("money schemas: input bounds", () => {
  it("#36 rejects amounts above NUMERIC(10,2) with a friendly message", () => {
    const result = addMoneyGivenSchema.safeParse({ ...given, amount: "1000000000" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.errors[0].message).toMatch(/at most/i);
  });

  it("#36 accepts the largest amount NUMERIC(10,2) can hold", () => {
    expect(addMoneyGivenSchema.safeParse({ ...given, amount: "99999999.99" }).success).toBe(true);
    expect(addMoneyTakenSchema.safeParse({ ...taken, amount: "99999999.99" }).success).toBe(true);
  });

  it("#36 rejects amounts with more than 2 decimal places", () => {
    expect(addMoneyGivenSchema.safeParse({ ...given, amount: "10.005" }).success).toBe(false);
  });

  it("#36 accepts ordinary 2-decimal amounts", () => {
    for (const amount of ["0.01", "0.07", "100.10", "50.1", "1234.56", "99999999.99"]) {
      expect(addMoneyGivenSchema.safeParse({ ...given, amount }).success, amount).toBe(true);
    }
  });

  it("#36 bounds the borrowed amount", () => {
    expect(addMoneyTakenSchema.safeParse({ ...taken, amount: "1000000000" }).success).toBe(false);
  });

  it("#36 bounds repayment amounts", () => {
    const givenRepayment = addGivenRepaymentSchema.safeParse({
      given_id: UUID,
      amount: "1000000000",
      received_date: "2026-01-01",
    });
    const takenRepayment = addTakenRepaymentSchema.safeParse({
      taken_id: UUID,
      amount: "1000000000",
      paid_date: "2026-01-01",
    });
    expect(givenRepayment.success).toBe(false);
    expect(takenRepayment.success).toBe(false);
  });

  it("#36 accepts whole-number interest years and frequency", () => {
    expect(addMoneyTakenSchema.safeParse({ ...taken, ...interest }).success).toBe(true);
  });

  it("#36 rejects fractional simple interest years", () => {
    const result = addMoneyTakenSchema.safeParse({
      ...taken,
      ...interest,
      simple_interest_years: "1.5",
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.errors[0].message).toMatch(/whole number/i);
  });

  it("#36 rejects fractional total tenure years", () => {
    const result = addMoneyTakenSchema.safeParse({ ...taken, ...interest, total_tenure_years: "3.5" });
    expect(result.success).toBe(false);
  });

  it("#36 rejects a fractional compounding frequency", () => {
    const result = addMoneyTakenSchema.safeParse({
      ...taken,
      ...interest,
      compounding_frequency: "2.5",
    });
    expect(result.success).toBe(false);
  });
});

it.each(["-1", "Infinity"])("rejects invalid borrowing rates of %s", (rate) => {
  const input = { ...taken, ...interest };
  expect(addMoneyTakenSchema.safeParse({ ...input, simple_interest_rate: rate }).success).toBe(false);
  expect(addMoneyTakenSchema.safeParse({ ...input, compound_interest_rate: rate }).success).toBe(false);
});
