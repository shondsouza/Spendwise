import type { MoneyTaken, TakenRepayment } from '@/types/money.types';

const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

export type CalcResult = {
  outstanding: number;
  totalInterestAccrued: number;
  phase: 'simple' | 'compound' | 'none';
  phaseLabel: string;
};

function toDate(input: string | Date) {
  return input instanceof Date ? input : new Date(input);
}

function addYearsUTC(date: Date, years: number) {
  const result = new Date(date.getTime());
  result.setUTCFullYear(result.getUTCFullYear() + years);
  return result;
}

/** Years elapsed from `start` to `date`, counting whole anniversaries plus a fraction of the current year. */
function yearsSince(start: Date, date: Date) {
  if (date.getTime() <= start.getTime()) return 0;
  let whole = date.getUTCFullYear() - start.getUTCFullYear();
  if (addYearsUTC(start, whole).getTime() > date.getTime()) whole -= 1;
  const anchor = addYearsUTC(start, whole);
  const next = addYearsUTC(start, whole + 1);
  return whole + (date.getTime() - anchor.getTime()) / (next.getTime() - anchor.getTime());
}

export function calculateLoanBalance(
  entry: MoneyTaken,
  repayments: TakenRepayment[] = [],
  asOfDate?: Date
): CalcResult {
  const asOf = asOfDate ? toDate(asOfDate) : new Date();

  const principal = Number(entry.amount || 0);
  if (!entry.has_interest) {
    const totalPaid = (repayments || []).reduce((s, r) => s + Number(r.amount), 0);
    const outstanding = Math.max(0, principal - totalPaid);
    return {
      outstanding: Number(outstanding.toFixed(2)),
      totalInterestAccrued: 0,
      phase: 'none',
      phaseLabel: 'No interest',
    };
  }

  const simpleRate = Number(entry.simple_interest_rate ?? 0) / 100;
  const simpleYears = Number(entry.simple_interest_years ?? 0);
  const compoundRate = Number(entry.compound_interest_rate ?? 0) / 100;
  const freq = Number(entry.compounding_frequency || 1);
  const totalTenure = Number(entry.total_tenure_years ?? 0);

  const startDate = toDate(entry.taken_date);
  const simpleEndDate = addYearsUTC(startDate, simpleYears);
  const tenureEndDate = addYearsUTC(startDate, totalTenure);
  // Interest accrues only up to today (asOf), and never past the end of the tenure.
  const capDate = asOf < tenureEndDate ? asOf : tenureEndDate;

  // Sort repayments ascending
  const reps = [...(repayments || [])].sort(
    (a, b) => new Date(a.paid_date).getTime() - new Date(b.paid_date).getTime()
  );

  // Simple interest is charged on principal only and kept in `accruedInterest`;
  // it is added to the principal (capitalised) when the compound phase starts.
  let balance = principal;
  let accruedInterest = 0;
  let totalInterest = 0;
  let capitalised = false;
  let cursor = startDate;

  const accrueTo = (date: Date) => {
    const target = date < capDate ? date : capDate;
    if (target.getTime() <= cursor.getTime()) return;

    if (cursor < simpleEndDate) {
      const simpleTo = target < simpleEndDate ? target : simpleEndDate;
      const years = yearsSince(startDate, simpleTo) - yearsSince(startDate, cursor);
      const interest = balance * simpleRate * years;
      accruedInterest += interest;
      totalInterest += interest;
      cursor = simpleTo;
    }

    if (cursor.getTime() >= simpleEndDate.getTime() && !capitalised) {
      balance += accruedInterest;
      accruedInterest = 0;
      capitalised = true;
    }

    if (cursor < target) {
      const years = yearsSince(startDate, target) - yearsSince(startDate, cursor);
      if (compoundRate > 0 && balance > 0) {
        const newBalance = balance * Math.pow(1 + compoundRate / freq, years * freq);
        totalInterest += newBalance - balance;
        balance = newBalance;
      }
      cursor = target;
    }
  };

  for (const r of reps) {
    accrueTo(new Date(r.paid_date));
    // A repayment settles accrued interest first, then principal.
    let amount = Number(r.amount);
    const towardsInterest = Math.min(accruedInterest, amount);
    accruedInterest -= towardsInterest;
    amount -= towardsInterest;
    balance = Math.max(0, balance - amount);
  }
  accrueTo(capDate);

  // Round
  const outstanding = Number((balance + accruedInterest).toFixed(2));

  // Determine phase and label at asOf
  let phase: CalcResult['phase'] = 'none';
  let phaseLabel = 'No interest';

  if (asOf <= simpleEndDate) {
    phase = 'simple';
    const yrsLeft = (simpleEndDate.getTime() - asOf.getTime()) / MS_PER_YEAR;
    phaseLabel = `Simple Interest — ${yrsLeft.toFixed(1)} yrs left in this phase`;
  } else if (asOf > simpleEndDate && asOf <= tenureEndDate) {
    phase = 'compound';
    const sinceCompound = (asOf.getTime() - simpleEndDate.getTime()) / MS_PER_YEAR;
    const compoundTotal = totalTenure - simpleYears;
    const yearNum = Math.min(Math.max(Math.floor(sinceCompound) + 1, 1), Math.max(compoundTotal, 1));
    phaseLabel = `Compound Interest — Year ${yearNum} of ${compoundTotal}`;
  } else {
    phase = 'none';
    phaseLabel = 'Tenure ended';
    if (outstanding > 0) phaseLabel = 'Tenure ended — Overdue';
  }

  return {
    outstanding,
    totalInterestAccrued: Number(totalInterest.toFixed(2)),
    phase,
    phaseLabel,
  };
}
