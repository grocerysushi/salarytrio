// State income tax and employee payroll contributions for the US state pages, in integer
// cents with BigInt so results are exact. Federal tax and FICA come from the Wasm engine
// (calc_tax regime 1); this adds what the state takes. build.mjs inlines this file into
// each state page (without the `export` keywords) and also imports it for the static
// figures, so the page and its prerendered numbers always agree.
//
// A state rule is plain data (dollar amounts are whole dollars, rates are percent strings
// with up to 6 decimals, e.g. '5.525'):
//   deduction:     dollars taken off gross before brackets (standard deduction plus the
//                  filer's own exemption), or tiers [[gross up to (or null), dollars], ...]
//   ficaDeduction: dollars; deduct employee FICA paid (7.65% of gross) up to this amount
//   brackets:      [{ upTo: dollars or null, pct, add: dollars added once in this band }]
//   credits:       dollars subtracted from the tax (never below zero)
//   highIncome:    { over, brackets, adjustment: { from, start, step, per } }: another table
//                  above a taxable income, less a stepped bracket adjustment
//   lowTable:      { maxGross, rows: [[gross up to, tax dollars], ...] }
//   steppedAdds:   [[{ over, upTo, base, per, amount, max }, ...], ...]: bands adding tax
//   pctCreditTiers:[[gross up to (or null), pct of tax], ...]
//   phaseCredit:   { amount, over, pct }: a credit of `amount` (dollars, may have cents) less pct% of gross over `over`
//   payroll:       [{ label, pct, cap: wage cap in dollars or null, max: 'yearly maximum' }]
//                  or [{ label, flat: 'dollars a year' }]
// Rounding: each bracket slice and each payroll item rounds half up to the cent.

const SCALE = 100000000n; // percent with 6 decimals -> parts of 1e8

export function roundDiv(n, d) {
  return (n * 2n + d) / (2n * d);
}

function pctUnits(pct) {
  const [whole, frac = ''] = String(pct).split('.');
  return BigInt(whole) * 1000000n + BigInt(frac.padEnd(6, '0').slice(0, 6));
}

function applyPct(cents, pct) {
  return roundDiv(cents * pctUnits(pct), SCALE);
}

function dollars(value) {
  return BigInt(value) * 100n;
}

function pickTier(tiers, gross) {
  if (!Array.isArray(tiers)) return dollars(tiers ?? 0);
  for (const [upTo, amount] of tiers) {
    if (upTo === null || gross <= dollars(upTo)) return dollars(amount);
  }
  return 0n;
}

// opts.federalTax: federal income tax in cents (for states that deduct it).
// opts.localPct: a local income tax charged on state taxable income (rule.localOnTaxable).
export function stateTax(grossCents, rule, opts = {}) {
  const gross = BigInt(grossCents);
  let deduction = pickTier(rule.deduction, gross);
  if (rule.ficaDeduction) {
    const fica = applyPct(gross, '7.65');
    const cap = dollars(rule.ficaDeduction);
    deduction += fica < cap ? fica : cap;
  }
  // A deduction that shrinks as income rises: reduced by each tier's rate on income over
  // that tier's start (Wisconsin, Minnesota), never below zero or below (1 - maxCutPct).
  if (rule.slidingDeduction) {
    const s = rule.slidingDeduction;
    const full = dollars(s.max);
    let cut = 0n;
    s.tiers.forEach((tier, i) => {
      const start = dollars(tier.over);
      const end = s.tiers[i + 1] ? dollars(s.tiers[i + 1].over) : null;
      if (gross > start) cut += applyPct((end !== null && gross > end ? end : gross) - start, tier.pct);
    });
    const limit = s.maxCutPct ? applyPct(full, s.maxCutPct) : full;
    deduction += full - (cut < limit ? cut : limit);
  }
  // Deductions phased out in a straight line between two incomes: the reduction rounded
  // down to a whole number of dollars steps (South Carolina), or the phase-out fraction
  // rounded to `fractionDecimals` places as a worksheet does (Maine). One rule or a list.
  for (const p of [rule.phaseOutDeduction ?? []].flat()) {
    const full = dollars(p.max);
    const start = dollars(p.start);
    const span = dollars(p.end) - start;
    if (gross <= start) deduction += full;
    else if (gross < dollars(p.end)) {
      let cut;
      if (p.fractionDecimals !== undefined) {
        const unit = 10n ** BigInt(p.fractionDecimals);
        cut = roundDiv(full * roundDiv((gross - start) * unit, span), unit);
      } else {
        const step = dollars(p.roundDownTo ?? 0) || 1n;
        cut = (full * (gross - start) / span / step) * step;
      }
      deduction += full - cut;
    }
  }
  // Federal income tax as a deduction: a share of it set by income (Missouri) and/or a
  // cap set by income (Oregon).
  if (rule.federalDeduction && opts.federalTax !== undefined) {
    const f = rule.federalDeduction;
    let amount = BigInt(opts.federalTax);
    if (f.pctTiers) {
      const pct = f.pctTiers.find(([upTo]) => upTo === null || gross <= dollars(upTo))[1];
      amount = applyPct(amount, pct);
    }
    const cap = f.capTiers ? pickTier(f.capTiers, gross) : dollars(f.cap ?? 0);
    deduction += amount < cap ? amount : cap;
  }
  const taxable = gross > deduction ? gross - deduction : 0n;

  let incomeTax = tableTax(taxable, rule.brackets ?? []);
  // A separate table above a net income (Arkansas: most lower brackets fall away), less a
  // bracket adjustment that steps down to zero.
  if (rule.highIncome && taxable > dollars(rule.highIncome.over)) {
    const h = rule.highIncome;
    incomeTax = tableTax(taxable, h.brackets);
    if (h.adjustment && taxable >= dollars(h.adjustment.from)) {
      const a = h.adjustment;
      const steps = (taxable - dollars(a.from)) / dollars(a.per);
      const cut = dollars(a.start) - steps * dollars(a.step);
      if (cut > 0n) incomeTax -= cut;
    }
  }
  // A published low-income table by gross pay, with the deduction built in (Arkansas).
  if (rule.lowTable && gross <= dollars(rule.lowTable.maxGross)) {
    incomeTax = dollars(rule.lowTable.rows.find(([upTo]) => gross <= dollars(upTo))[1]);
  }
  if (rule.recapture) incomeTax = recapture(gross, taxable, incomeTax, rule.recapture);
  // Amounts added by income band (Connecticut Tables C and D): in each table, the band with
  // over < gross <= upTo adds base + amount for each `per` dollars (or part) over `over`.
  for (const table of rule.steppedAdds ?? []) {
    const band = table.find((b) => gross > dollars(b.over) && (b.upTo === null || gross <= dollars(b.upTo)));
    if (!band) continue;
    let add = dollars(band.base ?? 0);
    if (band.per) add += dollars(band.amount) * ((gross - dollars(band.over) + dollars(band.per) - 1n) / dollars(band.per));
    if (band.max !== undefined && add > dollars(band.max)) add = dollars(band.max);
    incomeTax += add;
  }
  // A credit worth a percentage of the tax, set by income (Connecticut Table E).
  if (rule.pctCreditTiers) {
    const pct = rule.pctCreditTiers.find(([upTo]) => upTo === null || gross <= dollars(upTo))[1];
    incomeTax -= applyPct(incomeTax, pct);
  }
  let credits = pickTier(rule.credits ?? 0, gross);
  // A credit that shrinks by a percentage of income over a base amount (Utah's taxpayer
  // credit: 6% of the federal standard deduction, less 1.3% of income over the base).
  if (rule.phaseCredit) {
    const p = rule.phaseCredit;
    const left = moneyCents(p.amount) - applyPct(gross > dollars(p.over) ? gross - dollars(p.over) : 0n, p.pct);
    if (left > 0n) credits += left;
  }
  incomeTax = incomeTax > credits ? incomeTax - credits : 0n;
  // A local tax charged on state taxable income (Indiana, Maryland counties) or on the state
  // income tax itself (Iowa school district surtax).
  const local = !opts.localPct ? 0n
    : rule.localOnTaxable ? applyPct(taxable, opts.localPct)
      : rule.localOnTax ? applyPct(incomeTax, opts.localPct) : 0n;

  const payroll = (rule.payroll ?? []).map(({ label, pct, cap, max, flat }) => {
    // A flat yearly fee (New Mexico's workers' compensation fee), taken whenever there is pay.
    if (flat !== undefined) return { label, cents: gross > 0n ? moneyCents(flat) : 0n };
    const limit = cap === null || cap === undefined ? null : dollars(cap);
    // The payroll base can differ from state wages (cafeteria-plan health premiums reduce it,
    // 401(k) deferrals usually do not): opts.payrollGross, else gross.
    const pg = opts.payrollGrossFor?.(label) ?? opts.payrollGross ?? gross;
    const base = limit === null || pg < limit ? pg : limit;
    let cents = applyPct(base, pct);
    if (max !== undefined) {
      const ceiling = moneyCents(max);
      if (cents > ceiling) cents = ceiling;
    }
    return { label, cents };
  });
  const payrollTotal = payroll.reduce((sum, item) => sum + item.cents, 0n);
  return { taxable, incomeTax, local, payroll, total: incomeTax + local + payrollTotal };
}

// Brackets: each band adds its slice at its rate, plus `add` dollars once. A band with a
// `base` instead follows a published rate table: tax = base + rate x (income over the
// band's floor), which is how New York prints its schedule (in whole-dollar bases).
function tableTax(taxable, brackets) {
  let tax = 0n;
  let lower = 0n;
  for (const band of brackets) {
    const cap = band.upTo === null ? null : dollars(band.upTo);
    if (taxable > lower) {
      const top = cap === null || taxable < cap ? taxable : cap;
      if (band.base !== undefined) {
        if (cap === null || taxable <= cap) return dollars(band.base) + applyPct(taxable - lower, band.pct);
      } else {
        tax += applyPct(top - lower, band.pct) + dollars(band.add ?? 0);
      }
    }
    if (cap === null || taxable <= cap) break;
    lower = cap;
  }
  return tax;
}

// New York's tax benefit recapture (IT-2105-I 2026, worksheets 7 to 11): above a New
// York AGI of $107,650 the benefit of the lower brackets is phased out over $50,000
// bands. Wages-only, so New York AGI = gross pay.
function recapture(agi, taxable, tableAmount, r) {
  if (agi <= dollars(r.start)) return tableAmount;
  if (agi > dollars(r.topAgi)) return applyPct(taxable, r.topPct);
  const fraction = (excess) => {
    const capped = excess < dollars(r.phase) ? excess : dollars(r.phase);
    return roundDiv(capped * 10000n, dollars(r.phase)); // fraction x 10000, 4 decimals
  };
  const tier = r.tiers.find((t) => taxable > dollars(t.over) && (t.upTo === null || taxable <= dollars(t.upTo)));
  if (!tier) {
    const flat = applyPct(taxable, r.flatPct);
    if (agi >= dollars(r.full)) return flat;
    return tableAmount + roundDiv((flat - tableAmount) * fraction(agi - dollars(r.start)), 10000n);
  }
  const excess = agi > dollars(tier.over) ? agi - dollars(tier.over) : 0n;
  return tableAmount + dollars(tier.base) + roundDiv(dollars(tier.incremental) * fraction(excess), 10000n);
}

function moneyCents(text) {
  const [whole, frac = ''] = String(text).split('.');
  return BigInt(whole) * 100n + BigInt(frac.padEnd(2, '0').slice(0, 2));
}

// Marginal rate measured directly: extra state tax on the next $100 of pay. This handles
// cliffs, phase-outs and caps without special cases. Returns basis points.
// (The federal tax used by deductions is held fixed; its own change is in the federal rate.)
export function stateMarginalBp(grossCents, rule, opts = {}) {
  const now = stateTax(grossCents, rule, opts).total;
  const next = stateTax(BigInt(grossCents) + 10000n, rule, opts).total;
  return next - now; // cents per $100 = basis points
}

// Layer a state's taxes onto the engine's federal figures (all strings as the engine
// formats them). Take-home per month, bi-weekly and per hour are re-derived from the new
// yearly figure the same way the engine derives them, rounding half up.
//   federal.tax / federal.extraBp: the engine's income tax line and any flat local % it
//   included, so the federal-only tax can be recovered for states that deduct it.
//   localPct: local tax on state taxable income, for rules with localOnTaxable.
export function withStateTax(federal, rule, hours100, weeks, localPct) {
  const gross = parseCents(federal.gross);
  const engineLocal = roundDiv(gross * BigInt(federal.extraBp ?? 0), 10000n);
  const federalTax = federal.tax !== undefined ? parseCents(federal.tax) - engineLocal : undefined;
  const opts = { federalTax, localPct };
  const state = stateTax(gross, rule, opts);
  const net = parseCents(federal.year) - state.total;
  const bp = (value) => `${value / 100n}.${(value % 100n).toString().padStart(2, '0')}`;
  return {
    stateTaxable: formatCents(state.taxable),
    stateIncome: formatCents(state.incomeTax),
    stateLocal: formatCents(state.local),
    payroll: state.payroll.map((item) => ({ label: item.label, amount: formatCents(item.cents) })),
    stateTotal: formatCents(state.total),
    year: formatCents(net),
    month: formatCents(roundDiv(net, 12n)),
    biweekly: formatCents(roundDiv(net * 2n, BigInt(weeks))),
    hourly: formatCents(roundDiv(net * 100n, BigInt(hours100) * BigInt(weeks))),
    effective: gross > 0n ? bp(roundDiv((gross - net) * 10000n, gross)) : '0.00',
    marginal: bp(parseCents(federal.marginal) + stateMarginalBp(gross, rule, opts)),
  };
}

// 1234567n cents -> "12,345.67"
export function formatCents(cents) {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${frac}`;
}

// "61,592.50" (engine output) -> 6159250n cents
export function parseCents(text) {
  const [whole, frac = '0'] = text.replaceAll(',', '').split('.');
  return BigInt(whole) * 100n + BigInt(frac.padEnd(2, '0').slice(0, 2));
}
