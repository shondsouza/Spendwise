import { describe, expect, it } from 'vitest';
import type { UserLoan } from '@/types/loan.types';
import { nullifyClearedFields, resolveEducationOutstanding, toLoanFormData } from './loan-update';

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
    loan_start_date: '2022-01-01',
    loan_end_date: null,
    moratorium_course_start: '2022-01-01',
    moratorium_course_end: '2025-06-30',
    grace_period_months: 6,
    moratorium_si_rate: 10,
    moratorium_end_date: '2025-12-30',
    emi_start_date: '2026-01-15',
    emi_amount: 8000,
    loan_tenure_months: 120,
    ci_rate: 10,
    compounding_frequency: 'monthly',
    status: 'active',
    notes: 'some notes',
    disbursements: null,
    created_at: '',
    updated_at: '',
    ...overrides,
  };
}

describe('resolveEducationOutstanding', () => {
  it('#14 keeps repayments when editing an education loan', () => {
    // Two EMIs recorded: the stored balance went down, no as-of date
    const existing = makeLoan({ current_outstanding: 660000, total_principal_paid: 5000 });
    const result = resolveEducationOutstanding(existing, { original_principal: 480000 }, '2026-03-01');
    const merged = { ...existing, ...result };
    expect(merged.current_outstanding).toBe(660000);
    expect(merged.outstanding_as_of_date).toBeNull();
    expect(merged.total_principal_paid).toBe(5000);
  });

  it('#14 follows a principal change without dropping recorded repayments', () => {
    const existing = makeLoan({ current_outstanding: 470000, total_principal_paid: 10000 });
    const result = resolveEducationOutstanding(existing, { original_principal: 500000 }, '2026-03-01');
    expect(result.current_outstanding).toBe(490000);
  });

  it('#14 stores a typed statement balance with its as-of date', () => {
    const existing = makeLoan();
    const result = resolveEducationOutstanding(
      existing,
      { current_outstanding: 600000, outstanding_as_of_date: '2026-02-01' },
      '2026-03-01',
    );
    expect(result).toEqual({ current_outstanding: 600000, outstanding_as_of_date: '2026-02-01', accrued_interest: 120000 });
  });

  it('#14 clearing a statement balance goes back to the derived balance less principal repaid', () => {
    const existing = makeLoan({ current_outstanding: 600000, outstanding_as_of_date: '2026-02-01', total_principal_paid: 20000 });
    const result = resolveEducationOutstanding(existing, {}, '2026-03-01');
    expect(result).toEqual({ current_outstanding: 460000, outstanding_as_of_date: null, accrued_interest: 0 });
  });
});

describe('edit loan form submission', () => {
  it('#28 sends cleared optional fields as empty strings', () => {
    const fd = toLoanFormData({
      loan_name: 'Loan',
      notes: '',
      emi_start_date: '',
      outstanding_as_of_date: '',
      current_outstanding: undefined,
      emi_amount: 0,
    });
    expect(fd.get('notes')).toBe('');
    expect(fd.get('emi_start_date')).toBe('');
    expect(fd.get('outstanding_as_of_date')).toBe('');
    expect(fd.has('current_outstanding')).toBe(false);
    expect(fd.get('emi_amount')).toBe('0');
    expect(fd.get('loan_name')).toBe('Loan');
  });

  it('#28 does not send empty values for fields that cannot be cleared', () => {
    const fd = toLoanFormData({ loan_name: '', lender_name: '' });
    expect(fd.has('loan_name')).toBe(false);
    expect(fd.has('lender_name')).toBe(false);
  });

  it('#28 turns cleared optional fields into NULL for the update', () => {
    const updates = nullifyClearedFields({
      loan_name: 'Loan',
      notes: '',
      emi_start_date: '',
      loan_end_date: '',
      moratorium_course_start: '',
      outstanding_as_of_date: '2026-01-01',
    });
    expect(updates).toEqual({
      loan_name: 'Loan',
      notes: null,
      emi_start_date: null,
      loan_end_date: null,
      moratorium_course_start: null,
      outstanding_as_of_date: '2026-01-01',
    });
  });
});
