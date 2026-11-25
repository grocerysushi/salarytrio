// A federal return on wages, for tax years 2026 and 2027: the standard deduction, the
// 2025–2028 deductions for tips, overtime, seniors and new car loan interest (Schedule 1-A),
// the child tax credit with its refundable part, the credit for other dependents and the
// earned income credit, worked out the way the IRS Tax Table and EIC table do. Used by the
// refund calculator (2026 return) and the W-4 calculator (2027 withholding). Integer cents
// with BigInt. Brackets and standard deductions come from src/federal-brackets.mjs (checked
// against the IRS tables); the other figures are below with their sources. build.mjs inlines
// this file into those pages and test.mjs checks it against hand-worked returns.
import { FEDERAL_YEARS, RATES } from './federal-brackets.mjs';

const c = (dollarsValue) => BigInt(Math.round(Number(dollarsValue) * 100));
const pos = (n) => (n > 0n ? n : 0n);
const lesser = (a, b) => (a < b ? a : b);
const rd = (n, d) => (n * 2n + d) / (2n * d);
function pct(amount, pctText) {
  const [whole, frac = ''] = String(pctText).split('.');
  return rd(amount * (BigInt(whole) * 10000n + BigInt(frac.padEnd(4, '0').slice(0, 4))), 1000000n);
}

// Per-year figures: Rev. Proc. 2025-32 (2026) and 2026-35 (2027), sections on the earned
// income credit, child tax credit and the additional standard deduction; EIC rates from
// IRC 32(b)(1). EIC arrays are indexed by qualifying children (0, 1, 2, 3 or more).
export const RETURN_YEARS = {
  2026: {
    eitc: {
      earnedAmount: [8680, 13020, 18290, 18290],
      maxCredit: [664, 4427, 7316, 8231],
      phaseoutFrom: { joint: [18140, 31160, 31160, 31160], other: [10860, 23890, 23890, 23890] },
      phaseoutTo: { joint: [26820, 58863, 65899, 70244], other: [19540, 51593, 58629, 62974] },
      investmentIncomeLimit: 12200,
    },
    child: 2200, childRefundable: 1700,
    aged: { married: 1650, unmarried: 2050 },
  },
  2027: {
    eitc: {
      earnedAmount: [8960, 13450, 18880, 18880],
      maxCredit: [685, 4573, 7552, 8496],
      phaseoutFrom: { joint: [18730, 32170, 32170, 32170], other: [11210, 24660, 24660, 24660] },
      phaseoutTo: { joint: [27684, 60787, 68029, 72512], other: [20164, 53277, 60519, 65002] },
      investmentIncomeLimit: 12600,
    },
    child: 2300, childRefundable: 1800,
    aged: { married: 1700, unmarried: 2100 },
  },
};
export const EITC_RATES = { inRate: ['7.65', '34', '40', '45'], outRate: ['7.65', '15.98', '21.06', '21.06'] };
// Not indexed: P.L. 119-21 and Schedule 8812.
export const CREDIT_RULES = {
  other: 500, refundableFloor: 2500, refundablePct: '15',
  phaseoutFrom: { joint: 400000, other: 200000 }, // $50 per $1,000 or part over
};
export const DEDUCTIONS = {
  tips: { max: 25000, from: { joint: 300000, other: 150000 } }, // $100 per full $1,000 over
  overtime: { max: { joint: 25000, other: 12500 }, from: { joint: 300000, other: 150000 } },
  senior: { each: 6000, from: { joint: 150000, other: 75000 }, pct: '6' }, // per person 65+
  carLoan: { max: 10000, from: { joint: 200000, other: 100000 } }, // $200 per $1,000 or part over
};

export function bracketTaxFor(year, taxable, status) {
  const limits = FEDERAL_YEARS[year].brackets[status];
  let tax = 0n;
  let lower = 0n;
  for (let i = 0; i < RATES.length; i += 1) {
    const upper = i < limits.length ? c(limits[i]) : null;
    const top = upper === null || taxable < upper ? taxable : upper;
    if (taxable > lower) tax += rd((top - lower) * BigInt(RATES[i]), 100n);
    if (upper === null || taxable <= upper) break;
    lower = upper;
  }
  return tax;
}

// Tax as the IRS Tax Table gives it below $100,000 of taxable income: the bracket tax at the
// middle of the table row ($50 rows from $3,000, $25 rows below, then $10 and $5), rounded
// to whole dollars. From $100,000 the Tax Computation Worksheet is the exact formula.
export function tableTax(year, taxable, status) {
  if (taxable >= 10000000n) return bracketTaxFor(year, taxable, status);
  if (taxable < 500n) return 0n;
  const width = taxable < 2500n ? 1000n : taxable < 300000n ? 2500n : 5000n;
  const start = taxable < 2500n ? 500n + ((taxable - 500n) / width) * width : (taxable / width) * width;
  return rd(bracketTaxFor(year, start + width / 2n, status), 100n) * 100n;
}

// The earned income credit by the statutory formula.
export function eitcFormula(year, earned, agi, status, children) {
  const e = RETURN_YEARS[year].eitc;
  const k = Math.min(Math.max(children, 0), 3);
  const key = status === 'joint' ? 'joint' : 'other';
  const income = agi > earned ? agi : earned;
  if (income >= c(e.phaseoutTo[key][k])) return 0n;
  // The maximum credit (rounded by the IRS) from the earned income amount up.
  const phaseIn = earned >= c(e.earnedAmount[k]) ? c(e.maxCredit[k]) : pct(earned, EITC_RATES.inRate[k]);
  return pos(phaseIn - pct(pos(income - c(e.phaseoutFrom[key][k])), EITC_RATES.outRate[k]));
}

// The earned income credit as the IRS EIC table gives it: worked out at the middle of each
// $50 row of income and rounded to whole dollars.
export function eitcTable(year, earned, agi, status, children) {
  if (earned < 100n) return 0n;
  const mid = (x) => (x / 5000n) * 5000n + 2500n;
  const a = eitcFormula(year, mid(earned), mid(earned), status, children);
  const b = agi === earned ? a : eitcFormula(year, mid(earned), mid(agi), status, children);
  return rd(lesser(a, b), 100n) * 100n;
}

// inputs (cents unless noted): year ('2026' or '2027'), status, wages, withheld, children
// (under 17 with SSN), others (other dependents), seniors (0–2 people 65+), tips, overtime
// (premium pay), carLoan. Wages are the only income, so AGI and MAGI equal wages.
export function federalReturn(inputs) {
  const year = inputs.year === '2027' ? '2027' : '2026';
  const p = RETURN_YEARS[year];
  const status = ['joint', 'head', 'separate'].includes(inputs.status) ? inputs.status : 'single';
  const key = status === 'joint' ? 'joint' : 'other';
  const wages = pos(inputs.wages ?? 0n);
  const agi = wages;
  const children = Math.max(0, Number(inputs.children ?? 0));
  const others = Math.max(0, Number(inputs.others ?? 0));
  const seniors = Math.min(Math.max(0, Number(inputs.seniors ?? 0)), status === 'joint' ? 2 : 1);
  const married = status === 'joint' || status === 'separate';
  const standard = c(FEDERAL_YEARS[year].standard[status]) + BigInt(seniors) * c(married ? p.aged.married : p.aged.unmarried);

  // Schedule 1-A deductions (not for married filing separately, except car loan interest).
  const over = (from) => pos(agi - c(from[key]));
  const stepsDown = (x) => x / 100000n; // full $1,000s
  const stepsUp = (x) => (x + 99999n) / 100000n; // $1,000s or part
  const d = DEDUCTIONS;
  const sep = status === 'separate';
  const tips = sep ? 0n : pos(lesser(inputs.tips ?? 0n, c(d.tips.max)) - stepsDown(over(d.tips.from)) * 10000n);
  const overtime = sep ? 0n : pos(lesser(inputs.overtime ?? 0n, c(d.overtime.max[key])) - stepsDown(over(d.overtime.from)) * 10000n);
  const senior = sep ? 0n : BigInt(seniors) * pos(c(d.senior.each) - pct(over(d.senior.from), d.senior.pct));
  const carLoan = pos(lesser(inputs.carLoan ?? 0n, c(d.carLoan.max)) - stepsUp(over(d.carLoan.from)) * 20000n);
  const newDeductions = tips + overtime + senior + carLoan;

  const taxable = pos(agi - standard - newDeductions);
  const tax = tableTax(year, taxable, status);

  // Child tax credit and credit for other dependents (Schedule 8812).
  const k = CREDIT_RULES;
  const combined = pos(BigInt(children) * c(p.child) + BigInt(others) * c(k.other) - stepsUp(over(k.phaseoutFrom)) * 5000n);
  const nonrefundable = lesser(combined, tax);
  const actc = lesser(lesser(combined - nonrefundable, BigInt(children) * c(p.childRefundable)), pct(pos(wages - c(k.refundableFloor)), k.refundablePct));
  // Earned income credit (married filing separately needs the separated-spouse rule: not modelled).
  const eitc = sep ? 0n : eitcTable(year, wages, agi, status, children);

  const owed = tax - nonrefundable;
  const withheld = pos(inputs.withheld ?? 0n);
  const result = withheld + actc + eitc - owed;
  return { year, status, agi, standard, tips, overtime, senior, carLoan, newDeductions, taxable, tax, nonrefundable, actc, eitc, owed, withheld, result };
}

export const refund2026 = (inputs) => federalReturn({ ...inputs, year: '2026' });

// Withholding under a Form W-4 (2020 and later design), as Publication 15-T's percentage
// method works for a job with Step 2 unchecked: the tax on yearly wages + Step 4(a) − Step
// 4(b) − the standard deduction, less the Step 3 credits, spread over the pay periods, plus
// Step 4(c) each paycheck. An estimate: employers round per paycheck and use tables.
export function w4Withholding({ year, status, wages, periods, step3 = 0n, step4a = 0n, step4b = 0n, step4c = 0n }) {
  const s = status === 'joint' ? 'joint' : status === 'head' ? 'head' : 'single';
  const base = pos(wages + step4a - step4b - c(FEDERAL_YEARS[year].standard[s]));
  const yearly = pos(bracketTaxFor(year, base, s) - step3);
  const per = rd(yearly, BigInt(periods));
  return { perPaycheck: per + step4c, yearly: per * BigInt(periods) + step4c * BigInt(periods) };
}
