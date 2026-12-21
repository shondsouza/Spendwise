// ============================================================
// LOAN UPDATE — pure helpers for the Edit Loan flow
// ============================================================

import type { UserLoan } from '@/types/loan.types';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Optional (nullable) columns the Edit Loan dialog lets the user clear. */
export const CLEARABLE_LOAN_FIELDS = [
  'notes',
  'loan_end_date',
  'emi_start_date',
  'outstanding_as_of_date',
  'moratorium_course_start',
  'moratorium_course_end',
  'moratorium_end_date',
] as const;

const isClearable = (key: string) => (CLEARABLE_LOAN_FIELDS as readonly string[]).includes(key);

/**
 * Builds the FormData sent to updateLoan. Empty values are dropped, except for
 * clearable fields: those are sent as '' so the server can set them to NULL.
 */
export function toLoanFormData(values: Record<string, unknown>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined || v === null) continue;
    if (v === '' && !isClearable(k)) continue;
    fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  }
  return fd;
}

/** Turns '' into null for clearable fields (date columns reject ''). */
export function nullifyClearedFields(updates: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...updates };
  for (const key of CLEARABLE_LOAN_FIELDS) {
    if (out[key] === '') out[key] = null;
  }
  return out;
}

/**
 * Outstanding columns to write when an education/hybrid loan is edited.
 *
 *   A. A typed outstanding is a bank-statement figure → store it with its as-of date.
 *   B. Blank, and the stored balance is derived (no as-of date) → keep it, so
 *      recorded repayments are not wiped; only follow a change of principal.
 *   C. Blank, but a statement figure was stored → the user cleared it: go back
 *      to the derived balance (principal less principal repaid).
 */
export function resolveEducationOutstanding(
  existing: UserLoan,
  input: { current_outstanding?: number; outstanding_as_of_date?: string; original_principal?: number },
  today: string,
): Partial<Pick<UserLoan, 'current_outstanding' | 'outstanding_as_of_date' | 'accrued_interest'>> {
  const principal = Number(input.original_principal ?? existing.original_principal);

  if (input.current_outstanding !== undefined && input.current_outstanding > 0) {
    return {
      current_outstanding: input.current_outstanding,
      outstanding_as_of_date: input.outstanding_as_of_date || today,
      accrued_interest: Math.max(0, input.current_outstanding - principal),
    };
  }

  if (!existing.outstanding_as_of_date) {
    const delta = principal - Number(existing.original_principal);
    if (delta === 0) return {};
    return { current_outstanding: Math.max(0, round2(Number(existing.current_outstanding) + delta)) };
  }

  return {
    current_outstanding: Math.max(0, round2(principal - Number(existing.total_principal_paid ?? 0))),
    outstanding_as_of_date: null,
    accrued_interest: 0,
  };
}
