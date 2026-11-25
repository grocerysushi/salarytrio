// What each US tool page shows, as { element id: text }, from its inputs. Used by the
// page script on every input and by build.mjs for the prerendered figures, so both agree.
// Depends on src/us-extra-tax.mjs and src/state-tax.mjs (inlined alongside on the page).
import { bonusTax, selfEmployed, employee, breakEven1099, usdText, pctText, FED_YEARS } from './us-extra-tax.mjs';
import { stateTax } from './state-tax.mjs';
import { refund2026 } from './refund-2026.mjs';

const usd = (value) => `$${usdText(value)}`;

export function bonusView({ bonus, salary, year, stateRule }, incomeTax) {
  const r = bonusTax({ bonus, salary, year }, incomeTax);
  const view = {
    'b-check': usd(r.check),
    'b-check-sub': `of a ${usd(bonus)} bonus, before state tax`,
    'b-gross': usd(bonus),
    'b-flat': usd(r.flat),
    'b-ss': usd(r.ss),
    'b-medicare': usd(r.medicare),
    'b-owed': usd(r.owed),
    'b-diff-label': r.difference >= 0n ? 'Withheld more than the bonus adds to your tax' : 'Withheld less than the bonus adds to your tax',
    'b-diff': usd(r.difference >= 0n ? r.difference : -r.difference),
    'b-owed-rate': bonus > 0n ? `${pctText((r.owed * 20000n + bonus) / (2n * bonus))}%` : '0.00%',
  };
  let stateExtra = 0n;
  if (stateRule) {
    const opts = (gross) => ({ federalTax: incomeTax(gross > BigInt(FED_YEARS[year].std) * 100n ? gross - BigInt(FED_YEARS[year].std) * 100n : 0n, year) });
    stateExtra = stateTax(salary + bonus, stateRule, opts(salary + bonus)).total - stateTax(salary, stateRule, opts(salary)).total;
  }
  view['b-state'] = usd(stateExtra);
  view['b-kept'] = usd(bonus - r.owed - r.ss - r.medicare - stateExtra);
  return view;
}

export function selfEmployedView({ profit, wages, year, sstb, qbi }, incomeTax) {
  const r = selfEmployed({ profit, wages, year, sstb, qbi }, incomeTax);
  const federal = r.total - r.wageFica;
  return {
    'se-net': usd(r.net),
    'se-net-month': `${usd((r.net * 2n + 12n) / 24n)} a month`,
    'se-ss': usd(r.seSs),
    'se-medicare': usd(r.seMedicare + r.additional),
    'se-tax': usd(r.seTax + r.additional),
    'se-half': usd(r.halfSe),
    'se-qbi': usd(r.qbiDeduction),
    'se-taxable': usd(r.taxable),
    'se-income': usd(r.income),
    'se-wage-fica': usd(r.wageFica),
    'se-total': usd(r.total),
    'se-eff': `Effective rate ${pctText(r.effective)}%`,
    'se-quarterly': `Quarterly estimate ${usd((federal * 2n + 4n) / 8n)}`,
  };
}

export function contractorView({ salary, benefits, gross1099, expenses, hours, year, sstb }, incomeTax) {
  const w2 = employee({ salary, year }, incomeTax);
  const c = selfEmployed({ profit: gross1099 - expenses, year, sstb, qbi: true }, incomeTax);
  const w2Value = w2.net + benefits;
  const diff = c.net - w2Value;
  const even = breakEven1099({ target: w2Value, expenses, year, sstb, qbi: true }, incomeTax);
  const perHour = (value) => usd((value * 2n + BigInt(hours)) / (2n * BigInt(hours)));
  return {
    'c-verdict': diff >= 0n ? `The 1099 pays ${usd(diff)} more a year` : `The W-2 job is worth ${usd(-diff)} more a year`,
    'c-even': usd(even),
    'c-even-hour': `${perHour(even)} an hour over ${Number(hours).toLocaleString('en-US')} billable hours`,
    'w2-gross': usd(salary),
    'w2-tax': usd(w2.income),
    'w2-fica': usd(w2.fica),
    'w2-net': usd(w2.net),
    'w2-benefits': usd(benefits),
    'w2-value': usd(w2Value),
    'c-gross': usd(gross1099),
    'c-expenses-out': usd(expenses),
    'c-se': usd(c.seTax + c.additional),
    'c-tax': usd(c.income),
    'c-net': usd(c.net),
    'c-value': usd(c.net),
  };
}

// Pro-rata pay for part-time or part-year work, and statutory holiday (UK: 5.6 weeks, at
// most 28 days). Hours and days are in hundredths (3750n = 37.5 hours).
export function proRataView({ salary, ftHours, ptHours, days, weeks }) {
  const gbp = (value) => `£${usdText(value)}`;
  const round = (n, d) => (n * 2n + d) / (2n * d);
  const pay = round(salary * ptHours * weeks, ftHours * 5200n);
  const share = round(ptHours * weeks * 1000000n, ftHours * 5200n); // percent x 10,000
  const hourly = round(salary * 100n, ftHours * 52n);
  const holidayDays = (days * 56n) / 10n < 2800n ? (days * 56n) / 10n : 2800n; // hundredths of a day
  const holidayHours = round(ptHours * holidayDays, days); // hundredths of an hour
  const two = (h) => { const s = `${h / 100n}.${(h % 100n).toString().padStart(2, '0')}`; return s.replace(/\.?0+$/, ''); };
  return {
    'pr-pay': gbp(pay),
    'pr-share': `${two(round(share, 100n))}% of full-time pay`,
    'pr-month': gbp(round(pay, 12n)),
    'pr-week': gbp(round(pay, 52n)),
    'pr-hourly': gbp(hourly),
    'pr-holiday': `${two(holidayDays)} days (${two(holidayHours)} hours)`,
  };
}

// 2026 federal refund estimate (src/refund-2026.mjs).
export function refundView(inputs) {
  const r = refund2026(inputs);
  const usd = (value) => `$${usdText(value < 0n ? -value : value)}`;
  const refund = r.result >= 0n;
  return {
    'rf-hero-label': refund ? 'Estimated refund' : 'Estimated amount you owe',
    'rf-hero': usd(r.result),
    'rf-hero-sub': `Tax after credits ${usd(r.owed)} · withheld ${usd(r.withheld)}`,
    'rf-agi': usd(r.agi),
    'rf-standard': usd(r.standard),
    'rf-newded': usd(r.newDeductions),
    'rf-taxable': usd(r.taxable),
    'rf-tax': usd(r.tax),
    'rf-credit': usd(r.nonrefundable),
    'rf-owed': usd(r.owed),
    'rf-withheld-out': usd(r.withheld),
    'rf-actc': usd(r.actc),
    'rf-eitc': usd(r.eitc),
    'rf-result-label': refund ? 'Refund' : 'Amount you owe',
    'rf-result': usd(r.result),
  };
}
