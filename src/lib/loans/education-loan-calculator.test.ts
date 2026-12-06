// Run: npx tsx --tsconfig tsconfig.json src/lib/loans/education-loan-calculator.test.ts
import assert from 'node:assert/strict';
import { parseISO } from 'date-fns';
import {
  calculateMoratoriumOutstanding,
  getEducationLoanPhase,
  outstandingAtMoratoriumEnd,
  projectStatementBalance,
} from './education-loan-calculator';
import type { UserLoan } from '@/types/loan.types';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}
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

console.log(`All ${passed} education loan calculator tests passed.`);
