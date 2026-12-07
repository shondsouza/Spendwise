"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils/currency";
import { formatDateShort } from "@/lib/utils/date";
import { getLedgerPeriod, type LedgerRange } from "@/lib/utils/ledger";
import { formatLedgerTotal } from "@/lib/utils/ledger-format";

export interface LedgerPeriodSummary {
  total: number;
  count: number;
}

export interface MobileLedgerEntry {
  id: string;
  title: string;
  amount: number;
  category: string;
  date: string;
  detail?: string;
}

interface MobileLedgerPageProps {
  title: "Income" | "Expenses";
  entries: MobileLedgerEntry[];
  addAction: React.ReactNode;
  onDelete: (id: string) => void;
  onEdit?: (entry: MobileLedgerEntry) => void;
  loading?: boolean;
  /** Totals the whole period on the server, so the figure isn't limited to the loaded page. */
  fetchPeriodSummary: (
    startDate: string,
    endDate: string
  ) => Promise<{ data: LedgerPeriodSummary | null; error: string | null }>;
  /** Change this to re-fetch the period total (after a reload, add, edit or delete). */
  refreshKey: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

export function MobileLedgerPage({
  title,
  entries,
  addAction,
  onDelete,
  onEdit,
  loading,
  fetchPeriodSummary,
  refreshKey,
  hasMore,
  loadingMore,
  onLoadMore,
}: MobileLedgerPageProps) {
  const isIncome = title === "Income";
  const [range, setRange] = useState<LedgerRange>("Week");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [summary, setSummary] = useState<LedgerPeriodSummary | null>(null);
  const { startDate, endDate } = getLedgerPeriod(range);

  useEffect(() => {
    let cancelled = false;
    setSummary(null);
    fetchPeriodSummary(startDate, endDate)
      .then((result) => {
        if (cancelled) return;
        if (result.error) {
          toast.error(result.error);
        } else {
          setSummary(result.data);
        }
      })
      .catch(() => {
        if (!cancelled) toast.error(`Failed to load ${title.toLowerCase()} total`);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchPeriodSummary, startDate, endDate, refreshKey, title]);

  // Entries arrive newest first, so the loaded ones in this period are its most recent entries.
  const periodEntries = useMemo(
    () => entries.filter((entry) => entry.date >= startDate && entry.date <= endDate),
    [entries, startDate, endDate]
  );
  const totalLabel = summary ? formatCurrency(summary.total) : "Loading total";
  const displayedTotal = summary ? formatLedgerTotal(summary.total, range === "Year") : "…";
  const countLabel = summary
    ? summary.count
      ? `${summary.count} ${summary.count === 1 ? "entry" : "entries"}`
      : "No entries"
    : "…";
  // More of this period may still be unloaded: offer to fetch the next page.
  const showLoadMore = !loading && hasMore && (!summary || periodEntries.length < summary.count);

  return (
    <div className="mobile-ledger-page md:hidden">
      {/* The app header already shows the title; this is a bottom-nav tab, so no back button. */}
      <h1 className="sr-only">{title}</h1>

      <div className="mobile-ledger-range" role="tablist" aria-label="Time range">
        {(["Week", "Month", "Year"] as const).map((option) => (
          <button
            key={option}
            type="button"
            className={range === option ? "active" : undefined}
            role="tab"
            aria-selected={range === option}
            onClick={() => setRange(option)}
          >
            {option}
          </button>
        ))}
      </div>

      <section className={`mobile-ledger-total ${isIncome ? "income" : "expense"}`}>
        <div className="mobile-ledger-total-heading">
          <p>Total {title}</p>
          <span>{countLabel}</span>
        </div>
        <strong title={totalLabel}>{summary ? (isIncome ? "+" : "-") : ""}{displayedTotal}</strong>
        <small>{isIncome ? "Money received this period" : "Money spent this period"}</small>
      </section>

      <div className="mobile-ledger-list-heading">
        <h2>Recent Transactions</h2>
        {addAction || <button type="button" className="mobile-ledger-add"><Plus className="h-4 w-4" /> Add</button>}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((item) => <div key={item} className="mobile-ledger-skeleton" />)}
        </div>
      ) : periodEntries.length ? (
        <div className="mobile-ledger-entries">
          {periodEntries.map((entry) => (
            <article className="mobile-ledger-entry" key={entry.id}>
              <span className={`mobile-ledger-entry-icon ${isIncome ? "income" : "expense"}`}>
                {isIncome ? <ArrowDown className="h-5 w-5" /> : <ArrowUp className="h-5 w-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <h3>{entry.title}</h3>
                <p>{entry.category} · {formatDateShort(entry.date)}{entry.detail ? ` · ${entry.detail}` : ""}</p>
              </div>
              <div className="mobile-ledger-entry-actions relative">
                <strong className={isIncome ? "income" : "expense"}>{isIncome ? "+" : "-"}{formatCurrency(entry.amount)}</strong>
                <button
                  type="button"
                  aria-label={`Actions for ${entry.title}`}
                  aria-expanded={openMenuId === entry.id}
                  onClick={() => setOpenMenuId(openMenuId === entry.id ? null : entry.id)}
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
                {openMenuId === entry.id && (
                  <div className="absolute right-0 top-full z-20 mt-1 min-w-28 glass-menu rounded-xl p-1">
                    {onEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onEdit(entry);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[var(--apple-blue)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        onDelete(entry.id);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[var(--apple-red)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mobile-ledger-empty">
          <Wallet className="h-6 w-6" />
          <p>No {title.toLowerCase()} entries for this {range.toLowerCase()}</p>
          <span>Try another time range or add a new entry.</span>
        </div>
      )}

      {showLoadMore && onLoadMore && (
        <Button
          type="button"
          variant="outline"
          className="mt-3 h-11 w-full"
          onClick={onLoadMore}
          disabled={loadingMore}
        >
          {loadingMore ? "Loading…" : "Load more"}
        </Button>
      )}
    </div>
  );
}
