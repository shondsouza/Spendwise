import { expect, it } from "vitest";
import { createLoanSchemaBase, updateLoanSchema } from "./loan.schema";
import { dateString } from "./fields";

const id = "9a34a508-7013-40c1-a3e0-a4b1e3441e90";
const loan = {
  loan_name: "Home",
  lender_name: "Bank",
  loan_type: "home",
  original_principal: 100,
  interest_type: "simple",
  interest_rate: 4,
  loan_start_date: "2024-02-29",
};

it.each(["2025-02-29", "2026-04-31", "2026-2-1", "2026-01-01T00:00:00Z"])(
  "rejects invalid calendar input %s",
  (value) => {
    expect(dateString.safeParse(value).success).toBe(false);
  }
);

it("distinguishes omitted loan edits from explicitly clearing disbursements", () => {
  expect(createLoanSchemaBase.parse(loan).disbursements).toEqual([]);
  expect(updateLoanSchema.parse({ id })).not.toHaveProperty("disbursements");
  expect(updateLoanSchema.parse({ id, disbursements: "[]" }).disbursements).toEqual([]);
});

it("decodes and validates form data on both create and edit", () => {
  const entries = [{ date: "2024-02-29", amount: 12 }];
  const disbursements = JSON.stringify(entries);
  expect(createLoanSchemaBase.parse({ ...loan, disbursements }).disbursements).toEqual(entries);
  expect(updateLoanSchema.parse({ id, disbursements }).disbursements).toEqual(entries);
});

it.each(["[broken", "null", "{}", '[{"date":"2025-02-29","amount":1}]'])(
  "rejects corrupt disbursements %s",
  (disbursements) => {
    expect(updateLoanSchema.safeParse({ id, disbursements }).success).toBe(false);
    expect(createLoanSchemaBase.safeParse({ ...loan, disbursements }).success).toBe(false);
  }
);
