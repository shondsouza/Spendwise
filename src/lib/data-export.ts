import { createClient } from "@/lib/supabase/client";
import type { GuestData } from "@/lib/guest-data";

/** Backup key → Supabase table. Keys match table names so a backup maps 1:1 onto the schema. */
const BACKUP_TABLES = {
  expenses: "expenses",
  income: "income",
  budgets: "budgets",
  categories: "categories",
  user_loans: "user_loans",
  loan_payments: "loan_payments",
  money_given: "money_given",
  given_repayments: "given_repayments",
  money_taken: "money_taken",
  taken_repayments: "taken_repayments",
} as const;

type BackupKey = keyof typeof BACKUP_TABLES;
export type Backup = Record<BackupKey, Record<string, unknown>[]>;

function fromGuest(data: GuestData): Backup {
  return {
    expenses: data.expenses as unknown as Record<string, unknown>[],
    income: data.income as unknown as Record<string, unknown>[],
    budgets: data.budgets as unknown as Record<string, unknown>[],
    categories: data.categories as unknown as Record<string, unknown>[],
    user_loans: data.loans as unknown as Record<string, unknown>[],
    loan_payments: data.loanPayments as unknown as Record<string, unknown>[],
    money_given: data.moneyGiven as unknown as Record<string, unknown>[],
    given_repayments: data.givenRepayments as unknown as Record<string, unknown>[],
    money_taken: data.moneyTaken as unknown as Record<string, unknown>[],
    taken_repayments: data.takenRepayments as unknown as Record<string, unknown>[],
  };
}

export async function fetchBackup(guest: GuestData | null): Promise<Backup> {
  if (guest) return fromGuest(guest);

  const supabase = createClient();
  const keys = Object.keys(BACKUP_TABLES) as BackupKey[];
  const results = await Promise.all(
    keys.map((key) => supabase.from(BACKUP_TABLES[key]).select("*"))
  );
  const failed = results.find((result) => result.error);
  if (failed?.error) throw failed.error;

  return Object.fromEntries(keys.map((key, i) => [key, results[i].data ?? []])) as Backup;
}

export function countRecords(backup: Backup): number {
  return Object.values(backup).reduce((sum, rows) => sum + rows.length, 0);
}

function stamp() {
  return new Date().toISOString().split("T")[0];
}

function download(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function downloadJsonBackup(backup: Backup) {
  const payload = { exported_at: new Date().toISOString(), version: 2, ...backup };
  download(JSON.stringify(payload, null, 2), `spendwise_backup_${stamp()}.json`, "application/json");
}

const CSV_COLUMNS = ["date", "type", "title", "amount", "category", "payment_method", "source", "notes"];

function csvCell(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

/** Spreadsheet of expenses and income, newest first. Returns the number of rows written. */
export function downloadTransactionsCsv(backup: Backup): number {
  const rows: Record<string, unknown>[] = [
    ...backup.expenses.map((row) => ({ ...row, type: "expense" })),
    ...backup.income.map((row) => ({ ...row, type: "income" })),
  ];
  rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));

  if (rows.length === 0) return 0;

  const csv = [
    CSV_COLUMNS.join(","),
    ...rows.map((row) =>
      CSV_COLUMNS.map((column) => csvCell(row[column])).join(",")
    ),
  ].join("\n");
  download(csv, `spendwise_transactions_${stamp()}.csv`, "text/csv;charset=utf-8");
  return rows.length;
}
