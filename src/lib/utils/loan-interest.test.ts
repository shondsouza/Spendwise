import { describe, expect, it, test } from 'vitest';
import { calculateLoanBalance } from './loan-interest';
import type { MoneyTaken, TakenRepayment } from '../../types/money.types';

function approxEqual(a: number, b: number, eps = 0.5) {
  return Math.abs(a - b) <= eps;
}

// Some expectations fail: calculateLoanBalance is wrong (issue #16). Re-enable with that fix.
test('calculateLoanBalance', () => {

  // No interest
  const noInterest = calculateLoanBalance(
    {
      id: '1',
      user_id: 'u',
      person_name: 'A',
      amount: 1000,
      taken_date: '2022-01-01',
      reason: null,
      due_date: null,
      status: 'Pending',
      created_at: new Date().toISOString(),
    } as MoneyTaken,
    [{ id: 'r1', taken_id: '1', user_id: 'u', amount: 200, paid_date: '2022-06-01', note: null, created_at: new Date().toISOString() }] as TakenRepayment[]
  );
  expect(noInterest.outstanding === 800, 'No interest outstanding should be 800').toBe(true);

  // Simple interest only period (2 years simple at 10%) no repayments
  const simpleOnly = calculateLoanBalance(
    {
      id: '2',
      user_id: 'u',
      person_name: 'B',
      amount: 1000,
      taken_date: '2020-01-01',
      reason: null,
      due_date: null,
      status: 'Pending',
      created_at: new Date().toISOString(),
      has_interest: true,
      simple_interest_rate: 10,
      simple_interest_years: 2,
      compound_interest_rate: 0,
      compounding_frequency: 1,
      total_tenure_years: 2,
    } as MoneyTaken,
    [],
    new Date('2021-01-01')
  );
  // 1 year of simple interest at 10% on 1000 = 100 interest => outstanding 1100
  expect(approxEqual(simpleOnly.outstanding, 1100, 0.1), 'Simple interest outstanding approx 1100').toBe(true);

  // Transition to compound: 1 year simple then 2 years compound
  const mix = calculateLoanBalance(
    {
      id: '3',
      user_id: 'u',
      person_name: 'C',
      amount: 1000,
      taken_date: '2020-01-01',
      has_interest: true,
      simple_interest_rate: 5,
      simple_interest_years: 1,
      compound_interest_rate: 10,
      compounding_frequency: 1,
      total_tenure_years: 3,
      reason: null,
      due_date: null,
      status: 'Pending',
      created_at: new Date().toISOString(),
    } as MoneyTaken,
    [],
    new Date('2022-01-01')
  );
  // After 1 year simple at 5% => 1050. Then 1 year compound at 10% => 1155
  expect(approxEqual(mix.outstanding, 1155, 1), `Mixed phases outstanding approx 1155 got ${mix.outstanding}`).toBe(true);

  // Repayment during simple phase
  const repSimple = calculateLoanBalance(
    {
      id: '4',
      user_id: 'u',
      person_name: 'D',
      amount: 1000,
      taken_date: '2020-01-01',
      has_interest: true,
      simple_interest_rate: 10,
      simple_interest_years: 2,
      compound_interest_rate: 0,
      compounding_frequency: 1,
      total_tenure_years: 2,
      reason: null,
      due_date: null,
      status: 'Pending',
      created_at: new Date().toISOString(),
    } as MoneyTaken,
    [{ id: 'p1', taken_id: '4', user_id: 'u', amount: 500, paid_date: '2020-07-01', note: null, created_at: new Date().toISOString() }] as TakenRepayment[],
    new Date('2021-01-01')
  );
  // First half-year interest on 1000 at 10% = 50 => balance 1050 then repayment 500 -> 550 then 6 months interest on 550 at 10% = 27.5 => ~577.5
  expect(approxEqual(repSimple.outstanding, 577.5, 2), `Repayment during simple approx 577.5 got ${repSimple.outstanding}`).toBe(true);

  // Fully repaid
  const repFull = calculateLoanBalance(
    {
      id: '5',
      user_id: 'u',
      person_name: 'E',
      amount: 500,
      taken_date: '2020-01-01',
      has_interest: false,
      reason: null,
      due_date: null,
      status: 'Repaid',
      created_at: new Date().toISOString(),
    } as MoneyTaken,
    [{ id: 'r1', taken_id: '5', user_id: 'u', amount: 500, paid_date: '2020-02-01', note: null, created_at: new Date().toISOString() }] as TakenRepayment[]
  );
  expect(repFull.outstanding === 0, 'Fully repaid outstanding 0').toBe(true);

});

function loan(overrides: Partial<MoneyTaken>): MoneyTaken {
  return {
    id: 'loan',
    user_id: 'u',
    person_name: 'L',
    amount: 1000,
    taken_date: '2020-01-01',
    reason: null,
    due_date: null,
    status: 'Pending',
    created_at: '2020-01-01T00:00:00Z',
    has_interest: true,
    simple_interest_rate: 10,
    simple_interest_years: 1,
    compound_interest_rate: 10,
    compounding_frequency: 1,
    total_tenure_years: 2,
    ...overrides,
  };
}

function payment(amount: number, paid_date: string): TakenRepayment {
  return { id: paid_date, taken_id: 'loan', user_id: 'u', amount, paid_date, note: null, created_at: paid_date };
}

describe('calculateLoanBalance', () => {
  it('#16 computes the balance as of today, not projected to the end of the tenure', () => {
    const result = calculateLoanBalance(loan({ total_tenure_years: 5 }), [], new Date('2020-07-01'));
    // 182 of 366 days of 10% simple interest on 1000
    expect(result.outstanding).toBeCloseTo(1049.73, 1);
    expect(result.phase).toBe('simple');
  });

  it('#16 does not compound simple interest when repayments are recorded', () => {
    const result = calculateLoanBalance(
      loan({ simple_interest_years: 2, total_tenure_years: 3 }),
      [payment(0.01, '2020-04-01'), payment(0.01, '2020-07-01'), payment(0.01, '2020-10-01')],
      new Date('2021-01-01')
    );
    // 10% simple on 1000 for one year = 100, minus 0.03 paid
    expect(result.outstanding).toBeCloseTo(1099.97, 2);
  });

  it('#16 capitalises simple interest when the compound phase starts', () => {
    const result = calculateLoanBalance(loan({}), [], new Date('2022-01-01'));
    // 1000 + 100 simple, then 10% compound for a year: 1100 * 1.1
    expect(result.outstanding).toBeCloseTo(1210, 2);
    expect(result.totalInterestAccrued).toBeCloseTo(210, 2);
  });

  it('#16 stops charging interest after the tenure ends', () => {
    const result = calculateLoanBalance(loan({}), [], new Date('2025-01-01'));
    expect(result.outstanding).toBeCloseTo(1210, 2);
    expect(result.phaseLabel).toBe('Tenure ended — Overdue');
  });

  it('#16 still applies repayments made after the tenure ended', () => {
    const result = calculateLoanBalance(loan({}), [payment(210, '2022-06-01')], new Date('2023-01-01'));
    expect(result.outstanding).toBeCloseTo(1000, 2);
  });

  it('#16 lets the full amount including interest be repaid', () => {
    const result = calculateLoanBalance(loan({}), [payment(1210, '2022-01-01')], new Date('2023-01-01'));
    expect(result.outstanding).toBe(0);
  });
});
