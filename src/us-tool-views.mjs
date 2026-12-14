// What each US tool page shows, as { element id: text }, from its inputs. Used by the
// page script on every input and by build.mjs for the prerendered figures, so both agree.
// Depends on src/us-extra-tax.mjs and src/state-tax.mjs (inlined alongside on the page).
import { bonusTax, selfEmployed, employee, breakEven1099, usdText, pctText, FED_YEARS } from './us-extra-tax.mjs';
import { stateTax } from './state-tax.mjs';
import { refund2026, federalReturn, w4Withholding } from './federal-return.mjs';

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

// 2026 federal refund estimate (src/federal-return.mjs).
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

// W-4 for 2027: projected tax, the refund or balance with the current withholding, and the
// W-4 entries that bring withholding close to the tax (src/federal-return.mjs).
export function w4View({ status, perPay, periods, withheldPerPay, children, others, seniors, tips, overtime, carLoan, target = 0n }) {
  const year = '2027';
  const usd = (value) => `$${usdText(value < 0n ? -value : value)}`;
  const whole = (value) => `$${usdText((value / 100n) * 100n).replace(/\.00$/, '')}`;
  const n = BigInt(periods);
  const wages = perPay * n;
  const r = federalReturn({ year, status, wages, withheld: 0n, children, others, seniors, tips, overtime, carLoan });
  const netTax = r.owed - r.actc - r.eitc; // what the year's withholding needs to cover
  const w4Status = status === 'joint' ? 'joint' : status === 'head' ? 'head' : 'single';
  const current = withheldPerPay > 0n ? withheldPerPay * n : w4Withholding({ year, status: w4Status, wages, periods }).yearly;
  const now = current - netTax; // + refund, - owed

  // Recommended W-4: Step 3 for dependents (incomes up to $200,000, $400,000 joint), Step 4(b)
  // for the new deductions, then Step 4(c) for any gap, or more Step 4(b) if over-withheld.
  const limit = status === 'joint' ? 40000000n : 20000000n;
  const step3 = wages <= limit ? BigInt(children) * 230000n + BigInt(others) * 50000n : 0n;
  let step4b = ((r.newDeductions + 99n) / 100n) * 100n;
  const withhold = (extra4b, step4c = 0n) => w4Withholding({ year, status: w4Status, wages, periods, step3, step4b: step4b + extra4b, step4c }).yearly;
  let step4c = 0n;
  // Withholding cannot go below zero: with refundable credits larger than the tax, the
  // refund comes from the credits whatever the W-4 says.
  const goal = netTax + target > 0n ? netTax + target : 0n;
  const base = withhold(0n);
  // Gaps under $50 a year come from the Tax Table's rounding, not the W-4: leave them.
  if (goal - base > 5000n) {
    step4c = ((((goal - base) + n - 1n) / n + 99n) / 100n) * 100n; // whole dollars per paycheck, rounded up
  } else if (base - goal > 5000n) {
    // Smallest extra Step 4(b), in $100 steps, that brings withholding down to the goal.
    let lo = 0n;
    let hi = wages + 10000000n;
    while (hi - lo > 10000n) {
      const mid = ((lo + hi) / 2n / 10000n) * 10000n;
      if (withhold(mid) > goal) lo = mid; else hi = mid;
    }
    step4b += hi;
  }
  const proposed = withhold(0n, step4c);
  const after = proposed - netTax;
  const change = (current - proposed) / n;
  const labels = { single: 'Single or married filing separately', separate: 'Single or married filing separately', joint: 'Married filing jointly', head: 'Head of household' };
  return {
    'w4-hero-label': now >= 0n ? 'On track for a refund of' : 'On track to owe',
    'w4-hero': usd(now),
    'w4-hero-sub': `With ${withheldPerPay > 0n ? 'your current' : 'standard W-4'} withholding of ${usd(current)} a year`,
    'w4-wages': usd(wages),
    'w4-tax': usd(r.owed),
    'w4-credits': usd(r.actc + r.eitc),
    'w4-net': usd(netTax < 0n ? 0n : netTax),
    'w4-withheld-out': usd(current),
    'w4-now-label': now >= 0n ? 'Refund' : 'Amount you owe',
    'w4-now': usd(now),
    'w4-s1': labels[status] ?? labels.single,
    'w4-s3': whole(step3),
    'w4-s4b': whole(step4b),
    'w4-s4c': whole(step4c),
    'w4-after-label': after >= 0n ? 'Refund with this W-4' : 'Owed with this W-4',
    'w4-after': usd(after),
    'w4-next': usd(proposed / n),
    'w4-delta': change === 0n ? 'No change' : usd(change) + (change > 0n ? ' more' : ' less'),
  };
}
