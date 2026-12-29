"use server";

import { createLedger, type LedgerFilters } from "@/lib/supabase/ledger";

const ledger = createLedger("income");

export async function addIncome(formData: FormData) {
  return ledger.save(formData, "new");
}

export async function updateIncome(id: string, formData: FormData) {
  return ledger.save(formData, { id });
}

export async function deleteIncome(id: string) {
  return ledger.remove(id);
}

export async function getIncome(limit = 20, offset = 0, filters?: LedgerFilters) {
  return ledger.list(limit, offset, filters);
}

export async function getIncomePeriodSummary(startDate: string, endDate: string) {
  return ledger.summary(startDate, endDate);
}
