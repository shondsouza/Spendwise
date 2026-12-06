'use client';

import React, { useMemo, useState } from 'react';
import { FileText, Upload, CheckCircle2, AlertTriangle, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils/currency';
import { formatDate } from '@/lib/utils/date';
import { cn } from '@/lib/utils/cn';
import { STATEMENT_CATEGORY_META, summarizeStatement } from '@/lib/loans/statement';
import type { StatementCategory, StatementEntry, UserLoan } from '@/types/loan.types';
import { ImportStatementDialog } from './import-statement-dialog';

interface LoanStatementSectionProps {
  loans: UserLoan[];
  entries: Record<string, StatementEntry[]>;
  /** false when the statement table is missing (migration not applied) */
  available: boolean;
  onChanged?: () => void;
}

const TONE: Record<string, { text: string; bg: string }> = {
  blue:   { text: 'var(--apple-blue)',   bg: 'rgba(0,122,255,0.10)' },
  orange: { text: 'var(--apple-orange)', bg: 'rgba(255,149,0,0.12)' },
  green:  { text: 'var(--apple-green)',  bg: 'rgba(52,199,89,0.12)' },
  purple: { text: 'var(--apple-purple)', bg: 'rgba(175,82,222,0.10)' },
  gray:   { text: 'var(--text-secondary)', bg: 'rgba(120,120,128,0.12)' },
};

type Filter = 'all' | 'interest' | 'disbursement' | 'subsidy' | 'other';
const FILTERS: { key: Filter; label: string; match: (c: StatementCategory) => boolean }[] = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'interest', label: 'Interest', match: (c) => c === 'interest' || c === 'interest_reversal' },
  { key: 'disbursement', label: 'Disbursements', match: (c) => c === 'disbursement' },
  { key: 'subsidy', label: 'Subsidy', match: (c) => c === 'subsidy' },
  {
    key: 'other',
    label: 'Other',
    match: (c) => !['interest', 'interest_reversal', 'disbursement', 'subsidy'].includes(c),
  },
];

const PAGE = 15;

export function LoanStatementSection({ loans, entries, available, onChanged }: LoanStatementSectionProps) {
  const [importLoan, setImportLoan] = useState<UserLoan | null>(null);
  const active = loans.filter((l) => l.status === 'active');
  if (active.length === 0) return null;

  return (
    <div className="space-y-4">
      {active.map((loan) => (
        <StatementCard
          key={loan.id}
          loan={loan}
          entries={entries[loan.id] ?? []}
          available={available}
          onImport={() => setImportLoan(loan)}
        />
      ))}

      {importLoan && (
        <ImportStatementDialog
          loan={importLoan}
          open={!!importLoan}
          onOpenChange={(o) => !o && setImportLoan(null)}
          onSuccess={onChanged}
        />
      )}
    </div>
  );
}

function StatementCard({
  loan,
  entries,
  available,
  onImport,
}: {
  loan: UserLoan;
  entries: StatementEntry[];
  available: boolean;
  onImport: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [visible, setVisible] = useState(PAGE);
  const summary = useMemo(() => (entries.length ? summarizeStatement(entries) : null), [entries]);

  const rows = useMemo(() => {
    const match = FILTERS.find((f) => f.key === filter)!.match;
    return [...entries].sort((a, b) => b.seq - a.seq).filter((e) => match(e.category));
  }, [entries, filter]);

  const header = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 flex-none text-[var(--apple-blue)]" />
          <h3 className="truncate text-[15px] font-bold text-[var(--text-primary)]">Bank statement</h3>
        </div>
        <p className="mt-0.5 truncate text-[12px] text-[var(--text-secondary)]">
          {loan.loan_name} · {loan.lender_name}
          {summary?.from && summary.to && ` · ${formatDate(summary.from)} → ${formatDate(summary.to)}`}
        </p>
      </div>
      {available && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onImport}
          className="flex-none gap-1 rounded-full text-[var(--apple-blue)]"
        >
          <Upload className="h-3.5 w-3.5" /> {entries.length ? 'Update' : 'Import'}
        </Button>
      )}
    </div>
  );

  if (!summary) {
    return (
      <div className="apple-card p-5">
        {header}
        <p className="mt-3 text-[13px] text-[var(--text-secondary)]">
          {available
            ? 'Import your lender’s statement to see every disbursement, interest debit and subsidy credit, and to check the bank’s running balance.'
            : 'Statement storage isn’t set up yet. Apply the migration supabase/migrations/20261117000000_loan_statement_entries.sql, then reload.'}
        </p>
      </div>
    );
  }

  const tiles = [
    { label: 'Disbursed', value: summary.disbursed, tone: 'blue' },
    { label: 'Interest charged', value: summary.interestCharged, tone: 'orange' },
    { label: 'Subsidy received', value: summary.subsidyReceived, tone: 'green' },
    { label: 'Closing balance', value: summary.closingBalance, tone: 'gray', sub: summary.to ? `as of ${formatDate(summary.to, 'dd MMM yy')}` : undefined },
  ];

  return (
    <div className="apple-card overflow-hidden">
      <div className="h-1 w-full bg-gradient-to-r from-[var(--apple-blue)] to-[var(--apple-green)]" />
      <div className="space-y-5 p-5">
        {header}

        {/* Totals */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className="rounded-2xl px-3.5 py-3" style={{ background: TONE[t.tone].bg }}>
              <span className="text-[10px] font-bold uppercase tracking-[0.45px]" style={{ color: TONE[t.tone].text }}>
                {t.label}
              </span>
              <p className="mt-1 truncate text-[16px] font-extrabold tracking-[-0.4px] text-[var(--text-primary)] tabular-nums">
                {formatCurrency(t.value)}
              </p>
              {t.sub && <p className="text-[11px] text-[var(--text-tertiary)]">{t.sub}</p>}
            </div>
          ))}
        </div>

        {/* Reconciliation */}
        <div className="space-y-1.5 text-[12px]">
          {summary.balanceMismatches.length === 0 ? (
            <p className="flex items-center gap-1.5 text-[var(--apple-green)]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              All {entries.length} running balances add up · debits {formatCurrency(summary.totalDebits)} · credits{' '}
              {formatCurrency(summary.totalCredits)}
            </p>
          ) : (
            <p className="flex items-center gap-1.5 text-[var(--apple-orange)]">
              <AlertTriangle className="h-3.5 w-3.5" />
              Running balance doesn’t follow on {summary.balanceMismatches.length} line
              {summary.balanceMismatches.length > 1 ? 's' : ''}
            </p>
          )}
          <p className="text-[var(--text-secondary)]">
            {formatCurrency(summary.disbursed)} disbursed + {formatCurrency(summary.interestCharged)} interest −{' '}
            {formatCurrency(summary.subsidyReceived)} subsidy
            {summary.ownRepayments > 0 && <> − {formatCurrency(summary.ownRepayments)} your payments</>} ={' '}
            <span className="font-semibold text-[var(--text-primary)]">
              {formatCurrency(summary.disbursed + summary.interestCharged - summary.subsidyReceived - summary.ownRepayments)}
            </span>
          </p>
        </div>

        {/* Year by year */}
        <div>
          <h4 className="mb-2 text-[12px] font-bold uppercase tracking-[0.5px] text-[var(--text-secondary)]">
            Interest vs subsidy by year
          </h4>
          <div className="overflow-x-auto rounded-xl border border-[var(--separator)]">
            <table className="w-full min-w-[420px] text-[12px] tabular-nums">
              <thead>
                <tr className="text-left text-[var(--text-tertiary)]">
                  <th className="px-3 py-2 font-semibold">Year</th>
                  <th className="px-3 py-2 text-right font-semibold">Disbursed</th>
                  <th className="px-3 py-2 text-right font-semibold">Interest</th>
                  <th className="px-3 py-2 text-right font-semibold">Subsidy</th>
                </tr>
              </thead>
              <tbody>
                {summary.years.map((y) => (
                  <tr key={y.label} className="border-t border-[var(--separator)]">
                    <td className="px-3 py-2 font-medium text-[var(--text-primary)]">{y.label}</td>
                    <td className="px-3 py-2 text-right text-[var(--text-secondary)]">{y.disbursed ? formatCurrency(y.disbursed) : '—'}</td>
                    <td className="px-3 py-2 text-right text-[var(--text-primary)]">{formatCurrency(y.interest)}</td>
                    <td className="px-3 py-2 text-right" style={{ color: y.subsidy ? 'var(--apple-green)' : 'var(--text-tertiary)' }}>
                      {y.subsidy ? formatCurrency(y.subsidy) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--text-tertiary)]">
            Grouped by posting date (April–March). Subsidy is usually credited a year after the interest it covers.
          </p>
        </div>

        {/* Transactions */}
        <div>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => {
                  setFilter(f.key);
                  setVisible(PAGE);
                }}
                className={cn(
                  'rounded-full px-3 py-1 text-[12px] font-semibold transition-colors',
                  filter === f.key
                    ? 'bg-[var(--apple-blue)] text-white'
                    : 'bg-[rgba(120,120,128,0.10)] text-[var(--text-secondary)] hover:bg-[rgba(120,120,128,0.16)]',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <ul className="divide-y divide-[var(--separator)] rounded-xl border border-[var(--separator)]">
            {rows.slice(0, visible).map((e) => {
              const meta = STATEMENT_CATEGORY_META[e.category];
              const isCredit = Number(e.credit) > 0;
              return (
                <li key={e.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] tabular-nums text-[var(--text-secondary)]">
                        {formatDate(e.txn_date)}
                      </span>
                      <span
                        className="rounded-full px-2 py-px text-[10px] font-bold"
                        style={{ color: TONE[meta.tone].text, background: TONE[meta.tone].bg }}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-[var(--text-primary)]" title={e.particulars}>
                      {e.particulars}
                    </p>
                  </div>
                  <div className="flex-none text-right tabular-nums">
                    <p
                      className="text-[13px] font-semibold"
                      style={{ color: isCredit ? 'var(--apple-green)' : 'var(--text-primary)' }}
                    >
                      {isCredit ? '−' : '+'}
                      {formatCurrency(isCredit ? Number(e.credit) : Number(e.debit))}
                    </p>
                    <p className="text-[11px] text-[var(--text-tertiary)]">{formatCurrency(Number(e.balance))}</p>
                  </div>
                </li>
              );
            })}
            {rows.length === 0 && (
              <li className="px-3 py-4 text-center text-[12px] text-[var(--text-tertiary)]">No lines of this type</li>
            )}
          </ul>

          {rows.length > visible && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setVisible((v) => v + PAGE * 4)}
              className="mt-2 w-full gap-1 rounded-full text-[var(--apple-blue)]"
            >
              Show more ({rows.length - visible} left) <ChevronDown className="h-3.5 w-3.5" />
            </Button>
          )}
          <p className="mt-1.5 text-[11px] text-[var(--text-tertiary)]">
            Newest first. Amounts add to (+) or reduce (−) the loan balance; the smaller figure is the balance after.
          </p>
        </div>
      </div>
    </div>
  );
}
