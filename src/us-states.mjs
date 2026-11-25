// US state paycheck pages, 2026. Federal tax and FICA come from the Wasm engine (the same
// single-filer figures as /us-take-home-pay-calculator); `rule` is applied by
// src/state-tax.mjs. Every figure here was checked against the official source listed for
// that state on 2026-11-24. Where 2026 figures are not yet published the notes say so.
// Worked examples on each page are generated from these rules, so they cannot drift.

import { moreStates } from './us-states-more.mjs';
import { updates, pending2027, deductionText2027 } from './us-states-2027.mjs';
import { pretax } from './us-states-pretax.mjs';
import { married } from './us-states-married.mjs';

const SS_WAGE_BASE = 184500;

export const STATES_CHECKED = '2026-11-24';

const baseStates = [
  {
    slug: 'california-paycheck-calculator',
    name: 'California',
    abbr: 'CA',
    rule: {
      incomeLabel: 'California income tax',
      deduction: 5900,
      credits: 158,
      brackets: [
        { upTo: 11456, pct: '1' },
        { upTo: 27157, pct: '2' },
        { upTo: 42861, pct: '4' },
        { upTo: 59498, pct: '6' },
        { upTo: 75197, pct: '8' },
        { upTo: 384109, pct: '9.3' },
        { upTo: 460927, pct: '10.3' },
        { upTo: 768213, pct: '11.3' },
        { upTo: 1000000, pct: '12.3' },
        { upTo: null, pct: '13.3' },
      ],
      payroll: [{ label: 'CA State Disability Insurance (SDI)', pct: '1.3', cap: null }],
    },
    deductionText: 'the $5,900 standard deduction, with a $158 personal exemption credit taken off the tax',
    notes: 'California has nine income tax brackets, from 1% to 12.3%, plus a 1% Mental Health Services Tax on taxable income over $1 million (shown as 13.3% above). Every paycheck also pays State Disability Insurance. Since 2024 SDI has no wage cap, so the 1.3% applies to all of your pay.',
    leavesOut: [
      'The phase-out of the exemption credit at high incomes; the 2026 threshold is not published yet (2025: $252,203).',
      'Withholding differences: EDD’s 2026 withholding tables still use 2025 amounts, so paychecks can differ slightly from the tax owed for the year.',
      'Itemized deductions, the renter’s credit and other credits.',
    ],
    sources: [
      ['FTB: 2026 indexing (rate schedule, standard deduction, exemption credit)', 'https://www.ftb.ca.gov/about-ftb/newsroom/tax-news/2026/10.html'],
      ['EDD: Payroll tax rates and withholding (SDI)', 'https://edd.ca.gov/en/payroll_taxes/rates_and_withholding/'],
    ],
  },
  {
    slug: 'new-york-paycheck-calculator',
    name: 'New York',
    abbr: 'NY',
    rule: {
      incomeLabel: 'New York State income tax',
      deduction: 8000,
      // IT-2105-I (2026) single rate table, printed with whole-dollar bases.
      brackets: [
        { upTo: 8500, pct: '3.9', base: 0 },
        { upTo: 11700, pct: '4.4', base: 332 },
        { upTo: 13900, pct: '5.15', base: 473 },
        { upTo: 80650, pct: '5.4', base: 586 },
        { upTo: 215400, pct: '5.9', base: 4191 },
        { upTo: 1077550, pct: '6.85', base: 12141 },
        { upTo: 5000000, pct: '9.65', base: 71198 },
        { upTo: 25000000, pct: '10.3', base: 449714 },
        { upTo: null, pct: '10.9', base: 2509714 },
      ],
      // IT-2105-I (2026) tax computation worksheets 7 to 11, single.
      recapture: {
        start: 107650,
        full: 157650,
        flatPct: '5.9',
        phase: 50000,
        topAgi: 25000000,
        topPct: '10.9',
        tiers: [
          { over: 215400, upTo: 1077550, base: 567, incremental: 2047 },
          { over: 1077550, upTo: 5000000, base: 2614, incremental: 30172 },
          { over: 5000000, upTo: null, base: 32786, incremental: 32500 },
        ],
      },
      payroll: [
        { label: 'NY disability benefits (DBL)', pct: '0.5', cap: null, max: '31.20' },
        { label: 'NY Paid Family Leave (PFL)', pct: '0.432', cap: null, max: '411.91' },
      ],
    },
    deductionText: 'the $8,000 standard deduction',
    notes: 'New York has nine brackets for single filers, from 3.9% to 10.9%, after rate cuts for 2026, and an $8,000 standard deduction. Once income passes $107,650, New York gradually takes back the benefit of its lower brackets, so higher earners pay close to one flat rate on all taxable income; the calculator follows the state’s recapture worksheets. Employees also pay disability insurance (0.5%, at most $31.20 a year) and Paid Family Leave (0.432%, at most $411.91 in 2026).',
    local: {
      label: 'New York City or Yonkers tax (% of gross pay)',
      default: '0',
      hint: 'New York City residents pay 3.078% to 3.876% of taxable income: about 3.3% of pay at $75,000 and 3.6% at $150,000.',
      before: 'before city tax',
      error: 'Enter a city rate between 0% and 80%.',
    },
    leavesOut: [
      'New York City’s own brackets, which you enter here as one percentage of pay, and the Yonkers surcharge of 16.75% of state tax.',
      'Itemized deductions and credits such as the Empire State child credit.',
      'Withholding tables (NYS-50-T-NYS), which can differ from the tax owed.',
    ],
    sources: [
      ['NYS Tax Department: IT-2105-I (2026), rate schedule and recapture worksheets', 'https://www.tax.ny.gov/pdf/current_forms/it/it2105i.pdf'],
      ['NYS Workers’ Compensation Board: Disability benefits', 'https://www.wcb.ny.gov/content/main/DisabilityBenefits/employer-disability-benefits.jsp'],
      ['NYS Department of Financial Services: 2026 Paid Family Leave rate', 'https://www.dfs.ny.gov/apps-and-licensing/health-insurers/pfl-rate-decision-2026-page'],
    ],
  },
  {
    slug: 'texas-paycheck-calculator',
    name: 'Texas',
    abbr: 'TX',
    rule: { incomeLabel: 'Texas income tax', brackets: [], payroll: [] },
    noIncomeTax: true,
    notes: 'Texas has no state income tax, and the state constitution requires a public vote before one could be introduced. Your paycheck only loses federal income tax, Social Security and Medicare, and there is no state disability or paid-leave deduction. Texas raises its revenue through sales and property taxes, which do not come out of pay.',
    leavesOut: [
      'Pre-tax deductions such as 401(k) and health insurance, which lower federal tax.',
      'Filing statuses other than single, and federal credits.',
    ],
    sources: [
      ['Texas Comptroller: Taxes', 'https://comptroller.texas.gov/taxes/'],
    ],
  },
  {
    slug: 'florida-paycheck-calculator',
    name: 'Florida',
    abbr: 'FL',
    rule: { incomeLabel: 'Florida income tax', brackets: [], payroll: [] },
    noIncomeTax: true,
    notes: 'Florida’s constitution bars a state income tax on individuals, so wages are taxed only by the federal government: income tax, Social Security and Medicare. There are no state payroll deductions for employees, and Florida cities and counties do not tax wages either.',
    leavesOut: [
      'Pre-tax deductions such as 401(k) and health insurance, which lower federal tax.',
      'Filing statuses other than single, and federal credits.',
    ],
    sources: [
      ['Florida Department of Revenue: Taxes', 'https://floridarevenue.com/taxes/taxesfees/Pages/default.aspx'],
    ],
  },
  {
    slug: 'pennsylvania-paycheck-calculator',
    name: 'Pennsylvania',
    abbr: 'PA',
    rule: {
      incomeLabel: 'Pennsylvania income tax',
      brackets: [{ upTo: null, pct: '3.07' }],
      payroll: [{ label: 'PA unemployment compensation (UC)', pct: '0.07', cap: null }],
    },
    deductionText: 'no deduction at all: Pennsylvania taxes wages from the first dollar',
    notes: 'Pennsylvania taxes all wages at one flat 3.07% rate, with no standard deduction or personal exemption. Employees also pay 0.07% unemployment compensation tax on all wages. Almost every municipality and school district adds a local earned income tax, which the calculator includes at 1% to start; change it to your area’s rate.',
    local: {
      label: 'Local earned income tax (% of gross pay)',
      default: '1',
      hint: 'Most areas charge about 1% combined. Philadelphia residents pay 3.74% until June 2026 and 3.735% after.',
      before: 'before local tax',
      error: 'Enter a local rate between 0% and 80%.',
    },
    leavesOut: [
      'The Local Services Tax of up to $52 a year where your workplace levies it.',
      'Tax Forgiveness, which reduces or cancels state tax for low incomes.',
      'Your exact local earned income tax rate, which depends on where you live and work.',
    ],
    sources: [
      ['PA Department of Revenue: Tax rates', 'https://www.pa.gov/agencies/revenue/resources/tax-rates'],
      ['PA Department of Labor & Industry: UC tax highlights', 'https://www.pa.gov/agencies/dli/resources/for-employers-and-educators/how-to-file/uc-tax/yearly-tax-highlights'],
      ['DCED: Local income tax information', 'https://dced.pa.gov/local-government/local-income-tax-information/'],
      ['City of Philadelphia: Wage Tax', 'https://www.phila.gov/services/payments-assistance-taxes/taxes/business-taxes/business-taxes-by-type/wage-tax-employers/'],
    ],
  },
  {
    slug: 'illinois-paycheck-calculator',
    name: 'Illinois',
    abbr: 'IL',
    rule: {
      incomeLabel: 'Illinois income tax',
      deduction: [[250000, 2925], [null, 0]],
      brackets: [{ upTo: null, pct: '4.95' }],
      payroll: [],
    },
    deductionText: 'the $2,925 personal exemption (none once income passes $250,000)',
    notes: 'Illinois charges one flat 4.95% rate. Each person gets a $2,925 exemption for 2026, up from $2,850, but it disappears entirely once income passes $250,000. Illinois has no state payroll deductions for employees and no local income taxes, so the calculation is short.',
    leavesOut: [
      'Extra withholding allowances on Form IL-W-4, which change paychecks but not the tax owed.',
      'Credits such as the property tax and education expense credits.',
    ],
    sources: [
      ['Illinois Department of Revenue: Exemption allowance', 'https://tax.illinois.gov/questionsandanswers/answer.851.html'],
      ['Illinois Department of Revenue: IL-700-T withholding tables (2026)', 'https://tax.illinois.gov/content/dam/soi/en/web/tax/forms/withholding/documents/currentyear/il-700-t.pdf'],
    ],
  },
  {
    slug: 'ohio-paycheck-calculator',
    name: 'Ohio',
    abbr: 'OH',
    rule: {
      incomeLabel: 'Ohio income tax',
      deduction: [[40000, 2400], [80000, 2150], [499999, 1900], [null, 0]],
      brackets: [
        { upTo: 26050, pct: '0' },
        { upTo: null, pct: '2.75', add: 332 },
      ],
      payroll: [],
    },
    deductionText: 'the personal exemption ($2,400 up to $40,000 of income, $2,150 up to $80,000, $1,900 below $500,000)',
    notes: 'Ohio taxes nothing on the first $26,050 of income after the personal exemption. Above that, 2026 tax is a flat $332 plus 2.75% of the excess, after the 2025 budget moved Ohio to a single rate. Most Ohio cities and villages levy their own income tax as well, usually 1% to 2.5%; enter your city’s rate to include it.',
    local: {
      label: 'City income tax (% of gross pay)',
      default: '0',
      hint: 'Most Ohio cities charge 1% to 2.5%; Columbus and Cleveland charge 2.5%. Add any school district income tax too.',
      before: 'before city tax',
      error: 'Enter a city rate between 0% and 80%.',
    },
    leavesOut: [
      'The $20 per-exemption credit and other nonrefundable credits.',
      'Withholding tables, which changed on 1 August 2026 and do not match the tax owed exactly.',
      'The 2026 exemption amounts come from the Department of Taxation’s draft 2026 booklet.',
    ],
    sources: [
      ['Ohio Department of Taxation: What’s new', 'https://tax.ohio.gov/individual/who-must-file/whats-new'],
      ['Ohio Revised Code 5747.025 (personal exemption)', 'https://codes.ohio.gov/ohio-revised-code/section-5747.025'],
      ['Ohio Department of Taxation: Employer withholding', 'https://tax.ohio.gov/business/employer-withholding'],
    ],
  },
  {
    slug: 'georgia-paycheck-calculator',
    name: 'Georgia',
    abbr: 'GA',
    rule: {
      incomeLabel: 'Georgia income tax',
      deduction: 15000,
      brackets: [{ upTo: null, pct: '4.99' }],
      payroll: [],
    },
    deductionText: 'the $15,000 standard deduction',
    notes: 'Georgia moved to a single flat rate in 2024 and cut it again for 2026: HB 463, signed in May 2026, set 4.99% for the whole year, retroactive to January. Single filers deduct $15,000 and there is no separate personal exemption. Employers withheld at 5.19% until 11 May 2026, so paychecks early in the year took a little more than the tax owed.',
    leavesOut: [
      'The dependent deduction ($5,000 each) and Georgia tax credits.',
      'The difference between 2026 withholding (5.19% until May) and the tax owed.',
    ],
    sources: [
      ['Georgia DOR: Employer’s Tax Guide 2026', 'https://dor.georgia.gov/document/document/2026-employers-tax-guide-updated-september-2026/download'],
      ['Georgia DOR: Important tax updates', 'https://dor.georgia.gov/taxes/important-tax-updates'],
    ],
  },
  {
    slug: 'north-carolina-paycheck-calculator',
    name: 'North Carolina',
    abbr: 'NC',
    rule: {
      incomeLabel: 'North Carolina income tax',
      deduction: 12750,
      brackets: [{ upTo: null, pct: '3.99' }],
      payroll: [],
    },
    deductionText: 'the $12,750 standard deduction',
    notes: 'North Carolina charges a flat 3.99% for 2026 on income above its $12,750 standard deduction for single filers. There is no personal exemption, no state payroll deduction for employees and no local income tax.',
    leavesOut: [
      'Itemized deductions and the child deduction.',
      'Extra withholding chosen on Form NC-4.',
    ],
    sources: [
      ['NCDOR: Withholding tables and instructions (2026)', 'https://www.ncdor.gov/income-tax-withholding-tables-and-instructions-employers/open'],
      ['NCDOR: Standard deduction', 'https://www.ncdor.gov/taxes-forms/individual-income-tax/filing-topics/north-carolina-standard-deduction-or-north-carolina-itemized-deductions'],
    ],
  },
  {
    slug: 'michigan-paycheck-calculator',
    name: 'Michigan',
    abbr: 'MI',
    rule: {
      incomeLabel: 'Michigan income tax',
      deduction: 5900,
      brackets: [{ upTo: null, pct: '4.25' }],
      payroll: [],
    },
    deductionText: 'the $5,900 personal exemption (there is no standard deduction for working-age filers)',
    notes: 'Michigan charges a flat 4.25% after a $5,900 personal exemption for 2026. Twenty-four cities, including Detroit and Grand Rapids, add their own income tax; Detroit residents pay 2.4% and most other cities charge residents 1%.',
    local: {
      label: 'City income tax (% of gross pay)',
      default: '0',
      hint: 'Only 24 cities levy one. Detroit residents pay 2.4%; most others charge residents 1% and non-residents 0.5%.',
      before: 'before city tax',
      error: 'Enter a city rate between 0% and 80%.',
    },
    leavesOut: [
      'City income tax exemptions, such as Detroit’s $600 a year.',
      'The homestead property tax credit and other credits.',
    ],
    sources: [
      ['Michigan Treasury: 2026 Michigan Income Tax Withholding Guide (Form 446)', 'https://www.michigan.gov/taxes/-/media/Project/Websites/taxes/Forms/SUW/TY2026/446_Withholding-Guide_2026.pdf'],
      ['Michigan Treasury: Cities that impose an income tax', 'https://www.michigan.gov/taxes/questions/iit/accordion/general/what-cities-impose-an-income-tax'],
    ],
  },
  {
    slug: 'new-jersey-paycheck-calculator',
    name: 'New Jersey',
    abbr: 'NJ',
    rule: {
      incomeLabel: 'New Jersey income tax',
      // No tax at gross income of $10,000 or less (single and separate filing threshold).
      lowTable: { maxGross: 10000, rows: [[10000, 0]] },
      deduction: 1000,
      brackets: [
        { upTo: 20000, pct: '1.4' },
        { upTo: 35000, pct: '1.75' },
        { upTo: 40000, pct: '3.5' },
        { upTo: 75000, pct: '5.525' },
        { upTo: 500000, pct: '6.37' },
        { upTo: 1000000, pct: '8.97' },
        { upTo: null, pct: '10.75' },
      ],
      payroll: [
        { label: 'NJ unemployment and workforce (UI/WF)', pct: '0.425', cap: 44800 },
        { label: 'NJ temporary disability (TDI)', pct: '0.19', cap: 171100 },
        { label: 'NJ family leave insurance (FLI)', pct: '0.23', cap: 171100 },
      ],
    },
    deductionText: 'the $1,000 personal exemption (New Jersey has no standard deduction)',
    notes: 'New Jersey has seven brackets for single filers, from 1.4% to 10.75%, and only a $1,000 personal exemption, so nearly all of your pay is taxable. Employees also make three state contributions: unemployment and workforce funds (0.425% of the first $44,800), temporary disability insurance (0.19%) and family leave insurance (0.23%), both on the first $171,100.',
    leavesOut: [
      'Property tax deductions and credits, and the earned income credit.',
      'Withholding rate tables A to E, which can differ from the tax owed.',
    ],
    sources: [
      ['NJ Division of Taxation: 2026 NJ-1040-ES instructions (rate schedule)', 'https://www.nj.gov/treasury/taxation/pdf/current/1040esi.pdf'],
      ['NJ Division of Taxation: Exemptions', 'https://www.nj.gov/treasury/taxation/njit2.shtml'],
      ['NJ Department of Labor: Contribution rates and wage bases', 'https://www.nj.gov/labor/ea/employer-services/rate-info/'],
    ],
  },
  {
    slug: 'virginia-paycheck-calculator',
    name: 'Virginia',
    abbr: 'VA',
    rule: {
      incomeLabel: 'Virginia income tax',
      deduction: 9680,
      brackets: [
        { upTo: 3000, pct: '2' },
        { upTo: 5000, pct: '3' },
        { upTo: 17000, pct: '5' },
        { upTo: null, pct: '5.75' },
      ],
      payroll: [],
    },
    deductionText: 'the $8,750 standard deduction and the $930 personal exemption',
    notes: 'Virginia’s four brackets have not changed in decades, so almost all of a typical salary is taxed at 5.75%. For 2026 a single filer deducts the $8,750 standard deduction and a $930 personal exemption. There are no state payroll deductions for employees and no local income taxes.',
    leavesOut: [
      'The standard deduction rising for 2027, and the low-income tax credit.',
      'Age and other subtractions from income.',
    ],
    sources: [
      ['Virginia Tax: 2025 Form 760 instructions (rate schedule)', 'https://www.tax.virginia.gov/sites/default/files/vatax-pdf/2025-760-instructions.pdf'],
      ['Virginia Tax: New Virginia tax laws', 'https://www.tax.virginia.gov/news/new-virginia-tax-laws'],
    ],
  },
  {
    slug: 'massachusetts-paycheck-calculator',
    name: 'Massachusetts',
    abbr: 'MA',
    rule: {
      incomeLabel: 'Massachusetts income tax',
      deduction: 4400,
      ficaDeduction: 2000,
      brackets: [
        { upTo: 1107750, pct: '5' },
        { upTo: null, pct: '9' },
      ],
      payroll: [{ label: 'MA Paid Family and Medical Leave (PFML)', pct: '0.46', cap: SS_WAGE_BASE }],
    },
    deductionText: 'the $4,400 personal exemption and up to $2,000 of the Social Security and Medicare tax you pay',
    notes: 'Massachusetts taxes wages at 5%, plus a 4% surtax on income over $1,107,750 for 2026 (shown as 9% above). Single filers get a $4,400 exemption and can deduct up to $2,000 of the Social Security and Medicare tax they pay. Employees also fund Paid Family and Medical Leave: up to 0.46% of pay in 2026, on wages up to the Social Security wage base.',
    leavesOut: [
      'Employers who pay some or all of the PFML share for their employees.',
      'Rent, commuter and other Massachusetts deductions and credits.',
    ],
    sources: [
      ['Mass.gov: Tax rates', 'https://www.mass.gov/info-details/tax-rates'],
      ['Mass.gov: Personal income tax exemptions', 'https://www.mass.gov/info-details/personal-income-tax-exemptions'],
      ['Mass.gov: PFML contribution rates', 'https://www.mass.gov/info-details/paid-family-and-medical-leave-employer-contribution-rates-and-calculator'],
    ],
  },
  {
    slug: 'arizona-paycheck-calculator',
    name: 'Arizona',
    abbr: 'AZ',
    rule: {
      incomeLabel: 'Arizona income tax',
      deduction: 16100,
      brackets: [{ upTo: null, pct: '2.5' }],
      payroll: [],
    },
    deductionText: 'a $16,100 standard deduction (the federal amount; Arizona matched it for 2025 but has not published 2026)',
    notes: 'Arizona has a flat 2.5% income tax, the lowest flat rate of any state that taxes wages. Its standard deduction has matched the federal one, $15,750 for 2025; this page assumes it matches the federal $16,100 for 2026, which the Department of Revenue has not confirmed yet. Withholding works differently: you choose a percentage of pay on Form A-4, 2% if you do not, so paychecks may not match the tax owed.',
    leavesOut: [
      'Your Form A-4 withholding percentage, which sets what each paycheck takes.',
      'Arizona credits, such as the family tax credit.',
    ],
    sources: [
      ['ADOR: 2026 estimated tax booklet (140ES)', 'https://azdor.gov/sites/default/files/document/FORMS_INDIVIDUAL_2026_140ESBooklet.pdf'],
      ['ADOR: Form A-4 (2026)', 'https://azdor.gov/sites/default/files/document/FORMS_WITHHOLDING_2026_A-4_f.pdf'],
    ],
  },
  {
    slug: 'colorado-paycheck-calculator',
    name: 'Colorado',
    abbr: 'CO',
    rule: {
      incomeLabel: 'Colorado income tax',
      deduction: 16100,
      brackets: [{ upTo: null, pct: '4.4' }],
      payroll: [{ label: 'CO FAMLI paid leave premium', pct: '0.44', cap: SS_WAGE_BASE }],
    },
    deductionText: 'the $16,100 federal standard deduction (Colorado starts from federal taxable income)',
    notes: 'Colorado taxes federal taxable income at a flat 4.4%, so it uses the same $16,100 standard deduction as your federal return. Legislative forecasts do not expect the temporary TABOR rate cut for 2026. Employers can take up to half of the 0.88% FAMLI paid-leave premium from your pay (0.44%). Denver and a few other cities add a small monthly occupational privilege tax.',
    leavesOut: [
      'Denver’s $5.75-a-month occupational privilege tax and similar taxes in a few other cities.',
      'Employers who pay the whole FAMLI premium themselves.',
      'The add-back of deductions for high earners.',
    ],
    sources: [
      ['Colorado Legislative Council: March 2026 forecast', 'https://content.leg.colorado.gov/sites/default/files/march2026forecastwithcover-accessible.pdf'],
      ['Colorado FAMLI: 2026 premiums', 'https://famli.colorado.gov/news-article/update-your-employee-headcount-for-2026-premiums'],
      ['Colorado DOR: DR 0004 (2026)', 'https://tax.colorado.gov/sites/default/files/documents/DR_0004_2026.pdf'],
    ],
  },
  {
    slug: 'washington-paycheck-calculator',
    name: 'Washington',
    abbr: 'WA',
    rule: {
      incomeLabel: 'Washington income tax',
      brackets: [],
      payroll: [
        { label: 'WA Cares long-term care (0.58%)', pct: '0.58', cap: null },
        { label: 'WA Paid Family and Medical Leave', pct: '0.807159', cap: SS_WAGE_BASE },
      ],
    },
    noIncomeTax: true,
    notes: 'Washington has no income tax on wages, but two state programs come out of every paycheck. WA Cares, the long-term care insurance, takes 0.58% of all wages. Paid family and medical leave has a 1.13% premium in 2026, of which employees pay 71.43%, about 0.81% of pay, on wages up to the Social Security wage base.',
    leavesOut: [
      'The hourly employee share of workers’ compensation (L&I), which depends on your job.',
      'Exemptions from WA Cares for people with approved private long-term care insurance.',
    ],
    sources: [
      ['WA Cares Fund: Employers', 'https://wacaresfund.wa.gov/employers/'],
      ['Employment Security Department: 2026 PFML premium', 'https://esd.wa.gov/about-us/news-release/2025/paid-family-medical-leave-premium-rate-increases-113-2026'],
    ],
  },
  {
    slug: 'wisconsin-paycheck-calculator',
    name: 'Wisconsin',
    abbr: 'WI',
    rule: {
      incomeLabel: 'Wisconsin income tax',
      deduction: 700,
      slidingDeduction: { max: 13960, tiers: [{ over: 20120, pct: '12' }] },
      brackets: [
        { upTo: 15110, pct: '3.5' },
        { upTo: 51950, pct: '4.4' },
        { upTo: 332720, pct: '5.3' },
        { upTo: null, pct: '7.65' },
      ],
      payroll: [],
    },
    deductionText: 'the sliding standard deduction ($13,960, cut by 12% of income over $20,120 and gone by about $136,450) and the $700 personal exemption',
    notes: 'Wisconsin has four brackets, from 3.5% to 7.65%, after the 2025 budget widened the 4.4% band. Its standard deduction slides: single filers get $13,960 at lower incomes, reduced by 12 cents for each dollar over $20,120, so it disappears at about $136,450. There are no state payroll deductions for employees and no local income taxes.',
    leavesOut: [
      'Withholding (Publication W-166), which uses its own formula and can differ from the tax owed.',
      'Credits such as the homestead credit and the married couple credit.',
    ],
    sources: [
      ['Wisconsin DOR: 2026 Form 1-ES instructions (rate schedule and standard deduction)', 'https://www.revenue.wi.gov/TaxForms2026/2026-Form1-ES-Inst.pdf'],
    ],
  },
  {
    slug: 'missouri-paycheck-calculator',
    name: 'Missouri',
    abbr: 'MO',
    rule: {
      incomeLabel: 'Missouri income tax',
      deduction: 16100,
      federalDeduction: { pctTiers: [[25000, '35'], [50000, '25'], [100000, '15'], [125000, '5'], [null, '0']], cap: 5000 },
      brackets: [
        { upTo: 1348, pct: '0' },
        { upTo: 2696, pct: '2' },
        { upTo: 4044, pct: '2.5' },
        { upTo: 5392, pct: '3' },
        { upTo: 6740, pct: '3.5' },
        { upTo: 8088, pct: '4' },
        { upTo: 9436, pct: '4.5' },
        { upTo: null, pct: '4.7' },
      ],
      payroll: [],
    },
    deductionText: 'the $16,100 standard deduction and part of your federal income tax (35% of it at low incomes, falling to none above $125,000, at most $5,000)',
    notes: 'Missouri’s rates climb from 2% to 4.7% in small steps, so almost all of a typical salary is taxed at 4.7%. Missouri uses the federal $16,100 standard deduction and also lets you deduct a share of your federal income tax: 35% of it at low incomes, falling to 15% between $50,000 and $100,000 and to nothing above $125,000, capped at $5,000. Kansas City and St. Louis add a 1% earnings tax.',
    local: {
      label: 'Kansas City or St. Louis earnings tax (% of gross pay)',
      default: '0',
      hint: 'Both cities charge 1% of wages to residents and to people who work in the city.',
      before: 'before city tax',
      error: 'Enter a city rate between 0% and 80%.',
    },
    leavesOut: [
      'The 2026 brackets come from the Department of Revenue’s 2026 withholding formula; the 2026 return instructions are not out yet.',
      'The federal tax deduction percentages are confirmed on the 2025 forms.',
    ],
    sources: [
      ['Missouri DOR: 2026 withholding tax formula', 'https://dor.mo.gov/forms/Withholding%20Formula_2026.pdf'],
      ['Missouri DOR: 2025 MO-1040A instructions (federal tax deduction)', 'https://dor.mo.gov/forms/MO-1040A%20Instructions_2025.pdf'],
      ['City of St. Louis: Earnings tax', 'https://www.stlouis-mo.gov/government/departments/collector/earnings-tax/individual-earnings-tax-info.cfm'],
    ],
  },
  {
    slug: 'oregon-paycheck-calculator',
    name: 'Oregon',
    abbr: 'OR',
    rule: {
      incomeLabel: 'Oregon income tax',
      deduction: 2910,
      federalDeduction: { capTiers: [[124999, 8750], [129999, 7000], [134999, 5250], [139999, 3500], [144999, 1750], [null, 0]] },
      credits: [[100000, 263], [null, 0]],
      brackets: [
        { upTo: 4550, pct: '4.75' },
        { upTo: 11400, pct: '6.75' },
        { upTo: 125000, pct: '8.75' },
        { upTo: null, pct: '9.9' },
      ],
      payroll: [
        { label: 'Paid Leave Oregon', pct: '0.6', cap: SS_WAGE_BASE },
        { label: 'Oregon statewide transit tax', pct: '0.1', cap: null },
      ],
    },
    deductionText: 'the $2,910 standard deduction and your federal income tax (up to $8,750, less above $125,000), with a $263 personal credit below $100,000',
    notes: 'Oregon has some of the highest rates in the country: 8.75% on most of a typical salary and 9.9% above $125,000. It softens that by letting you subtract your federal income tax, up to $8,750 in 2026 and phased out between $125,000 and $145,000. Employees also pay 0.6% for Paid Leave Oregon and a 0.1% statewide transit tax.',
    leavesOut: [
      'Portland-area income taxes: Metro’s 1% over $128,000 and Multnomah County’s 1.5% over $125,000.',
      'The Workers’ Benefit Fund assessment (0.9 cents an hour, about $19 a year full-time) and the kicker credit.',
      'The 2026 federal tax cap ($8,750) and personal credit ($263) come from the 2026 withholding formulas; return instructions are not out yet.',
    ],
    sources: [
      ['Oregon DOR: 2026 withholding tax formulas', 'https://www.oregon.gov/dor/forms/FormsPubs/withholding-tax-formulas_206-436_2026.pdf'],
      ['Oregon DOR: 2026 combined payroll tax instructions', 'https://www.oregon.gov/dor/forms/FormsPubs/combined-payroll_211-155-2_2026.pdf'],
      ['Oregon Employment Department: Paid Leave Oregon rates', 'https://www.oregon.gov/employ/Businesses/Tax/Pages/Current-Tax-Rate.aspx'],
      ['City of Portland: Metro and Multnomah County personal taxes', 'https://www.portland.gov/revenue/personal-tax'],
    ],
  },
  {
    slug: 'indiana-paycheck-calculator',
    name: 'Indiana',
    abbr: 'IN',
    rule: {
      incomeLabel: 'Indiana income tax',
      localLabel: 'County income tax',
      localOnTaxable: true,
      deduction: 1000,
      brackets: [{ upTo: null, pct: '2.95' }],
      payroll: [],
    },
    deductionText: 'the $1,000 personal exemption (Indiana has no standard deduction)',
    notes: 'Indiana charges a flat 2.95% for 2026, down from 3%, after a $1,000 personal exemption. Every county adds its own income tax on the same income, from 0.5% in Porter County to 3% in Randolph County; the calculator starts with Marion County (Indianapolis) at 2.02%.',
    local: {
      label: 'County income tax (% of taxable income)',
      default: '2.02',
      hint: 'Marion County (Indianapolis) is 2.02%, Allen 1.59%, Hamilton 1.10%, Lake 1.5%. The rate is set by the county you lived in on 1 January.',
      before: 'before county tax',
      error: 'Enter a county rate between 0% and 80%.',
    },
    leavesOut: [
      'Credits such as the unified tax credit for the elderly and the earned income credit.',
      'Mid-year county rate changes (Boone County changed on 1 October 2026).',
    ],
    sources: [
      ['Indiana DOR: Departmental Notice #1 (state and county rates)', 'https://www.in.gov/dor/files/dn01.pdf'],
    ],
  },
  {
    slug: 'maryland-paycheck-calculator',
    name: 'Maryland',
    abbr: 'MD',
    rule: {
      incomeLabel: 'Maryland income tax',
      localLabel: 'County income tax',
      localOnTaxable: true,
      deduction: [[100000, 6600], [125000, 5000], [150000, 4200], [null, 3400]],
      brackets: [
        { upTo: 1000, pct: '2' },
        { upTo: 2000, pct: '3' },
        { upTo: 3000, pct: '4' },
        { upTo: 100000, pct: '4.75' },
        { upTo: 125000, pct: '5' },
        { upTo: 150000, pct: '5.25' },
        { upTo: 250000, pct: '5.5' },
        { upTo: 500000, pct: '5.75' },
        { upTo: 1000000, pct: '6.25' },
        { upTo: null, pct: '6.5' },
      ],
      payroll: [],
    },
    deductionText: 'the $3,400 standard deduction and the $3,200 personal exemption (cut to $1,600, $800 and then nothing as income passes $100,000, $125,000 and $150,000)',
    notes: 'Maryland has ten brackets, though most salaries fall in the 4.75% band, and every county and Baltimore City adds a local income tax on the same income, usually 3.20%. The 2025 budget made the standard deduction a flat amount; this page uses $3,400 for 2026, from the 2026 withholding guide. Paid family leave contributions do not start until 2027.',
    local: {
      label: 'County income tax (% of taxable income)',
      default: '3.2',
      hint: 'Most counties and Baltimore City charge 3.20%. Rates run from 2.25% (Worcester) to 3.30% (Dorchester and Kent); Anne Arundel and Frederick use tiers.',
      before: 'before county tax',
      error: 'Enter a county rate between 0% and 80%.',
    },
    leavesOut: [
      'The 2026 standard deduction is $3,400 in the 2026 withholding guide but $3,350 in the 2026 estimated-tax worksheet; return instructions will settle it.',
      'Tiered county rates in Anne Arundel and Frederick, and paid leave (FAMLI) contributions, which start in January 2027.',
    ],
    sources: [
      ['Comptroller of Maryland: 2026 withholding tax facts', 'https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/legal-publications/facts/withholding-tax-facts-2026.pdf'],
      ['Comptroller of Maryland: 2026 employer withholding guide', 'https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/instructions/withholding/2026/withholding-guide.pdf'],
      ['Comptroller of Maryland: 2026 state and local withholding rates', 'https://www.marylandcomptroller.gov/content/dam/mdcomp/md/state-payroll/memos/2026/2026-maryland-state-and-local-withholding-information.pdf'],
      ['Maryland Department of Labor: FAMLI contributions', 'https://paidleave.maryland.gov/employers/contributions'],
    ],
  },
  {
    slug: 'south-carolina-paycheck-calculator',
    name: 'South Carolina',
    abbr: 'SC',
    rule: {
      incomeLabel: 'South Carolina income tax',
      phaseOutDeduction: { max: 15000, start: 40000, end: 95000, roundDownTo: 10 },
      brackets: [
        { upTo: 30000, pct: '1.99' },
        { upTo: null, pct: '5.21' },
      ],
      payroll: [],
    },
    deductionText: 'the new South Carolina income adjusted deduction ($15,000, phased out between $40,000 and $95,000 of income)',
    notes: 'South Carolina rewrote its income tax for 2026 (Act 110, signed in March 2026). It now starts from federal adjusted gross income, gives single filers a $15,000 deduction that phases out between $40,000 and $95,000, and taxes the first $30,000 of taxable income at 1.99% and everything above at 5.21%. There are no state payroll deductions and no local income taxes.',
    leavesOut: [
      'Withholding: the 2026 tables were issued under the old law, so paychecks may not match the tax owed for 2026.',
      'South Carolina credits and subtractions, such as for retirement income.',
    ],
    sources: [
      ['SC Department of Revenue: Information Letter #26-20 (Act 110 of 2026)', 'https://dor.sc.gov/sites/dor/files/policies/IL26-20.pdf'],
    ],
  },
  {
    slug: 'tennessee-paycheck-calculator',
    name: 'Tennessee',
    abbr: 'TN',
    rule: { incomeLabel: 'Tennessee income tax', brackets: [], payroll: [] },
    noIncomeTax: true,
    notes: 'Tennessee has no income tax on wages, and since 2021 no tax on investment income either, after the Hall income tax was fully repealed. Your paycheck only loses federal income tax, Social Security and Medicare, with no state payroll deductions and no local income taxes.',
    leavesOut: [
      'Pre-tax deductions such as 401(k) and health insurance, which lower federal tax.',
      'Filing statuses other than single, and federal credits.',
    ],
    sources: [
      ['Tennessee Department of Revenue: Hall income tax repeal', 'https://www.tn.gov/revenue/taxes/hall-income-tax.html'],
    ],
  },
  {
    slug: 'minnesota-paycheck-calculator',
    name: 'Minnesota',
    abbr: 'MN',
    rule: {
      incomeLabel: 'Minnesota income tax',
      slidingDeduction: { max: 15300, tiers: [{ over: 244400, pct: '3' }, { over: 337800, pct: '10' }], maxCutPct: '80' },
      brackets: [
        { upTo: 33310, pct: '5.35' },
        { upTo: 109430, pct: '6.8' },
        { upTo: 203150, pct: '7.85' },
        { upTo: null, pct: '9.85' },
      ],
      payroll: [{ label: 'MN Paid Leave', pct: '0.44', cap: 185000 }],
    },
    deductionText: 'the $15,300 standard deduction (reduced only above $244,400 of income)',
    notes: 'Minnesota has four brackets, from 5.35% to 9.85%, and a $15,300 standard deduction for 2026. Minnesota’s paid leave program started on 1 January 2026: the premium is 0.88% of pay, and employers can take up to half of it, 0.44%, from employees, on wages up to $185,000.',
    leavesOut: [
      'Employers who pay more than half of the paid leave premium.',
      'Credits such as the working family credit and the renter’s credit.',
    ],
    sources: [
      ['Minnesota Department of Revenue: 2026 inflation-adjusted amounts', 'https://www.revenue.state.mn.us/sites/default/files/2025-12/inflation-adjusted-amounts-2026.pdf'],
      ['Minnesota Department of Revenue: 2026 tax calculation', 'https://www.revenue.state.mn.us/sites/default/files/2026-10/it-algorithm-26.pdf'],
      ['Minnesota Statutes 268B.14 (paid leave premiums)', 'https://www.revisor.mn.gov/statutes/cite/268B.14'],
    ],
  },
];

// Every state page, A to Z: the original pages above with their 2027 updates from
// src/us-states-2027.mjs, and the pages added from src/us-states-more.mjs. A state's
// rule2027 is its full 2027 rule where any 2027 figure is published (pending2027 says which
// parts are still 2026 amounts); without one, the 2027 tax year uses its 2026 rule.
export const states = [
  ...baseStates.map((st) => {
    const u = updates.find((x) => x.abbr === st.abbr);
    if (!u) throw new Error(`No 2027 update for ${st.abbr}`);
    return {
      ...st,
      rule2027: u.rule2027,
      notes2027: u.notes2027,
      sources2027: u.sources2027,
      pending2027: pending2027[st.abbr] ?? '',
      ...(deductionText2027[st.abbr] ? { deductionText2027: deductionText2027[st.abbr] } : {}),
    };
  }),
  ...moreStates,
].map((st) => {
  // Pre-tax deduction treatment (federal treatment where the research found no exception).
  const p = pretax[st.abbr] ?? {};
  const rules = {
    income: { k401: true, sec125: true, hsa: true, ...(p.income ?? {}) },
    payroll: { k401: false, sec125: true, ...(p.payroll ?? {}) },
    ...(p.payrollByProgram ? { payrollByProgram: p.payrollByProgram } : {}),
  };
  // Married, head-of-household and separate rules (src/us-states-married.mjs).
  const m = married[st.abbr];
  const by = m ? { byStatus: m.byStatus } : {};
  const by2027 = m ? { byStatus: m.byStatus2027 ?? m.byStatus } : {};
  return {
    ...st,
    rule: { ...st.rule, pretax: rules, ...by },
    rule2027: st.rule2027 ? { ...st.rule2027, pretax: rules, ...by2027 } : st.rule2027,
    // Research notes may point at their own `needs` field, which is not on the page.
    marriedNote: (m?.notes ?? '').replace(/\s*\(see needs\)/g, ''),
    marriedSources: m?.sources ?? [],
    marriedCheck: m?.check ?? [],
    // Every filing status is available where state tax does not depend on it (no income tax)
    // or where married, head-of-household and separate rules are all researched.
    allStatuses: Boolean(st.noIncomeTax || (m && ['joint', 'head', 'separate'].every((s) => m.byStatus?.[s]))),
    pretaxSources: p.sources ?? [],
    pretaxNote: (p.note ?? '').replace('its SDI (1.3% in 2026, no wage cap) is', 'its SDI is'),
  };
}).sort((a, b) => a.name.localeCompare(b.name));
