// ============================================================
// LOAN BANK STATEMENT — parsing, classification and summaries
// ============================================================

import type { StatementCategory, StatementEntry, StatementEntryInput } from '@/types/loan.types';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Guess what a statement line is from its narration (tuned on Indian bank formats). */
export function classifyStatementLine(particulars: string, debit: number, credit: number): StatementCategory {
  const p = particulars.toLowerCase();
  if (p.includes('disbursement')) return 'disbursement';
  if (p.includes('int. reversal') || p.includes('interest reversal')) return 'interest_reversal';
  if (p.includes('recovery reversal')) return 'collection_reversal';
  // CSIS / interest-subsidy credits arrive via NACH from the government payments
  // cell, tagged -CSIS, -CS or (when the narration is cut short) just -C.
  // Checked before the generic interest rule: "Interest subsidy" mentions interest.
  if (
    credit > 0 &&
    (p.includes('csis') || p.includes('subsidy') || p.includes('payments cell') ||
      /nach\/lon\/\S*-cs?(is)?\b/.test(p))
  ) return 'subsidy';
  if (/\bint\.?\s*:/.test(p) || p.includes('interest')) return credit > 0 && debit === 0 ? 'interest_reversal' : 'interest';
  if (p.includes('loan coll')) return 'collection';
  if (credit > 0) return 'repayment';
  return 'other';
}

export const STATEMENT_CATEGORY_META: Record<StatementCategory, { label: string; tone: string }> = {
  disbursement:        { label: 'Disbursement',        tone: 'blue' },
  interest:            { label: 'Interest',            tone: 'orange' },
  interest_reversal:   { label: 'Interest reversal',   tone: 'gray' },
  subsidy:             { label: 'Subsidy',             tone: 'green' },
  collection:          { label: 'Auto-collection',     tone: 'purple' },
  collection_reversal: { label: 'Collection reversal', tone: 'gray' },
  repayment:           { label: 'Repayment',           tone: 'green' },
  other:               { label: 'Other',               tone: 'gray' },
};

/** Parses "1,20,000.00", "1,20,000.00Dr", "" → number. */
function parseAmount(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[₹,\s]/g, '').replace(/(dr|cr)$/i, '');
  if (cleaned === '' || cleaned === '-') return 0;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) throw new Error(`"${raw}" is not an amount`);
  return round2(n);
}

/** True for a real calendar date written as YYYY-MM-DD (rejects e.g. 2025-02-31). */
export function isCalendarDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

/** Accepts DD-MM-YYYY, DD/MM/YYYY or YYYY-MM-DD → YYYY-MM-DD. */
function parseDate(raw: string): string {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let iso: string | null = null;
  if (m) iso = s;
  else {
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (m) iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  if (iso === null) throw new Error(`"${raw}" is not a date (use DD-MM-YYYY)`);
  if (!isCalendarDate(iso)) throw new Error(`"${raw}" is not a real calendar date`);
  return iso;
}

/** Minimal CSV line splitter that honours double-quoted fields. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted;
    } else if (ch === ',' && !quoted) {
      out.push(cur); cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

export interface ParsedStatement {
  rows: StatementEntryInput[];
  /** 1-based row numbers whose balance does not follow from the previous row */
  balanceMismatches: number[];
}

/**
 * Parses statement CSV with columns: date, particulars, debit, credit, balance
 * (header row optional, any order when a header is present).
 */
export function parseStatementCsv(text: string): ParsedStatement {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) throw new Error('Paste at least one statement line');

  let cols = { date: 0, particulars: 1, debit: 2, credit: 3, balance: 4 };
  const first = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  if (first.includes('date') || first.includes('particulars')) {
    const find = (...names: string[]) => first.findIndex((h) => names.some((n) => h.includes(n)));
    cols = {
      date: find('date'),
      particulars: find('particular', 'narration', 'description'),
      debit: find('debit', 'withdrawal'),
      credit: find('credit', 'deposit'),
      balance: find('balance'),
    };
    if (Object.values(cols).some((i) => i < 0)) {
      throw new Error('Header needs date, particulars, debit, credit and balance columns');
    }
    lines.shift();
  }

  const rows: StatementEntryInput[] = lines.map((line, idx) => {
    const c = splitCsvLine(line);
    try {
      const debit = parseAmount(c[cols.debit]);
      const credit = parseAmount(c[cols.credit]);
      const particulars = c[cols.particulars] ?? '';
      return {
        seq: idx + 1,
        txn_date: parseDate(c[cols.date] ?? ''),
        particulars,
        debit,
        credit,
        balance: parseAmount(c[cols.balance]),
        category: classifyStatementLine(particulars, debit, credit),
      };
    } catch (e) {
      throw new Error(`Line ${idx + 1}: ${(e as Error).message}`);
    }
  });

  return { rows, balanceMismatches: findBalanceMismatches(rows) };
}

/** Rows whose balance ≠ previous balance + debit − credit (first row starts from 0). */
export function findBalanceMismatches(rows: Pick<StatementEntryInput, 'debit' | 'credit' | 'balance'>[]): number[] {
  const bad: number[] = [];
  let running = 0;
  rows.forEach((r, i) => {
    running = round2(running + r.debit - r.credit);
    if (Math.abs(running - r.balance) > 0.01) {
      bad.push(i + 1);
      running = r.balance; // resync so one typo is reported once
    }
  });
  return bad;
}

export interface StatementYear {
  label: string;       // "FY 2025-26"
  interest: number;    // interest debited minus interest reversals
  subsidy: number;
  disbursed: number;
}

export interface StatementSummary {
  from: string | null;
  to: string | null;
  closingBalance: number;
  totalDebits: number;
  totalCredits: number;
  disbursed: number;
  interestCharged: number;  // net of interest reversals
  subsidyReceived: number;
  ownRepayments: number;    // repayments + net auto-collections
  netInterestBorne: number; // interest charged − subsidy − own repayments of interest
  years: StatementYear[];
  balanceMismatches: number[];
}

function financialYear(isoDate: string): string {
  const [y, m] = isoDate.split('-').map(Number);
  const start = m >= 4 ? y : y - 1;
  return `FY ${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export function summarizeStatement(entries: StatementEntry[]): StatementSummary {
  const sorted = [...entries].sort((a, b) => a.seq - b.seq);
  const sum = (cat: StatementCategory, side: 'debit' | 'credit') =>
    round2(sorted.filter((e) => e.category === cat).reduce((s, e) => s + Number(e[side]), 0));

  const interestCharged = round2(sum('interest', 'debit') - sum('interest_reversal', 'credit'));
  const subsidyReceived = sum('subsidy', 'credit');
  const ownRepayments = round2(
    sum('repayment', 'credit') + sum('collection', 'credit') - sum('collection_reversal', 'debit'),
  );

  const yearMap = new Map<string, StatementYear>();
  for (const e of sorted) {
    const label = financialYear(e.txn_date);
    const y = yearMap.get(label) ?? { label, interest: 0, subsidy: 0, disbursed: 0 };
    if (e.category === 'interest') y.interest += Number(e.debit);
    if (e.category === 'interest_reversal') y.interest -= Number(e.credit);
    if (e.category === 'subsidy') y.subsidy += Number(e.credit);
    if (e.category === 'disbursement') y.disbursed += Number(e.debit);
    yearMap.set(label, y);
  }

  return {
    from: sorted[0]?.txn_date ?? null,
    to: sorted[sorted.length - 1]?.txn_date ?? null,
    closingBalance: Number(sorted[sorted.length - 1]?.balance ?? 0),
    totalDebits: round2(sorted.reduce((s, e) => s + Number(e.debit), 0)),
    totalCredits: round2(sorted.reduce((s, e) => s + Number(e.credit), 0)),
    disbursed: sum('disbursement', 'debit'),
    interestCharged,
    subsidyReceived,
    ownRepayments,
    netInterestBorne: round2(interestCharged - subsidyReceived - ownRepayments),
    years: [...yearMap.values()].map((y) => ({
      ...y,
      interest: round2(y.interest),
      subsidy: round2(y.subsidy),
      disbursed: round2(y.disbursed),
    })),
    balanceMismatches: findBalanceMismatches(
      sorted.map((e) => ({ debit: Number(e.debit), credit: Number(e.credit), balance: Number(e.balance) })),
    ),
  };
}
