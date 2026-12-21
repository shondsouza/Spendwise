"use client";

import React, { useState, useEffect } from "react";
import { useRefreshListener } from "@/components/shared/pull-to-refresh";
import { getExpenses, deleteExpense, getExpensePeriodSummary } from "@/app/actions/expense.actions";
import { ExpenseTable } from "@/components/expenses/expense-table";
import { AddExpenseDialog } from "@/components/expenses/add-expense-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Expense } from "@/types";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { Wallet, Plus } from "lucide-react";
import { MobileLedgerPage } from "@/components/shared/mobile-ledger-page";
import { Button } from "@/components/ui/button";
import { confirmIfNeeded } from "@/lib/preferences";
import { LEDGER_PAGE_SIZE } from "@/lib/utils/ledger";

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [summaryKey, setSummaryKey] = useState(0);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const hasMore = expenses.length < totalCount;

  useEffect(() => {
    fetchExpenses();
  }, []);

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const result = await getExpenses(LEDGER_PAGE_SIZE, 0);
      if (result.error) {
        toast.error(result.error);
      } else if (result.data) {
        setExpenses(result.data);
        setTotalCount(result.count);
      }
    } catch {
      toast.error("Failed to load expenses");
    } finally {
      setLoading(false);
    }
  };

  // After an add or edit: reload the first page and the mobile period total.
  const refreshExpenses = () => {
    fetchExpenses();
    setSummaryKey((key) => key + 1);
  };

  // Reload this page's data when the user pulls to refresh.
  useRefreshListener(refreshExpenses);

  const loadMoreExpenses = async () => {
    setLoadingMore(true);
    try {
      const result = await getExpenses(LEDGER_PAGE_SIZE, expenses.length);
      if (result.error) {
        toast.error(result.error);
      } else if (result.data) {
        const page = result.data;
        setExpenses((loaded) => [...loaded, ...page.filter((row) => !loaded.some((e) => e.id === row.id))]);
        setTotalCount(result.count);
      }
    } catch {
      toast.error("Failed to load more expenses");
    } finally {
      setLoadingMore(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirmIfNeeded("Are you sure you want to delete this expense?")) {
      try {
        const result = await deleteExpense(id);
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success("Expense deleted successfully!");
          setExpenses(expenses.filter((e) => e.id !== id));
          setTotalCount((count) => Math.max(count - 1, 0));
          setSummaryKey((key) => key + 1);
        }
      } catch {
        toast.error("Failed to delete expense");
      }
    }
  };

  return (
    <div className="page-enter">
      {/* Edit dialog - renders when editingExpense is set */}
      {editingExpense && (
        <AddExpenseDialog
          expense={editingExpense}
          onSuccess={() => {
            refreshExpenses();
            setEditingExpense(null);
          }}
          onClose={() => setEditingExpense(null)}
          trigger={<span className="hidden" />}
        />
      )}

      <div className="md:hidden">
        <MobileLedgerPage
          title="Expenses"
          entries={expenses.map((expense) => ({ ...expense, detail: expense.payment_method }))}
          loading={loading}
          onDelete={handleDelete}
          onEdit={(entry) => setEditingExpense(expenses.find((expense) => expense.id === entry.id) ?? null)}
          fetchPeriodSummary={getExpensePeriodSummary}
          refreshKey={summaryKey}
          hasMore={hasMore}
          loadingMore={loadingMore}
          onLoadMore={loadMoreExpenses}
          addAction={
            <AddExpenseDialog
              onSuccess={refreshExpenses}
              trigger={<button type="button" className="mobile-ledger-add"><Plus className="h-4 w-4" /> Add</button>}
            />
          }
        />
      </div>

      <div className="hidden md:block">
        <PageHeader
          title="💳 Expenses"
          description="Track and manage all your expenses"
          action={<AddExpenseDialog onSuccess={refreshExpenses} />}
        />

        {loading ? (
          <div className="space-y-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-[rgba(120,120,128,0.12)]" />
            ))}
          </div>
        ) : expenses.length === 0 ? (
          <EmptyState icon={Wallet} title="No expenses yet" description="Start tracking your expenses to see them here" />
        ) : (
          <>
            <ExpenseTable expenses={expenses} onEdit={setEditingExpense} onDelete={handleDelete} />
            {hasMore && (
              <div className="mt-4 flex flex-col items-center gap-2">
                <p className="text-[12px] text-[var(--text-tertiary)]">
                  Showing {expenses.length} of {totalCount}
                </p>
                <Button type="button" variant="outline" onClick={loadMoreExpenses} disabled={loadingMore}>
                  {loadingMore ? "Loading…" : "Load more"}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
