// Bonus, self-employment and 1099-vs-W-2 maths for the US tools, in integer cents with
// BigInt. Federal income tax comes from the Wasm engine through `incomeTax(taxableCents,
// year)`, so the brackets live in one place (converter.rs); everything else is here.
// build.mjs inlines this file into each tool page (without the `export` keywords) and also
// imports it for the static figures, so the page and its prerendered numbers agree.
// Figures: Rev. Proc. 2025-32 (2026) and 2026-35 (2027); SSA wage base; IRS Topic 554,
// Schedule SE instructions, Publication 15 (supplemental wages).

export const FED_YEARS = {
  2027: { regime: 8, std: 16600, ssBase: 192300, qbiThreshold: 208300, qbiPhase: 75000, qbiMinIncome: 1030, qbiMin: 415 },
  2026: { regime: 1, std: 16100, ssBase: 184500, qbiThreshold: 201750, qbiPhase: 75000, qbiMinIncome: 1000, qbiMin: 400 },
};
const ADDITIONAL_MEDICARE_FROM = 20000000n; // $200,000 single, not indexed
const SUPPLEMENTAL_FLAT_UP_TO = 100000000n; // 22% up to $1 million of supplemental wages, 37% above

function half(n, d) { return (n * 2n + d) / (2n * d); }
function max0(n) { return n > 0n ? n : 0n; }
function minOf(a, b) { return a < b ? a : b; }
function cents(dollarsValue) { return BigInt(dollarsValue) * 100n; }

// Employee FICA on wages, rounded the way the engine rounds it.
export function wageFica(wages, year) {
  const y = FED_YEARS[year];
  const ss = half(minOf(wages, cents(y.ssBase)) * 620n, 10000n);
  const medicare = half(wages * 145n, 10000n);
  const additional = half(max0(wages - ADDITIONAL_MEDICARE_FROM) * 90n, 10000n);
  return { ss, medicare: medicare + additional, total: ss + medicare + additional };
}

// Federal income tax on wages only: taxable = wages - standard deduction.
export function wageIncomeTax(wages, year, incomeTax) {
  return incomeTax(max0(wages - cents(FED_YEARS[year].std)), year);
}

// A bonus paid as supplemental wages on top of a salary. `withheld` is what the employer
// takes from the bonus check with the flat-rate method; `owed` is the federal income tax
// the bonus really adds for the year (tax on salary + bonus minus tax on salary).
export function bonusTax({ bonus, salary, year }, incomeTax) {
  const flat = half(minOf(bonus, SUPPLEMENTAL_FLAT_UP_TO) * 22n, 100n)
    + half(max0(bonus - SUPPLEMENTAL_FLAT_UP_TO) * 37n, 100n);
  const before = wageFica(salary, year);
  const after = wageFica(salary + bonus, year);
  const ss = after.ss - before.ss;
  const medicare = after.medicare - before.medicare;
  const owed = wageIncomeTax(salary + bonus, year, incomeTax) - wageIncomeTax(salary, year, incomeTax);
  const check = bonus - flat - ss - medicare;
  return { flat, ss, medicare, check, owed, difference: flat - owed };
}

// Self-employment: Schedule SE plus income tax with the deduction for half of SE tax and
// the qualified business income (QBI) deduction for a sole proprietor with no employees
// and no business property (so above the threshold the W-2 wage limit phases it out).
// `wages`: W-2 pay from a job as well, which uses up the Social Security wage base first.
export function selfEmployed({ profit, wages = 0n, year, sstb = false, qbi = true }, incomeTax) {
  const y = FED_YEARS[year];
  const earnings = profit > 0n ? half(profit * 9235n, 10000n) : 0n;
  const applies = earnings >= 40000n;
  const ssRoom = max0(cents(y.ssBase) - wages);
  const seSs = applies ? half(minOf(earnings, ssRoom) * 124n, 1000n) : 0n;
  const seMedicare = applies ? half(earnings * 29n, 1000n) : 0n;
  const seTax = seSs + seMedicare;
  const halfSe = half(seTax, 2n);
  const additional = applies ? half(max0(earnings - max0(ADDITIONAL_MEDICARE_FROM - wages)) * 9n, 1000n) : 0n;
  const fica = wageFica(wages, year);
  const agi = max0(profit + wages - halfSe);
  const beforeQbi = max0(agi - cents(y.std));

  let qbiDeduction = 0n;
  const qbiIncome = max0(profit - halfSe);
  if (qbi && qbiIncome > 0n) {
    let amount = half(qbiIncome * 20n, 100n);
    const threshold = cents(y.qbiThreshold);
    const phase = cents(y.qbiPhase);
    if (beforeQbi > threshold) {
      const left = max0(phase - (beforeQbi - threshold)); // share of the phase-in range still to go
      amount = sstb ? half(amount * left * left, phase * phase) : half(amount * left, phase);
    }
    if (qbiIncome >= cents(y.qbiMinIncome) && amount < cents(y.qbiMin)) amount = cents(y.qbiMin);
    qbiDeduction = minOf(amount, half(beforeQbi * 20n, 100n));
  }
  const taxable = max0(beforeQbi - qbiDeduction);
  const income = incomeTax(taxable, year);
  const total = income + seTax + additional + fica.total;
  const gross = profit + wages;
  return {
    earnings, seSs, seMedicare, seTax, halfSe, additional, wageFica: fica.total,
    agi, qbiDeduction, taxable, income, total,
    net: gross - total,
    effective: gross > 0n ? half(total * 10000n, gross) : 0n, // basis points
  };
}

// W-2 salary: income tax and FICA on wages.
export function employee({ salary, year }, incomeTax) {
  const income = wageIncomeTax(salary, year, incomeTax);
  const fica = wageFica(salary, year);
  const total = income + fica.total;
  return { income, fica: fica.total, total, net: salary - total, employerFica: fica.ss + half(salary * 145n, 10000n) };
}

// The smallest 1099 income (before expenses) whose take-home matches `target`.
export function breakEven1099({ target, expenses, year, sstb, qbi }, incomeTax) {
  let lo = 0n;
  let hi = target * 3n + expenses + 100000n;
  while (selfEmployed({ profit: hi - expenses, year, sstb, qbi }, incomeTax).net < target) hi *= 2n;
  while (hi - lo > 1n) {
    const mid = (lo + hi) / 2n;
    if (selfEmployed({ profit: mid - expenses, year, sstb, qbi }, incomeTax).net >= target) hi = mid;
    else lo = mid;
  }
  return hi;
}

// 1234567n -> "12,345.67"; basis points 2345n -> "23.45"
export function usdText(value) {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${whole}.${(abs % 100n).toString().padStart(2, '0')}`;
}
export function pctText(bp) {
  return `${bp / 100n}.${(bp % 100n).toString().padStart(2, '0')}`;
}
