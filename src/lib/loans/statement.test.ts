// Run: npx tsx --tsconfig tsconfig.json src/lib/loans/statement.test.ts
import assert from 'node:assert/strict';
import {
  classifyStatementLine,
  findBalanceMismatches,
  parseStatementCsv,
  summarizeStatement,
} from './statement';
import type { StatementEntry } from '@/types/loan.types';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

console.log('Running statement tests...');

// A synthetic statement shaped like an Indian bank education-loan account:
// two tranches, monthly SI debits, an auto-collection that was later reversed,
// interest reversals, and CSIS subsidy credits (one with a truncated "-C" tag).
const CSV = `date,particulars,debit,credit,balance
03-11-2022,Loan Disbursement Debit,"1,00,000.00",,"1,00,000.00Dr"
20-11-2022,Int.:20-10-2022 to 19-11-2022,500,,100500
20-11-2022,Loan Coll. From 1234,,500,100000
20-12-2022,Int.:20-11-2022 to 19-12-2022,850,,100850
27-03-2023,Loan Recovery Reversal From : 1234,500,,101350
27-03-2023,Cr. to loan a/c. due to int. reversal.,,850,100500
27-03-2023,Cr. to loan a/c. due to int. reversal.,,500,100000
27-03-2023,Int.:20-10-2022 to 26-03-2023,4000,,104000
06-10-2023,NACH/LON/111/222-CS HYDERABAD ELECTRONIC PAYMENTS CELL,,4000,100000
30-10-2023,Loan Disbursement Debit,100000,,200000
20-11-2023,Int.:20-10-2023 to 19-11-2023,1700,,201700
27-03-2025,NACH/LON/333/444-C HYDERABAD,,1700,200000
15-04-2025,NEFT repayment from savings,,5000,195000`;

test('parses header, Indian-format amounts and Dr suffixes, DD-MM-YYYY dates', () => {
  const { rows, balanceMismatches } = parseStatementCsv(CSV);
  assert.equal(rows.length, 13);
  assert.deepEqual(rows[0], {
    seq: 1,
    txn_date: '2022-11-03',
    particulars: 'Loan Disbursement Debit',
    debit: 100000,
    credit: 0,
    balance: 100000,
    category: 'disbursement',
  });
  assert.deepEqual(balanceMismatches, []);
});

test('classifies every kind of statement line', () => {
  const cats = parseStatementCsv(CSV).rows.map((r) => r.category);
  assert.deepEqual(cats, [
    'disbursement',
    'interest',
    'collection',
    'interest',
    'collection_reversal',
    'interest_reversal',
    'interest_reversal',
    'interest',
    'subsidy',
    'disbursement',
    'interest',
    'subsidy', // truncated "-C" tag still recognised
    'repayment',
  ]);
});

test('subsidy detection needs a credit; CSIS/subsidy wording is enough', () => {
  assert.equal(classifyStatementLine('NACH/LON/1/2-CSIS/9', 0, 100), 'subsidy');
  assert.equal(classifyStatementLine('Interest subsidy credit', 0, 100), 'subsidy');
  assert.equal(classifyStatementLine('NACH debit for EMI', 5000, 0), 'other');
  assert.equal(classifyStatementLine('UPI/repayment', 0, 5000), 'repayment');
});

test('headerless CSV uses default column order', () => {
  const { rows } = parseStatementCsv('01/04/2024,Loan Disbursement Debit,5000,,5000');
  assert.equal(rows[0].txn_date, '2024-04-01');
  assert.equal(rows[0].debit, 5000);
});

test('header matching does not confuse "description" with the credit column', () => {
  const { rows } = parseStatementCsv('date,description,debit,credit,balance\n01-04-2024,Disbursement,5000,,5000');
  assert.equal(rows[0].particulars, 'Disbursement');
  assert.equal(rows[0].credit, 0);
});

test('reports bad lines with their line number', () => {
  assert.throws(() => parseStatementCsv('date,particulars,debit,credit,balance\n31-31-x,Foo,1,,1'), /Line 1: .*not a date/);
  assert.throws(() => parseStatementCsv('date,particulars,debit,credit,balance\n01-01-2024,Foo,abc,,1'), /Line 1: .*not an amount/);
  assert.throws(() => parseStatementCsv('   '), /at least one/);
});

test('flags a running balance that does not follow, once per typo', () => {
  const rows = [
    { debit: 100, credit: 0, balance: 100 },
    { debit: 50, credit: 0, balance: 160 }, // typo: should be 150
    { debit: 10, credit: 0, balance: 170 }, // follows from the typo'd value
  ];
  assert.deepEqual(findBalanceMismatches(rows), [2]);
});

test('summary reconciles disbursed + interest − subsidy − own payments = closing', () => {
  const entries: StatementEntry[] = parseStatementCsv(CSV).rows.map((r) => ({
    ...r,
    id: String(r.seq),
    loan_id: 'loan',
    user_id: 'user',
    created_at: '',
  }));
  const s = summarizeStatement(entries);
  assert.equal(s.disbursed, 200000);
  // 500 + 850 + 4000 + 1700 debited, 850 + 500 reversed
  assert.equal(s.interestCharged, 5700);
  assert.equal(s.subsidyReceived, 5700);
  // collection 500 − reversal 500 + repayment 5000
  assert.equal(s.ownRepayments, 5000);
  assert.equal(s.closingBalance, 195000);
  assert.equal(s.disbursed + s.interestCharged - s.subsidyReceived - s.ownRepayments, s.closingBalance);
  assert.equal(s.from, '2022-11-03');
  assert.equal(s.to, '2025-04-15');
  assert.deepEqual(
    s.years.map((y) => [y.label, y.interest, y.subsidy, y.disbursed]),
    [
      ['FY 2022-23', 4000, 0, 100000],
      ['FY 2023-24', 1700, 4000, 100000],
      ['FY 2024-25', 0, 1700, 0],
      ['FY 2025-26', 0, 0, 0],
    ],
  );
});

console.log(`All ${passed} statement tests passed.`);
