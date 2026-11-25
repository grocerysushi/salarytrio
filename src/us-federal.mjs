// US paycheck: federal income tax for every filing status, Social Security and Medicare,
// pre-tax deductions (401(k), cafeteria-plan health premiums, HSA) and the state layer, in
// integer cents with BigInt. Brackets and standard deductions come from
// src/federal-brackets.mjs (checked against the IRS tables); for a single filer with no
// deductions the result equals the Wasm engine to the cent (test.mjs). build.mjs inlines
// this file, federal-brackets.mjs and state-tax.mjs into the US and state pages.
import { FEDERAL_YEARS, RATES } from './federal-brackets.mjs';
import { stateTax, roundDiv } from './state-tax.mjs';

// Additional Medicare Tax: 0.9% on wages over these amounts (not indexed; IRS Topic 560).
export const ADDITIONAL_MEDICARE_FROM = { single: 200000, head: 200000, joint: 250000, separate: 125000 };
// Elective deferral limit (IR-2026-136, IR-2025-111; catch-up for 50 and over not included)
// and the HSA family limit (Rev. Procs 2026-24 and 2025-19), so neither can go above what the
// law allows. Self-only HSA coverage has a lower limit, given on the page.
export const PRETAX_LIMITS = {
  2027: { k401: 25500, hsa: 9000, hsaSelf: 4500 },
  2026: { k401: 24500, hsa: 8750, hsaSelf: 4400 },
};
export const PAY_PERIODS = { weekly: 52n, biweekly: 26n, semimonthly: 24n, monthly: 12n };

const c = (dollarsValue) => BigInt(dollarsValue) * 100n;
const pos = (n) => (n > 0n ? n : 0n);
const lesser = (a, b) => (a < b ? a : b);
function pctOfCents(amount, pctText) {
  const [whole, frac = ''] = String(pctText).split('.');
  const units = BigInt(whole) * 1000000n + BigInt(frac.padEnd(6, '0').slice(0, 6));
  return roundDiv(amount * units, 100000000n);
}

export function federalIncomeTax(taxable, limits) {
  let tax = 0n;
  let lower = 0n;
  for (let i = 0; i < RATES.length; i += 1) {
    const upper = i < limits.length ? c(limits[i]) : null;
    const top = upper === null || taxable < upper ? taxable : upper;
    if (taxable > lower) tax += roundDiv((top - lower) * BigInt(RATES[i]), 100n);
    if (upper === null || taxable <= upper) break;
    lower = upper;
  }
  return tax;
}

// gross: yearly pay in cents. opts: { year, status, k401Pct, health, hsa } where health and
// hsa are yearly cents taken before tax.
export function usFederal(gross, opts = {}) {
  const year = FEDERAL_YEARS[opts.year] ? opts.year : '2027';
  const y = FEDERAL_YEARS[year];
  const status = y.standard[opts.status] ? opts.status : 'single';
  const limits = PRETAX_LIMITS[year];
  let k401 = opts.k401Pct ? pctOfCents(gross, opts.k401Pct) : 0n;
  if (limits.k401 !== null) k401 = lesser(k401, c(limits.k401));
  const health = lesser(opts.health ?? 0n, gross);
  const hsa = lesser(lesser(opts.hsa ?? 0n, pos(gross - health)), c(limits.hsa));
  const ficaWages = pos(gross - health - hsa);
  const federalWages = pos(ficaWages - k401);
  const taxable = pos(federalWages - c(y.standard[status]));
  const income = federalIncomeTax(taxable, y.brackets[status]);
  const ss = roundDiv(lesser(ficaWages, c(y.ssBase)) * 620n, 10000n);
  const medicare = roundDiv(ficaWages * 145n, 10000n)
    + roundDiv(pos(ficaWages - c(ADDITIONAL_MEDICARE_FROM[status])) * 90n, 10000n);
  return { year, status, k401: lesser(k401, ficaWages), health, hsa, ficaWages, federalWages, taxable, income, ss, medicare };
}

// The whole paycheck: federal, state (rule may be null) and a flat local % of gross for
// states whose local tax is not on state taxable income (Pennsylvania, Ohio...). The state
// rule's `pretax` says which deductions reduce state wages and the payroll base.
// A state rule for a filing status: the single rule with that status's fields replaced
// (rule.byStatus, from src/us-states-married.mjs). States without married rules have none.
export function ruleForStatus(rule, status) {
  if (!rule || !status || status === 'single' || !rule.byStatus?.[status]) return rule;
  return { ...rule, ...rule.byStatus[status] };
}

export function usPaycheck(gross, opts, baseRule, localPct) {
  const f = usFederal(gross, opts);
  const rule = ruleForStatus(baseRule, f.status);

  let stateTotal = 0n;
  let state = null;
  if (rule) {
    const p = rule.pretax ?? {};
    const inc = p.income ?? { k401: true, sec125: true, hsa: true };
    const pay = p.payroll ?? { k401: false, sec125: true };
    const stateWages = pos(gross - (inc.k401 ? f.k401 : 0n) - (inc.sec125 ? f.health : 0n) - (inc.hsa ? f.hsa : 0n));
    const base = (q) => pos(gross - (q.k401 ? f.k401 : 0n) - (q.sec125 ? f.health + f.hsa : 0n));
    const payrollGross = base(pay);
    // Some states' contributions differ (Oregon: Paid Leave on UI wages, transit tax on
    // withholding wages): a base per program by label.
    const byProgram = p.payrollByProgram ?? {};
    const payrollGrossFor = (label) => {
      const key = Object.keys(byProgram).find((k) => label.toLowerCase().includes(k.toLowerCase()));
      return key ? base(byProgram[key]) : payrollGross;
    };
    const onState = Boolean(rule.localOnTaxable || rule.localOnTax);
    state = stateTax(stateWages, rule, { federalTax: f.income, localPct: onState ? localPct : undefined, payrollGross, payrollGrossFor });
    stateTotal = state.total;
  }
  const flatLocal = localPct && !(rule && (rule.localOnTaxable || rule.localOnTax)) ? pctOfCents(gross, localPct) : 0n;
  const taxes = f.income + f.ss + f.medicare + stateTotal + flatLocal;
  const deductions = f.k401 + f.health + f.hsa;
  return { f, state, flatLocal, taxes, deductions, net: gross - taxes - deductions };
}

const money = (v) => {
  const neg = v < 0n; const a = neg ? -v : v;
  return `${neg ? '-' : ''}${(a / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${(a % 100n).toString().padStart(2, '0')}`;
};
const bp = (v) => `${v / 100n}.${(v % 100n).toString().padStart(2, '0')}`;

// Display figures, as strings, the way the engine formats them. `frequency` picks the
// paycheck; marginal is the extra tax (federal, FICA, state, local) on the next $100.
export function usTakeHome(gross, opts, rule, localPct, hours100, weeks) {
  const r = usPaycheck(gross, opts, rule, localPct);
  const next = usPaycheck(gross + 10000n, opts, rule, localPct);
  const periods = PAY_PERIODS[opts.frequency] ?? 26n;
  return {
    gross: money(gross),
    tax: money(r.f.income),
    social: money(r.f.ss + r.f.medicare),
    stateIncome: r.state ? money(r.state.incomeTax) : '0.00',
    stateLocal: r.state ? money(r.state.local) : '0.00',
    stateTaxable: r.state ? money(r.state.taxable) : '0.00',
    stateTotal: money((r.state ? r.state.total : 0n) + r.flatLocal),
    payroll: r.state ? r.state.payroll.map((p) => ({ label: p.label, amount: money(p.cents) })) : [],
    flatLocal: money(r.flatLocal),
    pretax: [
      ['Traditional 401(k)', r.f.k401],
      ['Health insurance (pre-tax)', r.f.health],
      ['HSA (pre-tax)', r.f.hsa],
    ].filter(([, v]) => v > 0n).map(([label, v]) => ({ label, amount: money(v) })),
    year: money(r.net),
    month: money(roundDiv(r.net, 12n)),
    biweekly: money(roundDiv(r.net * 2n, BigInt(weeks))),
    paycheck: money(roundDiv(r.net, periods)),
    hourly: money(roundDiv(r.net * 100n, BigInt(hours100) * BigInt(weeks))),
    effective: gross > 0n ? bp(roundDiv(r.taxes * 10000n, gross)) : '0.00',
    marginal: bp(next.taxes - r.taxes),
  };
}

// The rows under federal tax and FICA on a US or state page, in order: state income tax,
// county tax on state income, state payroll items, a flat local tax, pre-tax deductions.
export function usRows(figures, rule, flatLocalLabel) {
  const rows = [];
  if (rule) {
    rows.push({ label: rule.incomeLabel, amount: figures.stateIncome });
    if (rule.localOnTaxable || rule.localOnTax) rows.push({ label: rule.localLabel, amount: figures.stateLocal });
    rows.push(...figures.payroll);
  }
  if (flatLocalLabel && !(rule && (rule.localOnTaxable || rule.localOnTax))) rows.push({ label: flatLocalLabel, amount: figures.flatLocal });
  rows.push(...figures.pretax);
  return rows;
}
