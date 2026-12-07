import { calculateLoanBalance } from "@/lib/utils/loan-interest";
import type { GivenRepayment, MoneyGiven, MoneyTaken, TakenRepayment } from "@/types/money.types";

type Amount = { amount: number | string };

/** Amounts are NUMERIC(10,2): compare and subtract them in whole paise/cents. */
export function toCents(amount: number | string): number {
  return Math.round(Number(amount) * 100);
}

export function sumAmounts(rows: Amount[] | null | undefined): number {
  return (rows ?? []).reduce((sum, row) => sum + toCents(row.amount), 0) / 100;
}

/** Principal still owed on a lent entry. */
export function givenRemaining(amount: number | string, repayments: Amount[] | null | undefined) {
  return (toCents(amount) - toCents(sumAmounts(repayments))) / 100;
}

/** Outstanding on a borrowed entry, including interest accrued up to `asOf`. */
export function takenRemaining(entry: MoneyTaken, repayments: TakenRepayment[], asOf?: Date) {
  return calculateLoanBalance(entry, repayments, asOf).outstanding;
}

/** True if paying `amount` would take the balance below zero. */
export function exceedsRemaining(amount: number, remaining: number) {
  return toCents(amount) > toCents(remaining);
}

export type GivenRow = MoneyGiven & { given_repayments?: GivenRepayment[] | null };
export type TakenRow = MoneyTaken & { taken_repayments?: TakenRepayment[] | null };

/** Turns a `money_given` row with embedded `given_repayments` into an entry with its totals. */
export function attachGivenRepayments({ given_repayments, ...entry }: GivenRow): MoneyGiven {
  const repayments = [...(given_repayments ?? [])].sort((a, b) =>
    b.received_date.localeCompare(a.received_date)
  );
  return {
    ...entry,
    repayments,
    total_returned: sumAmounts(repayments),
    remaining: givenRemaining(entry.amount, repayments),
  };
}

/**
 * Turns a `money_taken` row with embedded `taken_repayments` into an entry with its repayments.
 * The remaining balance depends on the date (interest), so callers use `takenRemaining`.
 */
export function attachTakenRepayments({ taken_repayments, ...entry }: TakenRow): MoneyTaken {
  const repayments = [...(taken_repayments ?? [])].sort((a, b) =>
    b.paid_date.localeCompare(a.paid_date)
  );
  return { ...entry, repayments, total_paid: sumAmounts(repayments) };
}
