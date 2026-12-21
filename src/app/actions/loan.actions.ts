'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createLoanSchema, updateLoanSchema, addPaymentSchema } from '@/lib/validations/loan.schema';
import type { UserLoan, LoanPayment, LoanSnapshot, StatementEntry, StatementEntryInput, StatementCategory } from '@/types/loan.types';
import { computeMoratoriumEndDate, calculateMoratoriumOutstanding, outstandingAtMoratoriumEnd } from '@/lib/loans/education-loan-calculator';
import { calculateEMI } from '@/lib/loans/emi-calculator';
import { buildLoanPaymentExpense, computeLoanPayment, loanPaymentExpenseNote } from '@/lib/loans/loan-payment';
import { nullifyClearedFields, resolveEducationOutstanding } from '@/lib/loans/loan-update';
import { format } from 'date-fns';
import { isCalendarDate } from '@/lib/loans/statement';
import { fetchAllPages } from '@/lib/paginate';
import { getLocalToday, resolveTimeZone, TIME_ZONE_COOKIE } from '@/lib/utils/local-date';

/** Today's date on the user's calendar, not the server's (UTC on Vercel). */
async function userToday() {
  const cookieStore = await cookies();
  return getLocalToday(new Date(), resolveTimeZone(cookieStore.get(TIME_ZONE_COOKIE)?.value));
}

// ────────────────────────────────────────────────────────────
// READ
// ────────────────────────────────────────────────────────────

export async function getLoans(): Promise<{ data: UserLoan[] | null; error: string | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { data: null, error: 'Unauthorized' };

  const { data, error } = await supabase
    .from('user_loans')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: error.message };
  return { data: data as UserLoan[], error: null };
}

export async function getLoanById(id: string): Promise<{ data: UserLoan | null; error: string | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { data: null, error: 'Unauthorized' };

  const { data, error } = await supabase
    .from('user_loans')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as UserLoan, error: null };
}

// ────────────────────────────────────────────────────────────
// CREATE
// ────────────────────────────────────────────────────────────

export async function createLoan(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { data: null, error: 'Unauthorized' };

  const raw: Record<string, unknown> = Object.fromEntries(formData);
  // Disbursements come in as JSON string
  if (typeof raw.disbursements === 'string' && raw.disbursements.startsWith('[')) {
    try {
      raw.disbursements = JSON.parse(raw.disbursements);
    } catch {
      raw.disbursements = [];
    }
  }
  const parsed = createLoanSchema.safeParse(raw);
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0].message };
  }

  const d = parsed.data;

  // ── Step 1: Compute moratorium end date ──────────────────
  let moratoriumEndDate = d.moratorium_end_date || null;
  if (!moratoriumEndDate && d.moratorium_course_end) {
    const computed = computeMoratoriumEndDate(
      d.moratorium_course_end,
      d.grace_period_months ?? 6,
    );
    moratoriumEndDate = format(computed, 'yyyy-MM-dd');
  }

  // ── Step 2: Compute outstanding ──────────────────────────
  //
  // Rules (in priority order):
  //
  // A. User explicitly supplied current_outstanding (from a bank statement):
  //    → Store it as-is with outstanding_as_of_date = today (or user-supplied date).
  //    → The engine will project this forward to moratorium_end when needed.
  //    → Do NOT overwrite with a re-derived value.
  //
  // B. Education/hybrid loan with disbursements:
  //    → Store original_principal as current_outstanding (live value).
  //    → The engine will compute the correct per-tranche SI at display time.
  //    → outstanding_as_of_date = null (means: derive dynamically).
  //
  // C. Non-education loan: current_outstanding = original_principal.
  //
  // We intentionally do NOT pre-compute and store the moratorium-end projection
  // as current_outstanding anymore — that was the root cause of the ₹721,281 bug.

  let currentOutstanding: number;
  let outstandingAsOfDate: string | null = null;
  let accruedInterest = 0;

  const isEduLoan = d.interest_type === 'hybrid' || d.loan_type === 'education';

  if (isEduLoan) {
    if (d.current_outstanding !== undefined && d.current_outstanding > 0) {
      // User supplied a bank-statement value — trust it
      currentOutstanding = d.current_outstanding;
      outstandingAsOfDate = d.outstanding_as_of_date || (await userToday());
      accruedInterest = Math.max(0, currentOutstanding - d.original_principal);
    } else {
      // No user-supplied value — store original principal.
      // The engine will compute live SI from disbursements at display time.
      currentOutstanding = d.original_principal;
      outstandingAsOfDate = null; // signals: derive dynamically
      accruedInterest = 0;
    }
  } else {
    // Non-education loan
    currentOutstanding = d.current_outstanding !== undefined && d.current_outstanding > 0
      ? d.current_outstanding
      : d.original_principal;
    outstandingAsOfDate = d.outstanding_as_of_date || null;
    accruedInterest = Math.max(0, currentOutstanding - d.original_principal);
  }

  // ── Step 3: Auto-calculate EMI if not provided ───────────
  // For education loans the EMI base is outstandingAtMoratoriumEnd (computed by
  // the engine at display time). Here we just store what the user provided or
  // a rough estimate — the engine will refine it.
  let emiAmount = d.emi_amount ?? null;
  if (!emiAmount && d.loan_tenure_months && d.loan_tenure_months > 0 && moratoriumEndDate) {
    const rate = d.ci_rate ?? d.interest_rate;
    if (rate > 0 && isEduLoan) {
      // Build a temporary loan-like object to compute the correct EMI base
      const siRate = d.moratorium_si_rate ?? d.interest_rate;
      let emiBase: number;

      if (currentOutstanding > d.original_principal && outstandingAsOfDate) {
        // Project user-supplied outstanding to moratorium end
        const { differenceInDays: diff } = await import('date-fns');
        const asOf = new Date(outstandingAsOfDate);
        const morEnd = new Date(moratoriumEndDate);
        const days = Math.max(0, diff(morEnd, asOf));
        emiBase = currentOutstanding * (1 + (siRate / 100) * (days / 365.25));
      } else if (d.disbursements && d.disbursements.length > 0) {
        emiBase = calculateMoratoriumOutstanding(
          d.original_principal,
          d.loan_start_date,
          moratoriumEndDate,
          siRate,
          d.disbursements,
        );
      } else {
        emiBase = calculateMoratoriumOutstanding(
          d.original_principal,
          d.loan_start_date,
          moratoriumEndDate,
          siRate,
        );
      }

      emiAmount = calculateEMI(emiBase, rate, d.loan_tenure_months);
    } else if (rate > 0) {
      emiAmount = calculateEMI(currentOutstanding, rate, d.loan_tenure_months);
    } else {
      emiAmount = currentOutstanding / d.loan_tenure_months;
    }
  }

  const insertPayload = {
    user_id: user.id,
    loan_name: d.loan_name,
    lender_name: d.lender_name,
    loan_type: d.loan_type,
    original_principal: d.original_principal,
    current_outstanding: currentOutstanding,
    outstanding_as_of_date: outstandingAsOfDate,
    accrued_interest: accruedInterest,
    total_interest_paid: 0,
    total_principal_paid: 0,
    interest_type: d.interest_type,
    interest_rate: d.interest_rate,
    loan_start_date: d.loan_start_date,
    loan_end_date: d.loan_end_date || null,
    moratorium_course_start: d.moratorium_course_start || null,
    moratorium_course_end: d.moratorium_course_end || null,
    grace_period_months: d.grace_period_months ?? null,
    moratorium_si_rate: d.moratorium_si_rate ?? null,
    moratorium_end_date: moratoriumEndDate,
    emi_start_date: d.emi_start_date || null,
    emi_amount: emiAmount,
    bank_emi_amount: d.bank_emi_amount || null,
    loan_tenure_months: d.loan_tenure_months ?? null,
    ci_rate: d.ci_rate ?? null,
    compounding_frequency: d.compounding_frequency ?? 'monthly',
    status: 'active',
    notes: d.notes || null,
    disbursements: d.disbursements && d.disbursements.length > 0 ? d.disbursements : null,
  };

  const { data, error } = await supabase
    .from('user_loans')
    .insert(insertPayload)
    .select()
    .single();

  if (error) return { data: null, error: error.message };

  revalidatePath('/dashboard/loan');
  revalidatePath('/dashboard');
  return { data: data as UserLoan, error: null };
}

// ────────────────────────────────────────────────────────────
// UPDATE
// ────────────────────────────────────────────────────────────

export async function updateLoan(id: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { data: null, error: 'Unauthorized' };

  const raw = { ...Object.fromEntries(formData), id };
  // Handle disbursements JSON
  const rawObj = raw as Record<string, unknown>;
  if (typeof rawObj.disbursements === 'string' && rawObj.disbursements.startsWith('[')) {
    try {
      rawObj.disbursements = JSON.parse(rawObj.disbursements);
    } catch {
      rawObj.disbursements = [];
    }
  }
  const parsed = updateLoanSchema.safeParse(raw);
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0].message };
  }

  const d = parsed.data;

  // Recompute moratorium end date if course end changed
  let moratoriumEndDate = d.moratorium_end_date || undefined;
  if (!moratoriumEndDate && d.moratorium_course_end) {
    const computed = computeMoratoriumEndDate(d.moratorium_course_end, d.grace_period_months ?? 6);
    moratoriumEndDate = format(computed, 'yyyy-MM-dd');
  }

  // Recompute outstanding and EMI if principal/rate/tenure changed
  // Cleared optional fields arrive as '' and are stored as NULL
  const updates: Record<string, unknown> = nullifyClearedFields({ ...d });
  if (moratoriumEndDate) updates.moratorium_end_date = moratoriumEndDate;
  delete updates['id'];

  // Education loans: a typed outstanding is a bank-statement figure; a blank one
  // keeps the stored (payment-adjusted) balance instead of resetting it.
  if (d.interest_type === 'hybrid' || d.loan_type === 'education') {
    const { data: existing, error: fetchErr } = await supabase
      .from('user_loans')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();
    if (fetchErr && fetchErr.code !== 'PGRST116') return { data: null, error: fetchErr.message };
    if (!existing) return { data: null, error: 'Loan not found' };

    delete updates.current_outstanding;
    Object.assign(
      updates,
      resolveEducationOutstanding(existing as UserLoan, d, await userToday()),
    );

    // Recalculate EMI from the projected base when no EMI amount is given
    if (d.loan_tenure_months && d.loan_tenure_months > 0 && !d.emi_amount) {
      const merged = { ...existing, ...updates } as UserLoan;
      const base = outstandingAtMoratoriumEnd(merged);
      const ciRate = d.ci_rate ?? d.interest_rate ?? 0;
      updates.emi_amount = calculateEMI(base, Number(ciRate), d.loan_tenure_months);
    }
  }

  const updateData = { ...updates };
  delete updateData.id;

  const { data, error } = await supabase
    .from('user_loans')
    .update(updateData)
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return { data: null, error: error.message };

  revalidatePath('/dashboard/loan');
  revalidatePath('/dashboard');
  return { data: data as UserLoan, error: null };
}

// ────────────────────────────────────────────────────────────
// DELETE
// ────────────────────────────────────────────────────────────

export async function deleteLoan(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { success: false, error: 'Unauthorized' };

  // Remove the expenses synced from this loan's payments (the payments go with the loan)
  const { data: payments, error: payListErr } = await supabase
    .from('loan_payments')
    .select('id')
    .eq('loan_id', id)
    .eq('user_id', user.id);
  if (payListErr) return { success: false, error: payListErr.message };

  if (payments && payments.length > 0) {
    const { error: expErr } = await supabase
      .from('expenses')
      .delete()
      .eq('user_id', user.id)
      .in('notes', payments.map((p) => loanPaymentExpenseNote(p.id)));
    if (expErr) return { success: false, error: expErr.message };
  }

  const { error } = await supabase
    .from('user_loans')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return { success: false, error: error.message };

  revalidatePath('/dashboard/loan');
  revalidatePath('/dashboard');
  revalidatePath('/dashboard/expenses');
  return { success: true, error: null };
}

// ────────────────────────────────────────────────────────────
// PAYMENTS
// ────────────────────────────────────────────────────────────

export async function getLoanPayments(loanId: string): Promise<{ data: LoanPayment[] | null; error: string | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { data: null, error: 'Unauthorized' };

  const { data, error } = await supabase
    .from('loan_payments')
    .select('*')
    .eq('loan_id', loanId)
    .eq('user_id', user.id)
    .order('payment_date', { ascending: true });

  if (error) return { data: null, error: error.message };
  return { data: data as LoanPayment[], error: null };
}

export async function addLoanPayment(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { data: null, error: 'Unauthorized' };

  const raw = Object.fromEntries(formData);
  const parsed = addPaymentSchema.safeParse(raw);
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0].message };
  }

  const d = parsed.data;

  // Fetch current loan state
  const { data: loan } = await supabase
    .from('user_loans')
    .select('*')
    .eq('id', d.loan_id)
    .eq('user_id', user.id)
    .single();

  if (!loan) return { data: null, error: 'Loan not found' };

  // Split into principal + interest and work out the loan's new balance
  const { principal, interest, balanceAfter, loanUpdate } = computeLoanPayment(
    loan as UserLoan,
    d.amount,
    d.payment_date,
  );

  // Insert payment record
  const { data: payment, error: payErr } = await supabase
    .from('loan_payments')
    .insert({
      loan_id: d.loan_id,
      user_id: user.id,
      payment_date: d.payment_date,
      amount: d.amount,
      payment_type: d.payment_type,
      principal_component: principal,
      interest_component: interest,
      balance_after: balanceAfter,
      note: d.note || null,
    })
    .select()
    .single();

  if (payErr) return { data: null, error: payErr.message };

  // Puts the loan back as it was and removes the payment (when a later step fails)
  const rollback = async () => {
    await supabase
      .from('user_loans')
      .update({
        current_outstanding: loan.current_outstanding,
        outstanding_as_of_date: loan.outstanding_as_of_date,
        total_interest_paid: loan.total_interest_paid,
        total_principal_paid: loan.total_principal_paid,
        status: loan.status,
      })
      .eq('id', d.loan_id)
      .eq('user_id', user.id);
    await supabase.from('loan_payments').delete().eq('id', payment.id).eq('user_id', user.id);
  };

  // Update loan totals
  const { error: updateErr } = await supabase
    .from('user_loans')
    .update(loanUpdate)
    .eq('id', d.loan_id)
    .eq('user_id', user.id);

  if (updateErr) {
    await rollback();
    return { data: null, error: updateErr.message };
  }

  // Sync to Expenses for budget tracking
  const { error: expenseErr } = await supabase.from('expenses').insert(
    buildLoanPaymentExpense({
      userId: user.id,
      loanName: loan.loan_name,
      amount: d.amount,
      date: d.payment_date,
      paymentId: payment.id,
    }),
  );

  if (expenseErr) {
    await rollback();
    return { data: null, error: `Could not add the payment to Expenses: ${expenseErr.message}` };
  }

  revalidatePath('/dashboard/loan');
  revalidatePath('/dashboard');
  revalidatePath('/dashboard/expenses');
  return { data: payment as LoanPayment, error: null };
}

export async function deleteLoanPayment(paymentId: string, loanId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { success: false, error: 'Unauthorized' };

  // Fetch payment details first
  const { data: payment } = await supabase
    .from('loan_payments')
    .select('*')
    .eq('id', paymentId)
    .eq('user_id', user.id)
    .single();

  if (!payment) return { success: false, error: 'Payment not found' };

  // Reverse the payment on the loan
  const { data: loan } = await supabase
    .from('user_loans')
    .select('*')
    .eq('id', loanId)
    .eq('user_id', user.id)
    .single();

  if (loan) {
    const restoredOutstanding = Number(loan.current_outstanding) + Number(payment.principal_component);
    await supabase
      .from('user_loans')
      .update({
        current_outstanding: restoredOutstanding,
        total_interest_paid: Math.max(0, Number(loan.total_interest_paid) - Number(payment.interest_component)),
        total_principal_paid: Math.max(0, Number(loan.total_principal_paid) - Number(payment.principal_component)),
        status: restoredOutstanding > 0 ? 'active' : 'closed',
      })
      .eq('id', loanId)
      .eq('user_id', user.id);
  }

  // Delete associated expense if it exists
  await supabase
    .from('expenses')
    .delete()
    .eq('user_id', user.id)
    .like('notes', `%loan_payment_id:${paymentId}%`);

  const { error } = await supabase
    .from('loan_payments')
    .delete()
    .eq('id', paymentId)
    .eq('user_id', user.id);

  if (error) return { success: false, error: error.message };

  revalidatePath('/dashboard/loan');
  return { success: true, error: null };
}

// ────────────────────────────────────────────────────────────
// SNAPSHOTS (for charts)
// ────────────────────────────────────────────────────────────

export async function getLoanSnapshots(loanId: string): Promise<{ data: LoanSnapshot[] | null; error: string | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { data: null, error: 'Unauthorized' };

  const { data, error } = await supabase
    .from('loan_snapshots')
    .select('*')
    .eq('loan_id', loanId)
    .eq('user_id', user.id)
    .order('snapshot_date', { ascending: true });

  if (error) return { data: null, error: error.message };
  return { data: data as LoanSnapshot[], error: null };
}

// ────────────────────────────────────────────────────────────
// BATCH: Get all payments for multiple loans
// ────────────────────────────────────────────────────────────

export async function getAllLoanPayments(): Promise<{ data: Record<string, LoanPayment[]> | null; error: string | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { data: null, error: 'Unauthorized' };

  const { data, error } = await supabase
    .from('loan_payments')
    .select('*')
    .eq('user_id', user.id)
    .order('payment_date', { ascending: true });

  if (error) return { data: null, error: error.message };

  // Group by loan_id
  const grouped: Record<string, LoanPayment[]> = {};
  for (const payment of (data as LoanPayment[])) {
    if (!grouped[payment.loan_id]) grouped[payment.loan_id] = [];
    grouped[payment.loan_id].push(payment);
  }

  return { data: grouped, error: null };
}

// ────────────────────────────────────────────────────────────
// BANK STATEMENT
// ────────────────────────────────────────────────────────────

const STATEMENT_CATEGORIES: StatementCategory[] = [
  'disbursement', 'interest', 'interest_reversal', 'subsidy',
  'collection', 'collection_reversal', 'repayment', 'other',
];

export async function getAllStatementEntries(): Promise<{ data: Record<string, StatementEntry[]> | null; error: string | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { data: null, error: 'Unauthorized' };

  const { data, error } = await supabase
    .from('loan_statement_entries')
    .select('*')
    .eq('user_id', user.id)
    .order('seq', { ascending: true });

  if (error) return { data: null, error: error.message };

  const grouped: Record<string, StatementEntry[]> = {};
  for (const row of data as StatementEntry[]) {
    (grouped[row.loan_id] ??= []).push(row);
  }
  return { data: grouped, error: null };
}

/**
 * Replaces a loan's statement with the given rows. Optionally sets the loan's
 * outstanding to the statement's closing balance (as of its last date).
 */
export async function importLoanStatement(
  loanId: string,
  rows: StatementEntryInput[],
  options: { syncOutstanding?: boolean } = {},
): Promise<{ data: { count: number } | null; error: string | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { data: null, error: 'Unauthorized' };

  if (!Array.isArray(rows) || rows.length === 0) return { data: null, error: 'No statement rows to import' };
  if (rows.length > 5000) return { data: null, error: 'Statement is too long (max 5000 rows)' };

  for (const [i, r] of rows.entries()) {
    const ok =
      typeof r.txn_date === 'string' && isCalendarDate(r.txn_date) &&
      typeof r.particulars === 'string' && r.particulars.length <= 500 &&
      [r.debit, r.credit, r.balance].every((n) => typeof n === 'number' && Number.isFinite(n)) &&
      r.debit >= 0 && r.credit >= 0 &&
      STATEMENT_CATEGORIES.includes(r.category);
    if (!ok) return { data: null, error: `Row ${i + 1} is invalid` };
  }

  const { data: loan } = await supabase
    .from('user_loans')
    .select('id, original_principal')
    .eq('id', loanId)
    .eq('user_id', user.id)
    .single();
  if (!loan) return { data: null, error: 'Loan not found' };

  // Keep a copy of the current statement first, so a failed import can put it back.
  type PreviousRow = Pick<StatementEntry, 'seq' | 'txn_date' | 'particulars' | 'debit' | 'credit' | 'balance' | 'category'>;
  const previous = await fetchAllPages<PreviousRow, { message: string }>((from, to) =>
    supabase
      .from('loan_statement_entries')
      .select('seq, txn_date, particulars, debit, credit, balance, category')
      .eq('loan_id', loanId)
      .eq('user_id', user.id)
      .order('seq')
      .range(from, to),
  );
  if (previous.error) return { data: null, error: previous.error.message };

  const { error: delError } = await supabase
    .from('loan_statement_entries')
    .delete()
    .eq('loan_id', loanId)
    .eq('user_id', user.id);
  if (delError) return { data: null, error: delError.message };

  const { error: insError } = await supabase.from('loan_statement_entries').insert(
    rows.map((r, i) => ({
      loan_id: loanId,
      user_id: user.id,
      seq: i + 1,
      txn_date: r.txn_date,
      particulars: r.particulars,
      debit: r.debit,
      credit: r.credit,
      balance: r.balance,
      category: r.category,
    })),
  );
  if (insError) {
    // A single insert is all-or-nothing, so nothing new was written. Put the old rows back.
    if (previous.data.length > 0) {
      const { error: restoreError } = await supabase.from('loan_statement_entries').insert(
        previous.data.map((p) => ({
          loan_id: loanId,
          user_id: user.id,
          seq: p.seq,
          txn_date: p.txn_date,
          particulars: p.particulars,
          debit: p.debit,
          credit: p.credit,
          balance: p.balance,
          category: p.category,
        })),
      );
      if (restoreError) {
        return {
          data: null,
          error: insError.message + '. The previous statement could not be restored: ' + restoreError.message,
        };
      }
      return { data: null, error: insError.message + '. The previous statement was kept.' };
    }
    return { data: null, error: insError.message };
  }

  if (options.syncOutstanding) {
    const last = rows[rows.length - 1];
    const { error: updError } = await supabase
      .from('user_loans')
      .update({
        current_outstanding: last.balance,
        outstanding_as_of_date: last.txn_date,
        accrued_interest: Math.max(0, last.balance - Number(loan.original_principal)),
      })
      .eq('id', loanId)
      .eq('user_id', user.id);
    if (updError) return { data: null, error: updError.message };
  }

  revalidatePath('/dashboard/loan');
  return { data: { count: rows.length }, error: null };
}

export async function clearLoanStatement(loanId: string): Promise<{ success: boolean; error: string | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return { success: false, error: 'Unauthorized' };

  const { error } = await supabase
    .from('loan_statement_entries')
    .delete()
    .eq('loan_id', loanId)
    .eq('user_id', user.id);
  if (error) return { success: false, error: error.message };

  revalidatePath('/dashboard/loan');
  return { success: true, error: null };
}
