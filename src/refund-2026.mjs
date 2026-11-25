// Federal refund estimate for tax year 2026 (the return filed in early 2027): wages, the
// standard deduction, the 2025–2028 deductions for tips, overtime and seniors, the child
// tax credit, credit for other dependents and earned income credit, against the federal tax
// withheld. Integer cents with BigInt. Brackets and standard deductions come from
// src/federal-brackets.mjs (Rev. Proc. 2025-32, checked against the IRS tables); the credit
// and deduction figures are below with their sources. build.mjs inlines this file into the
// refund page and test.mjs checks it against hand-worked examples.
import { FEDERAL_YEARS, RATES } from './federal-brackets.mjs';

const c = (dollarsValue) => BigInt(Math.round(Number(dollarsValue) * 100));
const pos = (n) => (n > 0n ? n : 0n);
const lesser = (a, b) => (a < b ? a : b);
const rd = (n, d) => (n * 2n + d) / (2n * d);
function pct(amount, pctText) {
  const [whole, frac = ''] = String(pctText).split('.');
  return rd(amount * (BigInt(whole) * 10000n + BigInt(frac.padEnd(4, '0').slice(0, 4))), 1000000n);
}

// Earned income credit, 2026 (Rev. Proc. 2025-32 section 4.06; rates from IRC 32(b)(1)).
// Index by qualifying children, capped at 3.
export const EITC_2026 = {
  earnedAmount: [8680, 13020, 18290, 18290],
  maxCredit: [664, 4427, 7316, 8231],
  inRate: ['7.65', '34', '40', '45'],
  outRate: ['7.65', '15.98', '21.06', '21.06'],
  phaseoutFrom: { joint: [18140, 31160, 31160, 31160], other: [10860, 23890, 23890, 23890] },
  // No credit at or above the completed phaseout amount.
  phaseoutTo: { joint: [26820, 58863, 65899, 70244], other: [19540, 51593, 58629, 62974] },
  investmentIncomeLimit: 12200,
};

// Filled from the IRS sources once confirmed (see REFUND_RULES_2026 below).
export const REFUND_RULES_2026 = null;

export function federalTax2026(taxable, status) {
  const limits = FEDERAL_YEARS[2026].brackets[status];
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

// The earned income credit by the statutory formula. The IRS table works in $50 bands, so
// the credit on a return can differ from this by a few dollars.
export function eitc2026(earned, agi, status, children) {
  const e = EITC_2026;
  const k = Math.min(Math.max(children, 0), 3);
  // The maximum credit (rounded by the IRS) from the earned income amount up.
  const phaseIn = earned >= c(e.earnedAmount[k]) ? c(e.maxCredit[k]) : pct(earned, e.inRate[k]);
  const from = c((status === 'joint' ? e.phaseoutFrom.joint : e.phaseoutFrom.other)[k]);
  const income = agi > earned ? agi : earned;
  if (income >= c((status === 'joint' ? e.phaseoutTo.joint : e.phaseoutTo.other)[k])) return 0n;
  return pos(phaseIn - pct(pos(income - from), e.outRate[k]));
}

// 2026 credits and the 2025–2028 deductions (Schedule 1-A), from Rev. Proc. 2025-32, P.L.
// 119-21 and the 2026 draft Form 1040, Schedule 8812 and Schedule 1-A.
export const CREDITS_2026 = {
  child: 2200, childRefundable: 1700, other: 500, refundableFloor: 2500, refundablePct: '15',
  phaseoutFrom: { joint: 400000, other: 200000 }, // $50 per $1,000 or part over
  aged: { married: 1650, unmarried: 2050 }, // extra standard deduction per person 65+
};
export const DEDUCTIONS_2026 = {
  tips: { max: 25000, from: { joint: 300000, other: 150000 } }, // $100 per full $1,000 over
  overtime: { max: { joint: 25000, other: 12500 }, from: { joint: 300000, other: 150000 } },
  senior: { each: 6000, from: { joint: 150000, other: 75000 }, pct: '6' }, // per person 65+
  carLoan: { max: 10000, from: { joint: 200000, other: 100000 } }, // $200 per $1,000 or part over
};

// Tax as the IRS Tax Table gives it below $100,000 of taxable income: the bracket tax at the
// middle of the table row ($50 rows from $3,000, $25 rows below, then $10 and $5), rounded
// to whole dollars. From $100,000 the Tax Computation Worksheet is the exact formula.
export function tableTax2026(taxable, status) {
  if (taxable >= 10000000n) return federalTax2026(taxable, status);
  if (taxable < 500n) return 0n;
  const width = taxable < 2500n ? 1000n : taxable < 300000n ? 2500n : 5000n;
  const start = taxable < 2500n ? 500n + ((taxable - 500n) / width) * width : (taxable / width) * width;
  return rd(federalTax2026(start + width / 2n, status), 100n) * 100n;
}

// The earned income credit as the IRS EIC table gives it: worked out at the middle of each
// $50 row of income and rounded to whole dollars.
export function eitcTable2026(earned, agi, status, children) {
  if (earned < 100n) return 0n;
  const mid = (x) => (x / 5000n) * 5000n + 2500n;
  const a = eitc2026(mid(earned), mid(earned), status, children);
  const b = agi === earned ? a : eitc2026(mid(earned), mid(agi), status, children);
  return rd(lesser(a, b), 100n) * 100n;
}

// inputs (cents unless noted): status, wages, withheld, children (under 17 with SSN),
// others (other dependents), seniors (0–2 people 65+), tips, overtime (premium pay), carLoan.
export function refund2026(inputs) {
  const status = ['joint', 'head', 'separate'].includes(inputs.status) ? inputs.status : 'single';
  const key = status === 'joint' ? 'joint' : 'other';
  const y = FEDERAL_YEARS[2026];
  const wages = pos(inputs.wages ?? 0n);
  const agi = wages; // wages only: AGI and MAGI equal wages here
  const children = Math.max(0, Number(inputs.children ?? 0));
  const others = Math.max(0, Number(inputs.others ?? 0));
  const seniors = Math.min(Math.max(0, Number(inputs.seniors ?? 0)), status === 'joint' ? 2 : 1);
  const married = status === 'joint' || status === 'separate';
  const standard = c(y.standard[status]) + BigInt(seniors) * c(married ? CREDITS_2026.aged.married : CREDITS_2026.aged.unmarried);

  // Schedule 1-A deductions (not for married filing separately, except car loan interest).
  const over = (from) => pos(agi - c(from[key]));
  const stepsDown = (x) => x / 100000n; // full $1,000s
  const stepsUp = (x) => (x + 99999n) / 100000n; // $1,000s or part
  const d = DEDUCTIONS_2026;
  const sep = status === 'separate';
  const tips = sep ? 0n : pos(lesser(inputs.tips ?? 0n, c(d.tips.max)) - stepsDown(over(d.tips.from)) * 10000n);
  const overtime = sep ? 0n : pos(lesser(inputs.overtime ?? 0n, c(d.overtime.max[key])) - stepsDown(over(d.overtime.from)) * 10000n);
  const senior = sep ? 0n : BigInt(seniors) * pos(c(d.senior.each) - pct(over(d.senior.from), d.senior.pct));
  const carLoan = pos(lesser(inputs.carLoan ?? 0n, c(d.carLoan.max)) - stepsUp(over(d.carLoan.from)) * 20000n);
  const newDeductions = tips + overtime + senior + carLoan;

  const taxable = pos(agi - standard - newDeductions);
  const tax = tableTax2026(taxable, status);

  // Child tax credit and credit for other dependents (Schedule 8812).
  const k = CREDITS_2026;
  const combined = pos(BigInt(children) * c(k.child) + BigInt(others) * c(k.other) - stepsUp(over(k.phaseoutFrom)) * 5000n);
  const nonrefundable = lesser(combined, tax);
  const actc = lesser(lesser(combined - nonrefundable, BigInt(children) * c(k.childRefundable)), pct(pos(wages - c(k.refundableFloor)), k.refundablePct));
  // Earned income credit (married filing separately needs the separated-spouse rule: not modelled).
  const eitc = sep ? 0n : eitcTable2026(wages, agi, status, children);

  const owed = tax - nonrefundable;
  const withheld = pos(inputs.withheld ?? 0n);
  const result = withheld + actc + eitc - owed;
  return { status, agi, standard, tips, overtime, senior, carLoan, newDeductions, taxable, tax, nonrefundable, actc, eitc, owed, withheld, result };
}
