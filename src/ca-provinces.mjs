// Canada: the national take-home page and one page per province and territory, rendered by
// build.mjs from src/take-home.html. Every figure in the prose, the comparison tables and
// the calculator comes from caTax / countryTakeHome in src/country-tax.mjs (test.mjs checks).

import { CA, CA_YEARS, CA_LATEST_QC, CA_PROVINCES, countryTakeHome } from './country-tax.mjs';

export const CA_CHECKED = '2026-11-27';
export const CA_DEFAULT = '65000';
const YEAR = CA_YEARS[0];
const PREV = CA_YEARS[1];
const EXAMPLES = ['30000', '40000', '50000', '60000', '70000', '80000', '100000', '120000', '150000', '200000'];
// Provinces in the order Canadians list them (east to west, then the territories).
export const CA_ORDER = ['NL', 'PE', 'NS', 'NB', 'QC', 'ON', 'MB', 'SK', 'AB', 'BC', 'YT', 'NT', 'NU'];
export const caSlug = (code) => `${CA_PROVINCES[code].toLowerCase().replaceAll(' ', '-')}-take-home-pay-calculator`;
const yearFor = (code, year = YEAR) => (code === 'QC' && !CA[year].prov.QC ? CA_LATEST_QC : year);

const cad = (n) => `$${Number(n).toLocaleString('en-CA')}`;
const pct = (p) => `${p}%`;
const num = (text) => Number(String(text).replaceAll(',', ''));
export const caFigures = (code, amount = CA_DEFAULT, year = YEAR) =>
  countryTakeHome('CA', BigInt(amount) * 100n, { province: code, year: yearFor(code, year) }, 4000, 52);

// Income tax (federal, provincial, Ontario Health Premium) and payroll contributions
// (CPP or QPP, EI, QPIP, the territorial payroll taxes) for the comparison tables.
const isContribution = (label) => /payroll tax|QPIP/.test(label);
function split(r) {
  const extras = r.payroll.map((p) => ({ label: p.label, value: num(p.amount) }));
  const tax = num(r.tax) + extras.filter((e) => !isContribution(e.label)).reduce((s, e) => s + e.value, 0);
  const contributions = num(r.social) + extras.filter((e) => isContribution(e.label)).reduce((s, e) => s + e.value, 0);
  return { tax, contributions };
}
const money2 = (v) => `$${v.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function caRanking(amount = CA_DEFAULT, year = YEAR) {
  return CA_ORDER.map((code) => {
    const r = caFigures(code, amount, year);
    return { code, name: CA_PROVINCES[code], r, ...split(r), net: num(r.year), year: yearFor(code, year) };
  }).sort((a, b) => b.net - a.net || a.name.localeCompare(b.name));
}

function rankingTable(current, amount = CA_DEFAULT) {
  const rows = caRanking(amount);
  const body = rows.map((row, i) => {
    const name = row.code === current ? `<strong>${row.name}</strong>` : `<a href="/${caSlug(row.code)}">${row.name}</a>`;
    return `<tr${row.code === current ? ' class="current"' : ''}><td>${i + 1}</td><th scope="row">${name}${row.year !== YEAR ? ` (${row.year})` : ''}</th><td>${money2(row.tax)}</td><td>${money2(row.contributions)}</td><td>$${row.r.year}</td><td>$${row.r.month}</td></tr>`;
  }).join('\n          ');
  return `<div class="table-scroll"><table class="band-table ca-rank">
        <thead><tr><th scope="col">#</th><th scope="col">Province or territory</th><th scope="col">Income tax</th><th scope="col">CPP/QPP, EI and payroll taxes</th><th scope="col">Take-home per year</th><th scope="col">Per month</th></tr></thead>
        <tbody>
          ${body}
        </tbody>
      </table></div>`;
}

function bracketTable(code) {
  const now = CA[yearFor(code)].prov[code];
  const before = code === 'QC' ? null : CA[PREV].prov[code];
  const range = (bands, i) => {
    const lower = i === 0 ? 0 : bands[i - 1].upTo;
    const upper = bands[i].upTo;
    if (i === 0) return `Up to ${cad(upper)}`;
    return upper === null ? `Over ${cad(lower)}` : `${cad(lower)} to ${cad(upper)}`;
  };
  const head = before
    ? `<tr><th scope="col">Rate</th><th scope="col">${YEAR} taxable income</th><th scope="col">${PREV}</th></tr>`
    : `<tr><th scope="col">Rate</th><th scope="col">${yearFor(code)} taxable income</th></tr>`;
  const rows = now.bands.map((b, i) => `<tr><td>${pct(b.pct)}</td><td>${range(now.bands, i)}</td>${before ? `<td>${before.bands[i] && before.bands[i].pct === b.pct ? range(before.bands, i) : '–'}</td>` : ''}</tr>`).join('\n          ');
  return `<table class="band-table">
        <thead>${head}</thead>
        <tbody>
          ${rows}
        </tbody>
      </table>`;
}

const yearSelect = (years, selected) => `          <label class="field">Tax year
            <select id="th-opt-year" data-opt="year" autocomplete="off">
${years.map((y) => `              <option value="${y}"${y === selected ? ' selected' : ''}>${y}</option>`).join('\n')}
            </select>
          </label>`;

const T4127 = [
  [`CRA: T4127 Payroll Deductions Formulas, 124th edition (January ${YEAR})`, 'https://www.canada.ca/en/revenue-agency/services/forms-publications/payroll/t4127-payroll-deductions-formulas/t4127-jan.html'],
  ['CRA: T4127, 123rd edition (July 2026, full-year BC, PEI and Newfoundland and Labrador changes)', 'https://www.canada.ca/content/dam/cra-arc/formspubs/pub/t4127-jul/t4127-jul-26e.pdf'],
  ['CRA: T4127, 122nd edition (January 2026)', 'https://www.canada.ca/content/dam/cra-arc/formspubs/pub/t4127-jan/t4127-01-26e.pdf'],
  ['CRA: EI premium rates and maximums', 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/payroll-deductions-contributions/employment-insurance-ei/ei-premium-rates-maximums.html'],
  ['CRA: CPP contribution rates, maximums and exemptions', 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/payroll-deductions-contributions/canada-pension-plan-cpp/cpp-contribution-rates-maximums-exemptions.html'],
];
const QC_SOURCES = [
  ['Revenu Québec: TP-1015.F-V, formulas for source deductions (2026-01)', 'https://www.revenuquebec.ca/en/online-services/forms-and-publications/current-details/tp-1015-f-v/'],
  ['Revenu Québec: principal changes for 2026', 'https://www.revenuquebec.ca/en/businesses/source-deductions-and-employer-contributions/employers-principal-changes-for-2027/employers-principal-changes-for-2026-1/'],
  ['Retraite Québec: QPP figures', 'https://www.retraitequebec.gouv.qc.ca/en/programs/quebec-pension-plan/quebec-pension-plan-figures'],
  ['Québec: QPIP premium rates', 'https://www.quebec.ca/entreprises-et-travailleurs-autonomes/administrer-gerer/embauche-gestion-personnel/assurance-parentale/taux-cotisations'],
];
const TERRITORY_SOURCES = {
  NT: [['GNWT Finance: payroll tax for employees', 'https://www.fin.gov.nt.ca/en/services/payroll-tax/payroll-tax-employees']],
  NU: [['Government of Nunavut: payroll tax', 'https://www.gov.nu.ca/finance/information/payroll-taxes']],
};

const fed = CA[YEAR];
const cppText = `CPP takes ${pct((Number(fed.cpp.base) + Number(fed.cpp.enhanced)).toFixed(2).replace(/0$/, ''))} of pay between ${cad(fed.cpp.exemption)} and ${cad(fed.cpp.ympe)}, then CPP2 takes ${pct(fed.cpp.second)} of pay up to ${cad(fed.cpp.yampe)}. EI premiums are ${pct(fed.ei.pct)} of pay up to ${cad(fed.ei.max)}`;
const fedBracketText = fed.fed.bands.map((b, i) => (i === 0 ? `${pct(b.pct)} up to ${cad(b.upTo)}` : b.upTo === null ? `${pct(b.pct)} over ${cad(fed.fed.bands[i - 1].upTo)}` : `${pct(b.pct)} to ${cad(b.upTo)}`)).join(', ');

// Province-specific paragraphs: rules beyond brackets and the basic personal amount.
function specialRules(code) {
  const now = CA[yearFor(code)].prov[code];
  const was = CA[PREV].prov[code];
  switch (code) {
    case 'ON':
      return `<h3>Ontario surtax, tax reduction and Health Premium</h3>
      <p>Ontario adds a surtax on its own tax: 20% of basic Ontario tax over ${cad(now.surtax[0].over)}, plus 36% of the amount over ${cad(now.surtax[1].over)} (${PREV}: ${cad(was.surtax[0].over)} and ${cad(was.surtax[1].over)}). Low earners get the Ontario tax reduction, which cancels up to ${cad(now.reduction)} of tax (${cad(now.reduction * 2)} minus your tax, if smaller).</p>
      <p>The Ontario Health Premium comes off pay too: nothing on taxable income up to $20,000, then up to $300 by $25,000, $450 by $38,500, $600 by $48,600, $750 by $72,600 and $900 above $200,600. It is shown as its own line above.</p>`;
    case 'BC':
      return `<h3>BC tax reduction and the 2026 rate change</h3>
      <p>The BC tax reduction cancels up to ${cad(now.reduction.max)} of BC tax for lower earners. It shrinks by ${pct(now.reduction.pct)} of taxable income over ${cad(now.reduction.from)} and is gone at about $44,952.</p>
      <p>BC raised its lowest rate from 5.06% to 5.6% for all of 2026 in its February 2026 budget, so payroll withheld at 6.14% from July to catch up the first half of the year. The full-year 5.6% is used here. BC has paused indexing for 2027 to 2030, so its brackets and basic amount stay at the ${PREV} levels.</p>`;
    case 'AB':
      return `<h3>Alberta’s 8% bracket and supplemental credit</h3>
      <p>Since 2025 Alberta taxes the first ${cad(now.bands[0].upTo)} at 8% instead of 10%. Its supplemental tax credit adds back a quarter of your non-refundable credits above ${cad(now.supplemental.over)}; with only the basic amount, CPP and EI that threshold is not reached, so the credit is zero here.</p>`;
    case 'MB':
      return `<h3>Manitoba’s frozen brackets</h3>
      <p>Manitoba no longer indexes its brackets or its ${cad(now.bpa)} basic personal amount. The basic amount shrinks for taxable income over ${cad(now.bpaMb.from)} and is gone at ${cad(now.bpaMb.to)}.</p>`;
    case 'SK':
      return `<h3>Saskatchewan’s basic personal amount</h3>
      <p>The basic personal amount of ${cad(now.bpa)} includes $500 a year added by Saskatchewan’s Affordability Act on top of indexing, which is why Saskatchewan has one of the highest in Canada.</p>`;
    case 'NL':
      return `<h3>The 2026 basic amount change</h3>
      <p>Newfoundland and Labrador raised its basic personal amount in April 2026, back to 1 January, so the full-year ${PREV} amount is ${cad(was.bpa)}; payroll caught up by using $15,000 from July. For ${YEAR} it is ${cad(now.bpa)}.</p>`;
    case 'PE':
      return `<h3>PEI’s new top bracket</h3>
      <p>From 2026, PEI taxes income over $200,000 at 20%. PEI does not index its brackets, so they are the same in ${YEAR} as in ${PREV}, and its basic personal amount stays at ${cad(now.bpa)}.</p>`;
    case 'NS':
      return `<h3>Nova Scotia’s basic personal amount</h3>
      <p>Nova Scotia now indexes its brackets and gives everyone the same basic personal amount, ${cad(now.bpa)} in ${YEAR} (${cad(was.bpa)} in ${PREV}), with no income test.</p>`;
    case 'YT':
      return `<h3>Yukon follows the federal amounts</h3>
      <p>Yukon’s lower brackets and its basic personal amount are the federal ones: ${cad(CA[YEAR].fed.bpa.max)}, shrinking to ${cad(CA[YEAR].fed.bpa.min)} for taxable income over ${cad(CA[YEAR].fed.bpa.from)}. Yukon is also the one territory that gives its own Canada employment amount credit, on up to ${cad(CA[YEAR].fed.cea)}.</p>`;
    case 'NT':
      return `<h3>NWT payroll tax</h3>
      <p>Employees in the Northwest Territories pay a 2% payroll tax on employment income, withheld from each pay along with income tax. It is not deductible and is shown as its own line above.</p>`;
    case 'NU':
      return `<h3>Nunavut payroll tax</h3>
      <p>Nunavut charges a 2% payroll tax on the pay of people who normally work in the territory, withheld by the employer. It is shown as its own line above. Nunavut has the lowest income tax rates in Canada.</p>`;
    default:
      return '';
  }
}

const LOW_INCOME = {
  ON: 'Ontario’s Low-income Individuals and Families Tax (LIFT) credit, claimed on your return',
  NB: 'New Brunswick’s low-income tax reduction, claimed on your return',
  NS: 'Nova Scotia’s low-income tax reduction, claimed on your return',
  NL: 'Newfoundland and Labrador’s low-income tax reduction, claimed on your return',
  PE: 'PEI’s low-income tax reduction, claimed on your return',
};

function provinceGuide(code) {
  const name = CA_PROVINCES[code];
  const y = yearFor(code);
  const now = CA[y].prov[code];
  const was = CA[PREV].prov[code];
  const ex = caFigures(code);
  const rank = caRanking().findIndex((row) => row.code === code) + 1;
  const extras = ex.payroll.map((p) => `${p.label} $${p.amount}`).join(', ');
  const parts = [];
  if (code === 'QC') {
    const q = now.quebec;
    parts.push(`<h2>How Quebec take-home pay is worked out</h2>
      <p>Quebec runs its own income tax and pension plan, so a Quebec paycheque has more lines than anywhere else in Canada: federal income tax, Quebec income tax, Quebec Pension Plan (QPP) contributions, EI premiums at Quebec’s lower rate, and Quebec Parental Insurance Plan (QPIP) premiums. Revenu Québec publishes its ${YEAR} payroll formulas in December, so this page uses ${y} until then.</p>
      <h3>Quebec income tax brackets, ${y}</h3>
      ${bracketTable(code)}
      <p>Quebec taxable income is your pay minus the deduction for workers (${pct(q.worker.pct)} of pay, up to ${cad(q.worker.max)}) and the additional QPP contributions. The basic personal amount of ${cad(now.bpa)} is a credit at 14%. QPP, EI and QPIP get no separate Quebec credit.</p>
      <h3>QPP, EI and QPIP</h3>
      <p>QPP takes ${pct(Number(q.qpp.base) + Number(q.qpp.additional))} of pay between ${cad(CA[y].cpp.exemption)} and ${cad(CA[y].cpp.ympe)}, plus ${pct(q.qpp.second)} on pay up to ${cad(CA[y].cpp.yampe)}. EI in Quebec is ${pct(q.ei)} of pay up to ${cad(CA[y].ei.max)}, lower than elsewhere because QPIP covers parental leave. QPIP takes ${pct(q.qpip.pct)} of pay up to ${cad(q.qpip.max)}.</p>
      <h3>Federal tax in Quebec</h3>
      <p>Federal tax uses the same brackets as the rest of Canada, then Quebec residents get the Quebec abatement: ${pct(q.abatement)} off basic federal tax, because Quebec funds programs the federal government pays for elsewhere.</p>`);
  } else {
    const contribution = now.payrollTax ? `, CPP and EI, plus the territory’s ${pct(now.payrollTax)} payroll tax` : ', CPP contributions and EI premiums';
    parts.push(`<h2>How ${name} take-home pay is worked out</h2>
      <p>Your employer takes federal income tax, ${name} income tax${contribution} off each paycheque. This page works them out over a full year with the CRA’s payroll formulas, for an employee who claims the basic amounts on the TD1 forms.</p>
      <h3>${name} income tax brackets</h3>
      ${bracketTable(code)}
      <p>${name} tax is reduced by credits at its lowest rate, ${pct(now.bands[0].pct)}: the basic personal amount (${now.bpaFederal ? cad(CA[YEAR].fed.bpa.max) : cad(now.bpa)} in ${YEAR}${was ? `, ${was.bpaFederal ? cad(CA[PREV].fed.bpa.max) : cad(was.bpa)} in ${PREV}` : ''}), your base CPP contributions and your EI premiums.</p>
      ${specialRules(code)}
      <h3>Federal tax, CPP and EI</h3>
      <p>These are the same in every province outside Quebec. Federal tax in ${YEAR} is ${fedBracketText}, less 14% credits on the ${cad(fed.fed.bpa.max)} basic personal amount, the ${cad(fed.fed.cea)} Canada employment amount, base CPP and EI. ${cppText}. The <a href="/canada-take-home-pay-calculator">Canada take-home pay calculator</a> explains them.</p>`);
  }
  parts.push(`<h3>Worked example</h3>
      <p>On ${cad(CA_DEFAULT)} in ${y}, federal income tax is $${ex.tax} and ${code === 'QC' ? 'QPP and EI' : 'CPP and EI'} $${ex.social}; ${extras}. That leaves $${ex.year} a year, $${ex.month} a month or $${ex.biweekly} every two weeks.</p>
      <h3>${name} compared with the rest of Canada</h3>
      <p>On a ${cad(CA_DEFAULT)} salary, ${name} ranks #${rank} of ${CA_ORDER.length} for take-home pay in ${YEAR}.${code === 'QC' ? ' Quebec’s higher provincial tax is partly offset by the federal abatement and lower EI.' : ''}</p>
      ${rankingTable(code)}`);
  return `\n      ${parts.join('\n      ')}\n`;
}

function shortName(code) {
  return { NL: 'Newfoundland', PE: 'PEI', BC: 'BC' }[code] ?? CA_PROVINCES[code];
}
function titleFor(code, year) {
  const n = shortName(code);
  return [`${n} Income Tax & Take-Home Pay Calculator ${year}`, `${n} Take-Home Pay & Tax Calculator ${year}`, `${n} Take-Home Pay Calculator ${year}`]
    .find((t) => t.length <= 53);
}

function provincePage(code) {
  const name = CA_PROVINCES[code];
  const y = yearFor(code);
  const p = CA[y].prov[code];
  const quebec = code === 'QC';
  const years = quebec ? [y] : CA_YEARS;
  const lines = quebec
    ? 'federal and Quebec income tax, QPP, EI and QPIP'
    : `federal and ${name} income tax${code === 'ON' ? ', the Ontario Health Premium' : ''}, CPP and EI${p.payrollTax ? ` and the ${pct(p.payrollTax)} payroll tax` : ''}`;
  const descriptions = [
    `${name} paycheque calculator for ${years.join(' and ')}: ${lines} on any salary, with take-home pay per pay, month and year.`,
    `${name} paycheque calculator for ${years.join(' and ')}: ${lines} on any salary.`,
  ];
  return {
    slug: caSlug(code),
    name,
    short: shortName(code),
    province: code,
    isProvince: true,
    checked: CA_CHECKED,
    regime: null,
    jsCountry: 'CA',
    optionDefaults: { province: code, year: y },
    options: `${yearSelect(years, y)}
          <input type="hidden" data-opt="province" value="${code}">`,
    currency: { code: 'CAD', symbol: '$', precision: 2 },
    taxYear: y,
    title: titleFor(code, y),
    h1: `${name} take-home pay calculator.`,
    description: descriptions.find((d) => d.length <= 170),
    intro: quebec
      ? `Enter your salary to see ${y} federal and Quebec income tax, QPP, EI and QPIP, and your take-home pay per paycheque, month and year.`
      : `Enter your salary to see ${YEAR} federal and ${name} income tax, CPP and EI${p.payrollTax ? ', the payroll tax' : ''}, and your take-home pay per paycheque, month and year. Switch the tax year to ${PREV} for this year’s pay.`,
    taxLabel: 'Federal income tax',
    socialLabel: quebec ? 'QPP and EI' : 'CPP and EI',
    hours: '40',
    defaultAmount: CA_DEFAULT,
    biweeklyLabel: 'Bi-weekly',
    extra: null,
    examples: EXAMPLES,
    examplesNote: `For a single employee claiming the basic amounts${quebec ? '' : `, in ${YEAR}`}.`,
    guide: provinceGuide(code),
    leavesOut: [
      'RRSP and registered pension plan contributions, union dues and other payroll deductions, which lower tax.',
      'Credits beyond the basic amounts on your TD1 forms, such as for a spouse, dependants, age or disability.',
      ...(LOW_INCOME[code] ? [`Year-end items that come back as a refund, such as ${LOW_INCOME[code]}.`] : []),
      ...(quebec ? ['The Quebec prescription drug insurance premium, paid on your return if you have no group plan.'] : []),
      'Bonuses, taxable benefits and income other than salary.',
    ],
    sources: [...(quebec ? QC_SOURCES : []), ...T4127, ...(TERRITORY_SOURCES[code] ?? [])],
  };
}

export const provincePages = CA_ORDER.map(provincePage);

// The national page: a province picker instead of the old flat provincial rate.
const on = caFigures('ON');
const onSplit = split(on);
export const canadaCountry = {
  slug: 'canada-take-home-pay-calculator',
  name: 'Canada',
  checked: CA_CHECKED,
  short: 'Canada',
  regime: null,
  jsCountry: 'CA',
  optionDefaults: { province: 'ON', year: YEAR },
  options: `${yearSelect(CA_YEARS, YEAR)}
          <label class="field">Province or territory
            <select id="th-province" data-opt="province" autocomplete="off">
${CA_ORDER.map((code) => `              <option value="${code}"${code === 'ON' ? ' selected' : ''}>${CA_PROVINCES[code]}</option>`).join('\n')}
            </select>
            <small>Quebec uses ${CA_LATEST_QC} figures until Revenu Québec publishes ${YEAR}’s.</small>
          </label>`,
  currency: { code: 'CAD', symbol: '$', precision: 2 },
  taxYear: YEAR,
  title: `Canada Income Tax & Take-Home Pay Calculator ${YEAR}`,
  h1: 'Canada take-home pay calculator.',
  description: `Canadian paycheque calculator for ${YEAR} and ${PREV}: federal and provincial income tax, CPP, EI and QPP for every province and territory, on any salary.`,
  intro: `Enter your salary and province to see ${YEAR} federal and provincial income tax, CPP and EI, and your take-home pay per paycheque, month and year. Switch the tax year to ${PREV} for this year’s pay.`,
  taxLabel: 'Federal income tax',
  socialLabel: 'CPP/QPP and EI',
  hours: '40',
  defaultAmount: CA_DEFAULT,
  biweeklyLabel: 'Bi-weekly',
  extra: null,
  examples: EXAMPLES,
  examplesNote: `For a single employee in Ontario in ${YEAR}, claiming the basic amounts. Each province has its own page below.`,
  guide: `
      <h2>How Canadian take-home pay is worked out</h2>
      <p>Payroll takes four things off gross pay: federal income tax, provincial or territorial income tax, CPP contributions and EI premiums. Quebec has its own pension plan (QPP) and parental insurance (QPIP), and the Northwest Territories and Nunavut add a 2% payroll tax. This page works them all out with the CRA’s payroll formulas for the province you choose.</p>
      <h3>Federal income tax, ${YEAR}</h3>
      <table class="band-table">
        <thead><tr><th scope="col">Rate</th><th scope="col">${YEAR} taxable income</th><th scope="col">${PREV}</th></tr></thead>
        <tbody>
          ${fed.fed.bands.map((b, i, all) => {
            const prev = CA[PREV].fed.bands;
            const r = (list, j) => (j === 0 ? `Up to ${cad(list[0].upTo)}` : list[j].upTo === null ? `Over ${cad(list[j - 1].upTo)}` : `${cad(list[j - 1].upTo)} to ${cad(list[j].upTo)}`);
            return `<tr><td>${pct(b.pct)}</td><td>${r(all, i)}</td><td>${r(prev, i)}</td></tr>`;
          }).join('\n          ')}
        </tbody>
      </table>
      <p>Tax is then reduced by credits at 14%: the basic personal amount of ${cad(fed.fed.bpa.max)} (reduced gradually to ${cad(fed.fed.bpa.min)} as taxable income rises from ${cad(fed.fed.bpa.from)} to ${cad(fed.fed.bpa.to)}), the Canada employment amount of up to ${cad(fed.fed.cea)}, and your base CPP contributions and EI premiums. ${PREV} amounts: ${cad(CA[PREV].fed.bpa.max)}, ${cad(CA[PREV].fed.cea)}.</p>
      <h3>CPP, CPP2 and EI, ${YEAR}</h3>
      <p>${cppText}. The base CPP rate falls from ${pct(CA[PREV].cpp.base)} to ${pct(fed.cpp.base)} in ${YEAR}, so most employees pay a little less. The enhanced part of CPP (1 point) and all of CPP2 are deducted from income before tax rather than claimed as credits.</p>
      <h3>Worked example</h3>
      <p>In Ontario on ${cad(CA_DEFAULT)} in ${YEAR}, federal income tax is $${on.tax}, CPP and EI $${on.social}, and ${on.payroll.map((p) => `${p.label} $${p.amount}`).join(' and ')}. That leaves $${on.year} a year, or $${on.month} a month (income tax ${money2(onSplit.tax)} in all).</p>
      <h3>Take-home pay by province, ${YEAR}</h3>
      <p>The same ${cad(CA_DEFAULT)} salary takes home different amounts across Canada. Each name opens that province’s own calculator, with its brackets and rules.</p>
      ${rankingTable(null)}
`,
  leavesOut: [
    'RRSP and registered pension plan contributions, union dues and other payroll deductions, which lower tax.',
    'Credits beyond the basic amounts on your TD1 forms, such as for a spouse, dependants, age or disability.',
    'Low-income tax reductions and credits claimed on your return, such as Ontario’s LIFT credit.',
    'Bonuses, taxable benefits and income other than salary.',
  ],
  sources: [...T4127, ...QC_SOURCES.slice(0, 1)],
};
