import { createClient } from "@/lib/supabase/client";
import { fetchAllPages } from "@/lib/paginate";

/** Backup key → Supabase table. Keys match table names so a backup maps 1:1 onto the schema. */
const BACKUP_TABLES = {
  expenses: "expenses",
  income: "income",
  budgets: "budgets",
  categories: "categories",
  user_loans: "user_loans",
  loan_payments: "loan_payments",
  loan_statement_entries: "loan_statement_entries",
  money_given: "money_given",
  given_repayments: "given_repayments",
  money_taken: "money_taken",
  taken_repayments: "taken_repayments",
} as const;

type BackupKey = keyof typeof BACKUP_TABLES;
export type Backup = Record<BackupKey, Record<string, unknown>[]>;

export async function fetchBackup(): Promise<Backup> {
  const supabase = createClient();
  const keys = Object.keys(BACKUP_TABLES) as BackupKey[];
  // Page through each table (ordered by primary key so pages don't overlap):
  // a single select stops at PostgREST's row limit without any error.
  const results = await Promise.all(
    keys.map((key) =>
      fetchAllPages<Record<string, unknown>, Error>((from, to) =>
        supabase.from(BACKUP_TABLES[key]).select("*").order("id").range(from, to)
      )
    )
  );
  const failed = results.find((result) => result.error);
  if (failed?.error) throw failed.error;

  return Object.fromEntries(keys.map((key, i) => [key, results[i].data])) as Backup;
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
