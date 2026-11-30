// Common questions on state and province pages: a visible section and FAQPage data.
// build.mjs passes in its takeHome(), the same code as the calculator and the example
// tables, so every figure in an answer matches the page (test.mjs checks).

import { CA } from './country-tax.mjs';

const rateSpan = (bands) => {
  const rates = bands.map((b) => Number(b.pct)).filter((p) => p > 0);
  return { min: Math.min(...rates), max: Math.max(...rates), count: new Set(rates).size };
};
const usd = (n) => `$${Number(n).toLocaleString('en-US')}`;
const TERRITORIES = new Set(['YT', 'NT', 'NU']);

// One flat percentage on every dollar above the deduction, or null when the rule is graduated.
function flatRate(rule) {
  const bands = rule?.brackets ?? [];
  return bands.length === 1 && bands[0].upTo === null && bands[0].pct ? bands[0].pct : null;
}
// The question searchers are already asking. Figures come from the same rules and
// take-home result as the rest of the page. North Carolina and Minnesota, the other
// pages already near the top of the results, name the paycheck-calculator phrasing too.
function salaryCalculatorFaq(st, current, a, deductions, local) {
  const Y = current.year;
  const kept = `A single filer on $75,000 keeps $${a.year} in ${Y}${local}, after ${deductions}.`;
  if (st.abbr === 'NC') {
    const now = flatRate(current.state);
    const then = flatRate(st.rule);
    const deduction = current.state?.deduction;
    const earlier = st.rule?.deduction;
    if (now && then && deduction && earlier) {
      const deductionText = deduction === earlier
        ? `${usd(deduction)} standard deduction`
        : `${usd(deduction)} standard deduction in ${Y} and ${usd(earlier)} in 2026`;
      return [
        'Is this a North Carolina salary calculator?',
        `Yes. This North Carolina salary calculator is also an NC paycheck calculator. Enter a salary or an hourly wage and it shows take-home pay for ${Y} and 2026. North Carolina income tax is a flat ${now}% in ${Y} and ${then}% in 2026, on income above the ${deductionText}. ${kept}`,
      ];
    }
  }
  if (st.abbr === 'MN' && current.note) {
    const leave = (current.state.payroll ?? []).find((item) => /paid leave/i.test(item.label));
    const caveat = current.note.replace(/\s*Paid Leave is the 2027 rate\.$/, '');
    const leaveText = leave?.pct
      ? ` ${leave.label} for 2027 is ${leave.pct}% of pay${leave.cap ? ` up to ${usd(leave.cap)}` : ''}.`
      : '';
    return [
      'Is this a Minnesota salary calculator?',
      `Yes. This Minnesota salary calculator is also the MN paycheck calculator. Enter a salary or an hourly wage and it shows take-home pay for ${Y} and 2026. ${caveat}${leaveText} ${kept}`,
    ];
  }
  return [
    `Is this the ${st.name} salary calculator?`,
    `Yes. Enter a yearly salary or an hourly wage and it shows take-home pay for ${Y} and for 2026. ${kept}`,
  ];
}

// City queries already land on the state page. Answer only where the calculator treats
// local tax differently, using the city box (or its absence) and the $75,000 result.
function cityFaq(st, a) {
  const kept = `A single filer on $75,000 keeps $${a.year} a year${st.local ? ` (${st.local.before})` : ''}.`;
  if (st.abbr === 'NY') {
    return ['Does this include New York City tax?',
      `Not unless you enter it. The box “${st.local.label}” starts at ${st.local.default}%, so New York City and Yonkers tax are left out of the default paycheck. ${kept}`];
  }
  if (st.abbr === 'IL') {
    return ['Is this a Chicago salary calculator?',
      `It is the Illinois salary calculator for the whole state. Illinois has no local income tax, so Chicago uses the same state tax as the rest of Illinois. ${kept}`];
  }
  if (st.abbr === 'TX') {
    return ['Is this an Austin paycheck calculator?',
      `It is the Texas salary calculator for the whole state. Texas does not tax wages, so an Austin paycheck on this page loses federal income tax, Social Security and Medicare only. ${kept}`];
  }
  if (st.abbr === 'CA') {
    return ['Does this include San Francisco city tax?',
      `This California salary calculator is statewide. There is no city-tax line, so San Francisco is not taxed separately from the rest of California. ${kept}`];
  }
  if (!st.local) return null;
  const startsAtZero = Number(st.local.default) === 0;
  const box = startsAtZero
    ? `The box “${st.local.label}” starts at 0%, so the default paycheck leaves that local tax out.`
    : `The box “${st.local.label}” starts at ${st.local.default}%. Change it for your city or county.`;
  return [`Does the ${st.name} salary calculator include local tax?`, `${box} ${kept}`];
}

export function pageFaq(country, takeHome) {
  if (country.isState) {
    const st = country.stateData;
    const [current] = country.years;
    const Y = current.year;
    const rule = current.state;
    const payroll = rule.payroll ?? [];
    const a = takeHome(country, '75000', 4000, 0);
    const h = takeHome(country, '41600', 4000, 0);
    const deductions = st.noIncomeTax && !payroll.length
      ? 'federal income tax, Social Security and Medicare'
      : `federal income tax, Social Security, Medicare and ${st.name} ${st.noIncomeTax ? 'payroll deductions' : 'taxes'}`;
    const local = st.local ? ` (${st.local.before})` : '';
    const faq = [
      [`How much is $75,000 a year after taxes in ${st.name}?`,
        `A single filer earning $75,000 in ${st.name} takes home $${a.year} a year in ${Y}${local}, after ${deductions}. That is $${a.month} a month or $${a.paycheck} every two weeks.`],
      [`How much is $20 an hour after taxes in ${st.name}?`,
        `At 40 hours a week, $20 an hour is $41,600 a year before tax. After ${Y} ${deductions}, take-home pay is $${h.year} a year${local}, $${h.paycheck} every two weeks, or $${h.hourly} an hour.`],
    ];
    if (st.noIncomeTax) {
      faq.push([`Does ${st.name} have a state income tax?`,
        `No. ${st.name} does not tax wages, so paychecks lose only federal income tax, Social Security and Medicare${payroll.length ? `, plus ${payroll.map((p) => p.label.replace(/ \([^)]*\)$/, '')).join(' and ')}` : ''}.`]);
    } else {
      const span = rateSpan(rule.brackets);
      const zeroBand = rule.brackets.find((b) => Number(b.pct) === 0 && b.upTo !== null);
      const rates = span.count === 1
        ? `a flat ${span.max}%${zeroBand ? ` on income over ${usd(zeroBand.upTo)}` : ''}`
        : `rates from ${span.min}% to ${span.max}% for a single filer`;
      const sameYear = current.stateYear === Y;
      faq.push([sameYear ? `What is the ${st.name} income tax rate in ${Y}?` : `What is the ${st.name} income tax rate?`,
        `${st.name} taxes wages at ${rates}${sameYear ? ` in ${Y}` : ` under its ${current.stateYear} rules, the latest it has published`}. On a $75,000 salary, ${st.name} income tax is $${a.stateIncome} a year${payroll.length ? `, and state payroll deductions add $${a.payroll.map((p) => p.amount).join(' and $')}` : ''}.`]);
    }
    faq.push([`How much is taken out of a paycheck in ${st.name}?`,
      `On $75,000 paid every two weeks, each $2,884.62 paycheck comes to $${a.paycheck} after tax in ${Y}: ${a.effective}% of pay goes to ${deductions}. Use the calculator above for your own pay, hours and deductions.`]);
    faq.push(salaryCalculatorFaq(st, current, a, deductions, local));
    const city = cityFaq(st, a);
    if (city) faq.push(city);
    return faq;
  }
  if (country.isProvince) {
    const code = country.province;
    const name = country.name;
    const y = country.optionDefaults.year;
    const p = CA[y].prov[code];
    const a = takeHome(country, '65000', 4000, 0);
    const h = takeHome(country, '41600', 4000, 0);
    const deductions = code === 'QC'
      ? 'federal and Quebec income tax, QPP, EI and QPIP'
      : `federal and ${TERRITORIES.has(code) ? 'territorial' : 'provincial'} income tax, CPP${p.payrollTax ? `, EI and the ${p.payrollTax}% payroll tax` : ' and EI'}`;
    const span = rateSpan(p.bands);
    const top = p.bands[p.bands.length - 2].upTo;
    const faq = [
      [`How much is $65,000 after tax in ${name}?`,
        `In ${y}, a $65,000 salary in ${name} takes home $${a.year} a year after ${deductions}. That is $${a.month} a month or $${a.biweekly} every two weeks.`],
      [`How much is $20 an hour after tax in ${name}?`,
        `At 40 hours a week, $20 an hour is $41,600 a year. After ${y} ${deductions}, take-home pay is $${h.year} a year, $${h.biweekly} every two weeks, or $${h.hourly} an hour.`],
      [`What are the ${name} income tax rates for ${y}?`,
        `${name} has ${p.bands.length} brackets in ${y}, from ${span.min}% on the first $${p.bands[0].upTo.toLocaleString('en-CA')} of taxable income to ${span.max}% on income over $${top.toLocaleString('en-CA')}. Federal tax of 14% to 33% applies on top${code === 'QC' ? ', less the 16.5% Quebec abatement' : ''}.`],
    ];
    if (code === 'ON') {
      faq.push(['What is the Ontario Health Premium?',
        'An Ontario tax collected through payroll on taxable income over $20,000. It rises in steps to $300 at $25,000, $450 at $38,500, $600 at $48,600, $750 at $72,600 and a maximum of $900 above $200,600.']);
    } else if (p.payrollTax) {
      faq.push([`Is there a payroll tax in ${name}?`,
        `Yes. Employees in ${name} pay a ${p.payrollTax}% payroll tax on their pay, withheld by the employer with income tax. On $65,000 that is $${a.payroll.find((x) => /payroll tax/.test(x.label)).amount} a year.`]);
    } else if (code === 'QC') {
      faq.push(['Why is a Quebec paycheque different?',
        'Quebec collects its own income tax, runs its own pension plan (QPP) and parental insurance (QPIP), and charges a lower EI rate. Federal tax is cut by the 16.5% Quebec abatement.']);
    } else {
      faq.push([`How much is taken off a paycheque in ${name}?`,
        `On a $65,000 salary in ${y}, ${a.effective}% of pay goes to ${deductions}, leaving $${a.biweekly} from each bi-weekly paycheque.`]);
    }
    return faq;
  }
  return [];
}

// Amount-page questions. Every dollar figure is passed in from the build, which computed
// it with the same engine and state rules as the tables on the page.
export function amountFaq({ hourly, yearly, monthly, biweekly, weekly, afterTax, afterMonth, bestText, worstName, worstYear, place, noIncomeTax, kind }) {
  const where = noIncomeTax ? `${bestText}, with no state income tax` : bestText;
  const stateLine = `The $${afterTax} figure is a single filer in ${where}, the highest of ${place} under 2027 federal tax and FICA. ${worstName} is the lowest, at $${worstYear}. City taxes, 401(k) and health deductions are not included, and a state income tax can leave you with less.`;
  if (kind === 'hour') {
    return [
      [`How much is $${hourly} an hour a year?`,
        `At 40 hours a week for 52 weeks, which is 2,080 hours, $${hourly} an hour is $${yearly} a year before tax. That is $${monthly} a month, $${biweekly} every two weeks, or $${weekly} a week.`],
      [`How much is $${hourly} an hour after taxes?`,
        `After 2027 federal income tax, Social Security and Medicare, a single filer keeps $${afterTax} a year in ${where}. In ${worstName} the same wage comes to $${worstYear}. The table on this page lists ${place}.`],
      [`Is $${hourly} an hour the same as a $${yearly} salary?`,
        `Yes, when the week is 40 hours and the year is 52 paid weeks. At other hours the yearly gross changes; this page’s hours table shows those amounts, and they are not the same $${yearly}.`],
      ['Does this include state tax?', stateLine],
    ];
  }
  return [
    [`How much is $${yearly} a year an hour?`,
      `Over 2,080 hours, $${yearly} a year is $${hourly} an hour before tax. That is $${monthly} a month, $${biweekly} every two weeks, or $${weekly} a week.`],
    [`How much is $${yearly} a year after taxes?`,
      `After 2027 federal income tax, Social Security and Medicare, a single filer keeps $${afterTax} of a $${yearly} salary in ${where}. In ${worstName} it comes to $${worstYear}. The table on this page lists ${place}.`],
    [`How much is $${yearly} a year a month after tax?`,
      `Before tax, $${yearly} a year is $${monthly} a month. After 2027 federal tax and FICA, a single filer in ${where} keeps $${afterMonth} a month ($${afterTax} a year). Other states are in the table, including a monthly column.`],
    ['Does this include state tax?', stateLine],
  ];
}
