"use server";

import { createLedger, type ExpenseFilters } from "@/lib/supabase/ledger";

const ledger = createLedger("expenses");

export async function addExpense(formData: FormData) {
  return ledger.save(formData, "new");
}

export async function updateExpense(id: string, formData: FormData) {
  return ledger.save(formData, { id });
}

export async function deleteExpense(id: string) {
  return ledger.remove(id);
}

export async function getExpenses(limit = 20, offset = 0, filters?: ExpenseFilters) {
  return ledger.list(limit, offset, filters);
}

export async function getExpensePeriodSummary(startDate: string, endDate: string) {
  return ledger.summary(startDate, endDate);
}
