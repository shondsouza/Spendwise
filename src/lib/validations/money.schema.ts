import { z } from "zod";

import { amountSchema, dateString } from "./fields";
export { MAX_AMOUNT as MAX_MONEY_AMOUNT } from "./fields";

const optionalDateSchema = dateString
  .or(z.literal(""))
  .optional()
  .transform((value) => value || null);

// Integer columns (years, compounding periods per year).
const wholeNumber = (label: string, max: number) =>
  z.coerce
    .number()
    .int(`${label} must be a whole number`)
    .min(0, `${label} cannot be negative`)
    .max(max, `${label} must be at most ${max}`)
    .optional();

export const addMoneyGivenSchema = z.object({
  person_name: z.string().trim().min(1, "Name is required").max(80, "Name too long"),
  amount: amountSchema,
  given_date: dateString,
  reason: z.string().max(200, "Reason too long").optional().default(""),
  expected_return: optionalDateSchema,
});

export type AddMoneyGivenFormData = z.infer<typeof addMoneyGivenSchema>;

export const addGivenRepaymentSchema = z.object({
  given_id: z.string().uuid("Invalid ID"),
  amount: amountSchema,
  received_date: dateString,
  note: z.string().max(200, "Note too long").optional().default(""),
});

export type AddGivenRepaymentFormData = z.infer<typeof addGivenRepaymentSchema>;

export const addMoneyTakenSchema = z
  .object({
    person_name: z.string().trim().min(1, "Name is required").max(80, "Name too long"),
    amount: amountSchema,
    taken_date: dateString,
    reason: z.string().max(200, "Reason too long").optional().default(""),
    due_date: optionalDateSchema,
    has_interest: z.preprocess((v) => v === "on", z.boolean().default(false)),
    simple_interest_rate: z.coerce.number().finite().nonnegative().optional(),
    simple_interest_years: wholeNumber("Simple interest years", 100),
    compound_interest_rate: z.coerce.number().finite().nonnegative().optional(),
    compounding_frequency: wholeNumber("Compounding frequency", 365),
    total_tenure_years: wholeNumber("Total tenure", 100),
  })
  .superRefine((data, ctx) => {
    if (data.has_interest) {
      if (!data.simple_interest_rate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["simple_interest_rate"],
          message: "Simple interest rate is required",
        });
      }
      if (!data.simple_interest_years) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["simple_interest_years"],
          message: "Simple interest years is required",
        });
      }
      if (!data.compound_interest_rate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["compound_interest_rate"],
          message: "Compound interest rate is required",
        });
      }
      if (!data.compounding_frequency) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["compounding_frequency"],
          message: "Compounding frequency is required",
        });
      }
      if (!data.total_tenure_years) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["total_tenure_years"],
          message: "Total tenure is required",
        });
      }
      if (
        data.simple_interest_years &&
        data.total_tenure_years &&
        data.total_tenure_years <= data.simple_interest_years
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["total_tenure_years"],
          message: "Total tenure must be greater than simple interest years",
        });
      }
    }
  });

export type AddMoneyTakenFormData = z.infer<typeof addMoneyTakenSchema>;

export const addTakenRepaymentSchema = z.object({
  taken_id: z.string().uuid("Invalid ID"),
  amount: amountSchema,
  paid_date: dateString,
  note: z.string().max(200, "Note too long").optional().default(""),
});

export type AddTakenRepaymentFormData = z.infer<typeof addTakenRepaymentSchema>;
