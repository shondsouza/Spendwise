'use client';

import React, { useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2, Upload } from 'lucide-react';
import { importLoanStatement } from '@/app/actions/loan.actions';
import { parseStatementCsv, type ParsedStatement } from '@/lib/loans/statement';
import { formatCurrency } from '@/lib/utils/currency';
import { formatDate } from '@/lib/utils/date';
import type { UserLoan } from '@/types/loan.types';

interface ImportStatementDialogProps {
  loan: UserLoan;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

const EXAMPLE = `date,particulars,debit,credit,balance
03-11-2022,Loan Disbursement Debit,120000,,120000
19-11-2022,Int.:20-10-2022 to 19-11-2022,598,,120598`;

export function ImportStatementDialog({ loan, open, onOpenChange, onSuccess }: ImportStatementDialogProps) {
  const [text, setText] = useState('');
  const [syncOutstanding, setSyncOutstanding] = useState(true);
  const [saving, setSaving] = useState(false);

  const parsed = useMemo<{ result: ParsedStatement | null; error: string | null }>(() => {
    if (!text.trim()) return { result: null, error: null };
    try {
      return { result: parseStatementCsv(text), error: null };
    } catch (e) {
      return { result: null, error: (e as Error).message };
    }
  }, [text]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) {
      toast.error('File is too large (max 2 MB)');
      return;
    }
    setText(await file.text());
  };

  const handleImport = async () => {
    if (!parsed.result) return;
    setSaving(true);
    const res = await importLoanStatement(loan.id, parsed.result.rows, { syncOutstanding });
    setSaving(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(`Imported ${res.data?.count} statement lines`);
    setText('');
    onOpenChange(false);
    onSuccess?.();
  };

  const rows = parsed.result?.rows ?? [];
  const last = rows[rows.length - 1];
  const mismatches = parsed.result?.balanceMismatches ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-bg)] p-6 shadow-2xl backdrop-blur-2xl">
        <DialogHeader>
          <DialogTitle className="text-[17px] font-semibold text-[var(--text-primary)]">
            Import bank statement
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[var(--text-secondary)]">
            Paste CSV with columns <span className="font-mono text-[12px]">date, particulars, debit, credit, balance</span>.
            This replaces any statement already saved for {loan.loan_name}.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-3">
          <Textarea
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={EXAMPLE}
            className="font-mono text-[12px] leading-relaxed"
            spellCheck={false}
          />

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-[var(--apple-blue)]">
            <Upload className="h-3.5 w-3.5" /> Choose a .csv file
            <input
              type="file"
              accept=".csv,text/csv,text/plain"
              className="sr-only"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>

          {parsed.error && (
            <p className="flex items-start gap-1.5 rounded-xl bg-[rgba(255,59,48,0.08)] px-3 py-2 text-[12px] text-[var(--apple-red)]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none" /> {parsed.error}
            </p>
          )}

          {parsed.result && last && (
            <div className="space-y-2 rounded-xl border border-[var(--separator)] px-3.5 py-3 text-[12px] text-[var(--text-secondary)]">
              <p>
                <span className="font-semibold text-[var(--text-primary)]">{rows.length} lines</span>{' '}
                · {formatDate(rows[0].txn_date)} → {formatDate(last.txn_date)} · closing{' '}
                <span className="font-semibold text-[var(--text-primary)]">{formatCurrency(last.balance)}</span>
              </p>
              {mismatches.length === 0 ? (
                <p className="flex items-center gap-1.5 text-[var(--apple-green)]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Every running balance adds up
                </p>
              ) : (
                <p className="flex items-start gap-1.5 text-[var(--apple-orange)]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none" />
                  Balance doesn&apos;t follow on line{mismatches.length > 1 ? 's' : ''} {mismatches.slice(0, 8).join(', ')}
                  {mismatches.length > 8 ? '…' : ''}. Check for a typo before importing.
                </p>
              )}
            </div>
          )}

          <label className="flex items-start gap-2.5 text-[13px] text-[var(--text-secondary)]">
            <Checkbox
              checked={syncOutstanding}
              onCheckedChange={(v) => setSyncOutstanding(v === true)}
              className="mt-0.5"
            />
            <span>
              Set the loan&apos;s current outstanding to the closing balance
              {last ? ` (${formatCurrency(last.balance)} as of ${formatDate(last.txn_date)})` : ''}
            </span>
          </label>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="rounded-full">
            Cancel
          </Button>
          <Button
            onClick={handleImport}
            disabled={!parsed.result || saving}
            className="rounded-full bg-[var(--apple-blue)] font-semibold text-white hover:bg-[#0071f0]"
          >
            {saving ? 'Importing…' : `Import ${rows.length || ''} lines`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
