import { z } from "zod";
import { isIsoDate } from "@/lib/utils/ledger";

export const dateString = z.string().refine(isIsoDate, "Invalid date");

/** Largest value a NUMERIC(10,2) column (expenses, income, budgets) can hold. */
export const MAX_AMOUNT = 99_999_999.99;

export const amountSchema = z.coerce
  .number({ invalid_type_error: "Amount must be a number" })
  .positive("Amount must be positive")
  .max(MAX_AMOUNT, "Amount must be at most 99,999,999.99")
  .multipleOf(0.01, "Amount can have at most 2 decimal places");
