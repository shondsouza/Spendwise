// Run: npm test
import assert from 'node:assert/strict';
import { describe, expect, it, test } from 'vitest';
import { parseISO } from 'date-fns';
import {
  calculateMoratoriumOutstanding,
  getEducationLoanPhase,
  outstandingAtMoratoriumEnd,
  projectStatementBalance,
} from './education-loan-calculator';
import type { UserLoan } from '@/types/loan.types';

const near = (a: number, b: number, eps = 0.01) =>
  assert.ok(Math.abs(a - b) <= eps, `expected ${b}, got ${a}`);

const YEAR = 365.25;

function makeLoan(overrides: Partial<UserLoan> = {}): UserLoan {
  return {
    id: 'loan',
    user_id: 'user',
    loan_name: 'Education',
    lender_name: 'Bank',
    loan_type: 'education',
    original_principal: 480000,
    current_outstanding: 480000,
    outstanding_as_of_date: null,
    accrued_interest: 0,
    total_interest_paid: 0,
    total_principal_paid: 0,
    bank_emi_amount: null,
    interest_type: 'hybrid',
    interest_rate: 10,
    loan_start_date: '2022-09-20',
    loan_end_date: null,
    moratorium_course_start: '2022-09-20',
    moratorium_course_end: '2026-05-31',
    grace_period_months: 16,
    moratorium_si_rate: 10,
    moratorium_end_date: '2027-09-30',
    emi_start_date: '2027-09-20',
    emi_amount: 5217,
    loan_tenure_months: 240,
    ci_rate: 10,
    compounding_frequency: 'monthly',
    status: 'active',
    notes: null,
    disbursements: [
      { date: '2022-11-03', amount: 120000 },
      { date: '2023-10-30', amount: 120000 },
      { date: '2024-09-13', amount: 120000 },
      { date: '2025-07-23', amount: 120000 },
    ],
    created_at: '',
    updated_at: '',
    ...overrides,
  };
}

console.log('Running education loan calculator tests...');

test('statement balance is projected with SI on principal only (not on interest)', () => {
  const loan = makeLoan({ current_outstanding: 541625, outstanding_as_of_date: '2026-10-20' });
  const from = parseISO('2026-10-20');
  const to = parseISO('2027-09-30'); // 345 days
  const expected = 541625 + 480000 * 0.1 * (345 / YEAR);
  near(projectStatementBalance(loan, 541625, from, to, 10), Math.round(expected * 100) / 100);
  near(outstandingAtMoratoriumEnd(loan), 586963.81);
});

test('a tranche released after the statement date is added with its own SI', () => {
  const loan = makeLoan();
  // Statement on 2025-01-01 covers the first three tranches only
  const from = parseISO('2025-01-01');
  const to = parseISO('2026-01-01');
  const late = 120000 * (1 + 0.1 * ((parseISO('2026-01-01').getTime() - parseISO('2025-07-23').getTime()) / 86400000) / YEAR);
  const expected = 400000 + 360000 * 0.1 * (365 / YEAR) + late;
  near(projectStatementBalance(loan, 400000, from, to, 10), Math.round(expected * 100) / 100, 0.02);
});

test('principal already repaid is excluded from the SI base', () => {
  const loan = makeLoan({ total_principal_paid: 80000 });
  const from = parseISO('2026-01-01');
  const to = parseISO('2027-01-01'); // 365 days
  near(projectStatementBalance(loan, 500000, from, to, 10), 500000 + 400000 * 0.1 * (365 / YEAR));
});

test('projection to a date on/before the snapshot returns the snapshot unchanged', () => {
  const loan = makeLoan();
  const d = parseISO('2026-10-20');
  assert.equal(projectStatementBalance(loan, 541625, d, d, 10), 541625);
  assert.equal(projectStatementBalance(loan, 541625, d, parseISO('2026-01-01'), 10), 541625);
});

test('a stored outstanding WITHOUT an as-of date is not treated as a bank figure', () => {
  // This was the old bug: an auto-calculated 7,21,281 got re-projected again.
  const loan = makeLoan({ current_outstanding: 721281.31, outstanding_as_of_date: null });
  const perTranche = calculateMoratoriumOutstanding(480000, '2022-09-20', '2027-09-30', 10, loan.disbursements);
  assert.equal(outstandingAtMoratoriumEnd(loan), perTranche);
  assert.ok(perTranche < 721281.31, 'per-tranche SI must be lower than SI on full principal from day one');
});

test('per-tranche SI charges each tranche only from its own date', () => {
  const loan = makeLoan();
  const target = '2026-10-20';
  const expected = loan.disbursements!.reduce((sum, d) => {
    const days = (parseISO(target).getTime() - parseISO(d.date).getTime()) / 86400000;
    return sum + d.amount * (1 + 0.1 * (days / YEAR));
  }, 0);
  near(calculateMoratoriumOutstanding(480000, '2022-09-20', target, 10, loan.disbursements), Math.round(expected * 100) / 100);
});

test('current outstanding during moratorium follows the statement snapshot', () => {
  const loan = makeLoan({ current_outstanding: 541625, outstanding_as_of_date: '2026-10-20' });
  const phase = getEducationLoanPhase(loan, parseISO('2026-11-17')); // 28 days later
  assert.equal(phase.phase, 'moratorium');
  near(phase.currentOutstanding, 541625 + 480000 * 0.1 * (28 / YEAR));
  near(phase.accruedInterest, phase.currentOutstanding - 480000);
  near(phase.outstandingAtEmiStart, 586963.81);
});

// ── Repayment / post-moratorium phases ─────────────────────────────
// Issue #11 example: 4,80,000 @ 10% SI from 2022-01-01, moratorium ends 2025-12-30.
const issueLoan = (overrides: Partial<UserLoan> = {}) =>
  makeLoan({
    original_principal: 480000,
    current_outstanding: 480000,
    outstanding_as_of_date: null,
    loan_start_date: '2022-01-01',
    moratorium_course_start: '2022-01-01',
    moratorium_course_end: '2025-06-30',
    grace_period_months: 6,
    moratorium_end_date: '2025-12-30',
    emi_start_date: '2026-01-15',
    loan_tenure_months: 120,
    disbursements: null,
    ...overrides,
  });

describe('getEducationLoanPhase in repayment', () => {
  it('#11 includes capitalised moratorium interest in the repayment outstanding', () => {
    const loan = issueLoan();
    const base = outstandingAtMoratoriumEnd(loan);
    expect(base).toBeGreaterThan(640000);
    const phase = getEducationLoanPhase(loan, parseISO('2026-03-01'));
    expect(phase.phase).toBe('repayment');
    expect(phase.currentOutstanding).toBeCloseTo(base, 2);
  });

  it('#11 subtracts principal repaid from the moratorium-end balance', () => {
    const loan = issueLoan({ total_principal_paid: 10000, current_outstanding: 470000 });
    const phase = getEducationLoanPhase(loan, parseISO('2026-03-01'));
    expect(phase.currentOutstanding).toBeCloseTo(outstandingAtMoratoriumEnd(loan) - 10000, 2);
  });

  it('#11 keeps a post-moratorium bank statement balance as-is', () => {
    const loan = issueLoan({ current_outstanding: 650000, outstanding_as_of_date: '2026-02-01' });
    const phase = getEducationLoanPhase(loan, parseISO('2026-03-01'));
    expect(phase.currentOutstanding).toBe(650000);
  });

  it('#12 does not report a loan as completed when the EMI start date is missing', () => {
    const loan = issueLoan({
      moratorium_course_end: '2024-05-31',
      moratorium_end_date: '2024-11-30',
      emi_start_date: null,
    });
    const phase = getEducationLoanPhase(loan, parseISO('2026-12-01'));
    expect(phase.phase).not.toBe('completed');
    expect(phase.currentOutstanding).toBeCloseTo(outstandingAtMoratoriumEnd(loan), 2);
    expect(phase.currentOutstanding).toBeGreaterThan(480000);
    expect(phase.phaseLabel).toMatch(/EMI start date not set/);
  });

  it('#12 reports completed only once the balance is paid off', () => {
    const loan = issueLoan({
      emi_start_date: null,
      current_outstanding: 0,
      outstanding_as_of_date: '2026-06-01',
      status: 'closed',
    });
    const phase = getEducationLoanPhase(loan, parseISO('2026-12-01'));
    expect(phase.phase).toBe('completed');
    expect(phase.currentOutstanding).toBe(0);
  });
});

describe('getEducationLoanPhase during moratorium', () => {
  it('#13 lowers the derived balance by interest and principal already paid', () => {
    const loan = issueLoan({ total_interest_paid: 12000 });
    const asOf = parseISO('2024-01-01');
    const accrued = calculateMoratoriumOutstanding(480000, '2022-01-01', asOf, 10);
    expect(getEducationLoanPhase(loan, asOf).currentOutstanding).toBeCloseTo(accrued - 12000, 2);
  });
});

