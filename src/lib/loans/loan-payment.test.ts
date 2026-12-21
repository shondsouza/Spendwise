import { describe, expect, it } from 'vitest';
import { parseISO } from 'date-fns';
import { expenseSchema } from '@/lib/validations/expense.schema';
import type { UserLoan } from '@/types/loan.types';
import { buildLoanPaymentExpense, computeLoanPayment } from './loan-payment';
import {
  calculateMoratoriumOutstanding,
  getEducationLoanPhase,
  outstandingAtMoratoriumEnd,
} from './education-loan-calculator';

function makeLoan(overrides: Partial<UserLoan> = {}): UserLoan {
  return {
    id: 'loan',
    user_id: 'user',
    loan_name: 'Education',
    lender_name: 'Bank',
    loan_type: 'education',
    original_principal: 500000,
    current_outstanding: 500000,
    outstanding_as_of_date: null,
    accrued_interest: 0,
    total_interest_paid: 0,
    total_principal_paid: 0,
    bank_emi_amount: null,
    interest_type: 'hybrid',
    interest_rate: 10,
    loan_start_date: '2024-01-01',
    loan_end_date: null,
    moratorium_course_start: '2024-01-01',
    moratorium_course_end: '2027-06-30',
    grace_period_months: 6,
    moratorium_si_rate: 10,
    moratorium_end_date: '2027-12-30',
    emi_start_date: '2028-01-15',
    emi_amount: null,
    loan_tenure_months: 120,
    ci_rate: 10,
    compounding_frequency: 'monthly',
    status: 'active',
    notes: null,
    disbursements: null,
    created_at: '',
    updated_at: '',
    ...overrides,
  };
}

describe('computeLoanPayment during moratorium', () => {
  it('#13 accounts for the whole payment: accrued interest first, then principal', () => {
    const loan = makeLoan();
    const date = '2025-01-01'; // ~1 year of SI ≈ 50,000 accrued
    const accrued = calculateMoratoriumOutstanding(500000, '2024-01-01', date, 10) - 500000;
    const r = computeLoanPayment(loan, 12000, date);
    expect(r.interest).toBe(12000);
    expect(r.principal).toBe(0);

    const big = computeLoanPayment(loan, accrued + 10000, date);
    expect(big.interest).toBeCloseTo(accrued, 2);
    expect(big.principal).toBeCloseTo(10000, 2);
    expect(big.interest + big.principal).toBeCloseTo(accrued + 10000, 2);
  });

  it('#13 a ₹10,000 payment is fully recorded, not capped at one month of interest', () => {
    const r = computeLoanPayment(makeLoan(), 10000, '2025-01-01');
    expect(r.interest + r.principal).toBe(10000);
    expect(r.loanUpdate.total_interest_paid + r.loanUpdate.total_principal_paid).toBe(10000);
  });

  it('#13 lowers the projected balance and the moratorium-end projection', () => {
    const loan = makeLoan();
    const date = '2025-01-01';
    const before = getEducationLoanPhase(loan, parseISO(date)).currentOutstanding;
    const baseBefore = outstandingAtMoratoriumEnd(loan);

    const r = computeLoanPayment(loan, 12000, date);
    expect(r.balanceAfter).toBeCloseTo(before - 12000, 2);
    expect(r.loanUpdate.outstanding_as_of_date).toBe(date);

    const after = { ...loan, ...r.loanUpdate };
    expect(getEducationLoanPhase(after, parseISO(date)).currentOutstanding).toBeCloseTo(before - 12000, 2);
    // Interest paid does not reduce the SI base, so the projection drops by exactly the payment
    expect(outstandingAtMoratoriumEnd(after)).toBeCloseTo(baseBefore - 12000, 1);
  });
});

describe('computeLoanPayment in repayment', () => {
  // Issue #11 example: moratorium ended 2025-12-30, EMIs from 2026-01-15
  const repaymentLoan = (overrides: Partial<UserLoan> = {}) =>
    makeLoan({
      original_principal: 480000,
      current_outstanding: 480000,
      loan_start_date: '2022-01-01',
      moratorium_course_start: '2022-01-01',
      moratorium_course_end: '2025-06-30',
      moratorium_end_date: '2025-12-30',
      emi_start_date: '2026-01-15',
      ...overrides,
    });

  it('#11 splits interest on the moratorium-end balance, not the original principal', () => {
    const loan = repaymentLoan();
    const base = outstandingAtMoratoriumEnd(loan);
    const r = computeLoanPayment(loan, 8000, '2026-01-15');
    expect(r.balanceBefore).toBeCloseTo(base, 2);
    expect(r.interest).toBeCloseTo(base * 0.10 / 12, 1);
    expect(r.principal).toBeCloseTo(8000 - base * 0.10 / 12, 1);
    expect(r.balanceAfter).toBeCloseTo(base - r.principal, 1);
  });

  it('#11 the stored balance after an EMI matches what the loan page shows', () => {
    const loan = repaymentLoan();
    const r = computeLoanPayment(loan, 8000, '2026-01-15');
    const after = { ...loan, ...r.loanUpdate };
    expect(getEducationLoanPhase(after, parseISO('2026-02-01')).currentOutstanding).toBeCloseTo(r.balanceAfter, 1);
    expect(r.loanUpdate.current_outstanding).toBeCloseTo(r.balanceAfter, 2);
  });

  it('#11 non-education loans keep splitting on the stored outstanding', () => {
    const loan = makeLoan({
      loan_type: 'personal',
      interest_type: 'compound',
      current_outstanding: 120000,
      moratorium_end_date: null,
    });
    const r = computeLoanPayment(loan, 5000, '2026-01-15');
    expect(r.interest).toBe(1000);
    expect(r.principal).toBe(4000);
    expect(r.loanUpdate.current_outstanding).toBe(116000);
  });
});

describe('buildLoanPaymentExpense', () => {
  it('#10 uses a payment method the expenses table accepts', () => {
    const expense = buildLoanPaymentExpense({
      userId: 'user',
      loanName: 'SBI Education',
      amount: 5217,
      date: '2026-01-15',
      paymentId: 'pay-1',
    });
    expect(expense.payment_method).toBe('Bank Transfer');
    expect(expenseSchema.safeParse(expense).success).toBe(true);
    expect(expense.notes).toBe('loan_payment_id:pay-1');
    expect(expense.category).toBe('Debt Repayment');
  });
});
