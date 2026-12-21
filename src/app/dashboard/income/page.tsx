"use client";

import React, { useState, useEffect } from "react";
import { useRefreshListener } from "@/components/shared/pull-to-refresh";
import { getIncome, deleteIncome, getIncomePeriodSummary } from "@/app/actions/income.actions";
import { PageHeader } from "@/components/shared/page-header";
import { Income } from "@/types";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { TrendingUp, Plus, Trash2, Pencil } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { AmountDisplay } from "@/components/shared/amount-display";
import { CategoryBadge } from "@/components/shared/category-badge";
import { formatDate } from "@/lib/utils/date";
import { AddIncomeDialog } from "@/components/income/add-income-dialog";
import { MobileLedgerPage } from "@/components/shared/mobile-ledger-page";
import { confirmIfNeeded } from "@/lib/preferences";
import { LEDGER_PAGE_SIZE } from "@/lib/utils/ledger";

export default function IncomePage() {
  const [incomeList, setIncomeList] = useState<Income[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [summaryKey, setSummaryKey] = useState(0);
  const [editingIncome, setEditingIncome] = useState<Income | undefined>();
  const hasMore = incomeList.length < totalCount;

  useEffect(() => {
    fetchIncome();
  }, []);

  const fetchIncome = async () => {
    setLoading(true);
    try {
      const result = await getIncome(LEDGER_PAGE_SIZE, 0);
      if (result.error) {
        toast.error(result.error);
      } else if (result.data) {
        setIncomeList(result.data);
        setTotalCount(result.count);
      }
    } catch {
      toast.error("Failed to load income");
    } finally {
      setLoading(false);
    }
  };

  // After an add or edit: reload the first page and the mobile period total.
  const refreshIncome = () => {
    fetchIncome();
    setSummaryKey((key) => key + 1);
  };

  // Reload this page's data when the user pulls to refresh.
  useRefreshListener(refreshIncome);

  const loadMoreIncome = async () => {
    setLoadingMore(true);
    try {
      const result = await getIncome(LEDGER_PAGE_SIZE, incomeList.length);
      if (result.error) {
        toast.error(result.error);
      } else if (result.data) {
        const page = result.data;
        setIncomeList((loaded) => [...loaded, ...page.filter((row) => !loaded.some((e) => e.id === row.id))]);
        setTotalCount(result.count);
      }
    } catch {
      toast.error("Failed to load more income");
    } finally {
      setLoadingMore(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirmIfNeeded("Are you sure you want to delete this income entry?")) {
      try {
        const result = await deleteIncome(id);
        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success("Income deleted successfully!");
          setIncomeList(incomeList.filter((e) => e.id !== id));
          setTotalCount((count) => Math.max(count - 1, 0));
          setSummaryKey((key) => key + 1);
        }
      } catch {
        toast.error("Failed to delete income");
      }
    }
  };

  return (
    <div className="page-enter">
      <div className="md:hidden">
        <MobileLedgerPage
          title="Income"
          entries={incomeList.map((income) => ({ ...income, detail: income.source }))}
          loading={loading}
          onDelete={handleDelete}
          onEdit={(entry) => {
            const income = incomeList.find((item) => item.id === entry.id);
            if (income) {
              setEditingIncome(income);
            }
          }}
          fetchPeriodSummary={getIncomePeriodSummary}
          refreshKey={summaryKey}
          hasMore={hasMore}
          loadingMore={loadingMore}
          onLoadMore={loadMoreIncome}
          addAction={
            <AddIncomeDialog
              onSuccess={refreshIncome}
              trigger={<button type="button" className="mobile-ledger-add"><Plus className="h-4 w-4" /> Add</button>}
            />
          }
        />
        {editingIncome && (
          <AddIncomeDialog
            income={editingIncome}
            onSuccess={refreshIncome}
            onClose={() => setEditingIncome(undefined)}
          />
        )}
      </div>

      <div className="hidden md:block">
        <PageHeader
          title="💰 Income"
          description="Track and manage all your income sources"
          action={<AddIncomeDialog onSuccess={refreshIncome} />}
        />

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-[68px] animate-pulse rounded-2xl bg-[rgba(120,120,128,0.12)]" />
            ))}
          </div>
        ) : incomeList.length === 0 ? (
          <EmptyState icon={TrendingUp} title="No income entries yet" description="Start tracking your income sources" />
        ) : (
        <div className="apple-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {incomeList.map((income) => (
                  <TableRow key={income.id}>
                    <TableCell className="text-[13px] text-[var(--text-tertiary)]">
                      {formatDate(income.date, "dd MMM yyyy")}
                    </TableCell>
                    <TableCell className="font-medium">{income.title}</TableCell>
                    <TableCell>
                      <CategoryBadge category={income.category} type="income" />
                    </TableCell>
                    <TableCell className="text-[13px] text-[var(--text-secondary)]">
                      {income.source || "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <AmountDisplay amount={income.amount} variant="success" />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${income.title}`}
                        onClick={() => setEditingIncome(income)}
                        className="h-8 w-8 text-[var(--apple-blue)]"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(income.id)}
                        className="h-8 w-8 text-[var(--apple-red)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
        </div>
        )}

        {!loading && hasMore && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <p className="text-[12px] text-[var(--text-tertiary)]">
              Showing {incomeList.length} of {totalCount}
            </p>
            <Button type="button" variant="outline" onClick={loadMoreIncome} disabled={loadingMore}>
              {loadingMore ? "Loading…" : "Load more"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
