// ============================================================
// LOAN PAYMENT — how a payment changes a loan
// Pure logic shared by the addLoanPayment action and the payment dialog preview.
// ============================================================

import { isAfter, isBefore, parseISO } from 'date-fns';
import type { LoanStatus, UserLoan } from '@/types/loan.types';
import { getEducationLoanPhase } from './education-loan-calculator';
import { splitPayment } from './emi-calculator';

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface LoanPaymentEffect {
  principal: number;
  interest: number;
  /** Outstanding just before the payment */
  balanceBefore: number;
  /** Outstanding just after the payment */
  balanceAfter: number;
  isInMoratorium: boolean;
  /** Columns to write to user_loans */
  loanUpdate: {
    current_outstanding: number;
    outstanding_as_of_date: string | null;
    total_interest_paid: number;
    total_principal_paid: number;
    status: LoanStatus;
  };
}

export function isEducationLoan(loan: Pick<UserLoan, 'interest_type' | 'loan_type'>): boolean {
  return loan.interest_type === 'hybrid' || loan.loan_type === 'education';
}

/** Principal released by `date`: the tranches dated on/before it, else the whole principal. */
function principalDisbursedBy(loan: UserLoan, date: Date): number {
  const tranches = loan.disbursements ?? [];
  if (tranches.length === 0) return Number(loan.original_principal);
  return tranches
    .filter((d) => !isAfter(parseISO(d.date), date))
    .reduce((sum, d) => sum + Number(d.amount), 0);
}

/**
 * Splits a payment into principal and interest and works out the loan's new state.
 *
 * Education / hybrid loans:
 *   - During the moratorium the payment clears the SI accrued to date first and
 *     the rest goes to principal. The resulting balance is stored as a dated
 *     snapshot, so the SI projection continues from it (on principal only).
 *   - After the moratorium the balance is the moratorium-end balance (principal
 *     plus capitalised SI) less principal repaid; interest is one month of CI on it.
 * Other loans: one month of interest on the stored outstanding, rest to principal.
 */
export function computeLoanPayment(loan: UserLoan, amount: number, paymentDate: string): LoanPaymentEffect {
  const date = parseISO(paymentDate);
  const paidInterest = Number(loan.total_interest_paid ?? 0);
  const paidPrincipal = Number(loan.total_principal_paid ?? 0);
  const ciRate = Number(loan.ci_rate ?? loan.interest_rate ?? 0);

  const edu = isEducationLoan(loan);
  const isInMoratorium =
    edu && !!loan.moratorium_end_date && isBefore(date, parseISO(loan.moratorium_end_date));

  let balanceBefore: number;
  let principal: number;
  let interest: number;
  let asOfDate = loan.outstanding_as_of_date ?? null;

  if (!edu) {
    balanceBefore = Number(loan.current_outstanding ?? 0);
    ({ principal, interest } = splitPayment(amount, balanceBefore, ciRate, false));
  } else if (isInMoratorium) {
    balanceBefore = getEducationLoanPhase(loan, date).currentOutstanding;
    const principalOutstanding = Math.max(0, principalDisbursedBy(loan, date) - paidPrincipal);
    const unpaidInterest = Math.max(0, balanceBefore - principalOutstanding);
    interest = round2(Math.min(amount, unpaidInterest));
    principal = round2(amount - interest);
    // Re-anchor the balance at the payment date (never move an existing snapshot back)
    if (!asOfDate || !isBefore(date, parseISO(asOfDate))) asOfDate = paymentDate;
  } else {
    balanceBefore = getEducationLoanPhase(loan, date).currentOutstanding;
    ({ principal, interest } = splitPayment(amount, balanceBefore, ciRate, false));
    // A snapshot from before moratorium end is re-projected on every read; anchor
    // the new balance at the payment date so the SI is not added on top again.
    if (asOfDate && loan.moratorium_end_date && isBefore(parseISO(asOfDate), parseISO(loan.moratorium_end_date))) {
      asOfDate = paymentDate;
    }
  }

  const balanceAfter = round2(Math.max(0, balanceBefore - (isInMoratorium ? amount : principal)));

  return {
    principal,
    interest,
    balanceBefore,
    balanceAfter,
    isInMoratorium,
    loanUpdate: {
      current_outstanding: balanceAfter,
      outstanding_as_of_date: asOfDate,
      total_interest_paid: round2(paidInterest + interest),
      total_principal_paid: round2(paidPrincipal + principal),
      status: balanceAfter <= 0 ? 'closed' : 'active',
    },
  };
}

/** The Expenses row that mirrors a loan payment (for budgets and spending totals). */
export function buildLoanPaymentExpense(p: {
  userId: string;
  loanName: string;
  amount: number;
  date: string;
  paymentId: string;
}) {
  return {
    user_id: p.userId,
    title: `Loan Payment: ${p.loanName}`,
    amount: p.amount,
    category: 'Debt Repayment',
    date: p.date,
    // Must match the expenses.payment_method CHECK constraint
    payment_method: 'Bank Transfer' as const,
    notes: loanPaymentExpenseNote(p.paymentId),
  };
}

/** Marker stored in the synced expense's notes, used to find it again. */
export function loanPaymentExpenseNote(paymentId: string): string {
  return `loan_payment_id:${paymentId}`;
}
