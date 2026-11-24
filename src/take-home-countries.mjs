// One take-home pay page per country, rendered by build.mjs from src/take-home.html.
// The calculator, default result and example table are computed by the Wasm engine
// (calc_tax in converter.rs); everything written here is that country's own guide.
// Figures quoted in prose must match the constants in converter.rs (test.mjs checks).

import { countryTakeHome } from './country-tax.mjs';

export const TAX_CHECKED = '2026-11-23';

const baseCountries = [
  {
    slug: 'us-take-home-pay-calculator',
    name: 'United States',
    short: 'US',
    regime: 8,
    // Computed by src/us-federal.mjs (filing status, pre-tax deductions, pay frequency); for a
    // single filer with no deductions it equals engine regime 8/1 exactly (test.mjs).
    usPaycheck: true,
    // The page opens on 2027; the tax year box switches the engine to 2026 (regime 1).
    years: [{ year: '2027', regime: 8 }, { year: '2026', regime: 1 }],
    currency: { code: 'USD', symbol: '$', precision: 2 },
    taxYear: '2027',
    title: 'US Paycheck Calculator 2027: Take-Home Pay After Tax',
    h1: 'US take-home pay calculator.',
    description: 'US paycheck calculator for 2027 or 2026: federal tax for any filing status, Social Security, Medicare, 401(k), health and HSA deductions, per paycheck.',
    intro: 'Enter your salary to see 2027 federal income tax, Social Security and Medicare, and your paycheck after tax. Switch the tax year to 2026 for this year’s paychecks, and add a state rate to include state and local income tax.',
    taxLabel: 'Federal income tax',
    taxLabelWithExtra: 'Income tax (federal + state)',
    socialLabel: 'Social Security and Medicare',
    hours: '40',
    defaultAmount: '75000',
    biweeklyLabel: 'Bi-weekly',
    extra: {
      label: 'State and local income tax (% of gross pay)',
      default: '0',
      hint: 'Leave at 0 for the nine states with no tax on wages, such as Texas and Florida, or enter an average rate for your state.',
      before: 'before state tax',
      error: 'Enter a state rate between 0% and 80%.',
    },
    examples: ['30000', '40000', '50000', '60000', '75000', '100000', '125000', '150000', '200000', '250000'],
    examplesNote: 'In the nine states with no income tax on wages, these are the full take-home figures.',
    guide: `
      <h2>How US take-home pay is worked out</h2>
      <p>Your paycheck loses three things: federal income tax, FICA (Social Security and Medicare), and in most states a state income tax. This page works out the federal parts exactly for a single filer and adds state tax as the rate you enter.</p>
      <h3>Federal income tax, 2027 and 2026</h3>
      <p>The standard deduction comes off first: $16,600 for 2027, up from $16,100 for 2026. The rest is taxed in brackets, which the IRS raises each year for inflation:</p>
      <table class="band-table">
        <thead><tr><th scope="col">Rate</th><th scope="col">2027 taxable income (single)</th><th scope="col">2026</th></tr></thead>
        <tbody>
          <tr><td>10%</td><td>Up to $12,800</td><td>Up to $12,400</td></tr>
          <tr><td>12%</td><td>$12,800 to $52,025</td><td>$12,400 to $50,400</td></tr>
          <tr><td>22%</td><td>$52,025 to $109,125</td><td>$50,400 to $105,700</td></tr>
          <tr><td>24%</td><td>$109,125 to $208,325</td><td>$105,700 to $201,775</td></tr>
          <tr><td>32%</td><td>$208,325 to $264,550</td><td>$201,775 to $256,225</td></tr>
          <tr><td>35%</td><td>$264,550 to $661,375</td><td>$256,225 to $640,600</td></tr>
          <tr><td>37%</td><td>Over $661,375</td><td>Over $640,600</td></tr>
        </tbody>
      </table>
      <h3>Social Security and Medicare</h3>
      <p>Social Security takes 6.2% of wages up to the wage base: $192,300 in 2027 (at most $11,922.60 a year) and $184,500 in 2026 ($11,439). Medicare takes 1.45% of all wages, plus an extra 0.9% on wages above $200,000. Neither has a standard deduction, which is why FICA can be larger than income tax on lower salaries.</p>
      <h3>Worked example, 2027</h3>
      <p>On $75,000, taxable income is $58,400 after the standard deduction. Federal tax is $1,280 + $4,707 + $1,402.50 = $7,389.50. Social Security is $4,650 and Medicare $1,087.50. That leaves $61,873 a year before state tax, or $2,379.73 every two weeks: $280.50 more than in 2026, when the same salary kept $61,592.50.</p>
      <h3>Filing status</h3>
      <p>Married couples filing jointly get twice the single standard deduction ($33,200 for 2027) and brackets roughly twice as wide, so on the same $75,000 a joint return pays $4,504 of federal income tax instead of $7,389.50. Head of household, for a single parent, sits in between. The <a href="/2027-tax-brackets">2027 tax brackets</a> page lists every status. The Additional Medicare Tax starts at $250,000 for a joint return and $125,000 when married filing separately.</p>
      <h3>401(k), health insurance and HSA</h3>
      <p>Traditional 401(k) and 403(b) contributions come out before income tax but not before Social Security and Medicare. Health, dental and vision premiums paid through your employer’s cafeteria plan, and HSA contributions made through payroll, come out before both. So a 6% 401(k) contribution on $75,000 ($4,500) cuts the federal income tax of a single filer by $990, its 22% bracket rate, and the paycheck by less than the contribution.</p>`,
    leavesOut: [
      'Real state and city brackets. The rate you enter is applied to all gross pay.',
      'Tax credits such as the child tax credit, and catch-up 401(k) contributions for people aged 50 and over.',
      'Roth 401(k) contributions, which come out after tax: enter them as 0% here and subtract them yourself.',
      'The new deductions for tips, overtime pay and taxpayers aged 65 and over.',
    ],
    sources: [
      ['IRS: Tax inflation adjustments for tax year 2027 (Rev. Proc. 2026-35)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
      ['IRS: Tax inflation adjustments for tax year 2026', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
      ['SSA: Contribution and benefit base', 'https://www.ssa.gov/oact/cola/cbb.html'],
      ['IRS: Additional Medicare Tax', 'https://www.irs.gov/taxtopics/tc560'],
    ],
  },
  {
    slug: 'uk-take-home-pay-calculator',
    name: 'United Kingdom',
    short: 'UK',
    regime: 2,
    // Computed by src/country-tax.mjs (ukTax), which matches engine regime 2 exactly for the
    // rest of the UK and adds Scotland, student loans and pensions.
    jsCountry: 'UK',
    options: `          <label class="field">Where you live
            <select id="th-region" data-opt="region" autocomplete="off">
              <option value="ruk" selected>England, Wales or N. Ireland</option>
              <option value="scotland">Scotland</option>
            </select>
          </label>
          <label class="field">Student loan
            <select id="th-loan" data-opt="loan" autocomplete="off">
              <option value="" selected>None</option>
              <option value="1">Plan 1</option>
              <option value="2">Plan 2</option>
              <option value="4">Plan 4 (Scotland)</option>
              <option value="5">Plan 5</option>
            </select>
          </label>
          <label class="field">Pension (% of salary)
            <input id="th-pension" data-opt="pensionPct" type="text" inputmode="decimal" value="0" autocomplete="off">
          </label>
          <label class="field">Pension scheme
            <select id="th-pension-type" data-opt="pensionType" autocomplete="off">
              <option value="sacrifice" selected>Salary sacrifice</option>
              <option value="netpay">Net pay arrangement</option>
              <option value="ras">Relief at source</option>
            </select>
          </label>
          <label class="field check"><input id="th-postgrad" data-opt="postgrad" type="checkbox" autocomplete="off"> Postgraduate loan</label>`,
    currency: { code: 'GBP', symbol: '£', precision: 2 },
    taxYear: '2026/27',
    title: 'UK Take-Home Pay & PAYE Tax Calculator 2026/27',
    h1: 'UK take-home pay calculator.',
    description: 'Work out your UK take-home pay for 2026/27: income tax (including Scotland), National Insurance, student loan and pension on any salary.',
    intro: 'Enter your salary to see PAYE income tax, National Insurance and what reaches your bank account each month for 2026/27. Choose Scotland for Scottish income tax, and add a student loan or pension.',
    taxLabel: 'Income tax',
    socialLabel: 'National Insurance',
    hours: '37.5',
    defaultAmount: '35000',
    biweeklyLabel: 'Every two weeks',
    extra: null,
    examples: ['20000', '25000', '30000', '35000', '40000', '50000', '60000', '80000', '100000', '125140', '150000'],
    examplesNote: '£125,140 is where the Personal Allowance runs out.',
    guide: `
      <h2>How UK take-home pay is worked out</h2>
      <p>Income tax and National Insurance are both charged on gross pay, but on different slices of it.</p>
      <h3>Income tax, 2026/27</h3>
      <table class="band-table">
        <thead><tr><th scope="col">Band</th><th scope="col">Taxable pay</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          <tr><td>Personal Allowance</td><td>Up to £12,570</td><td>0%</td></tr>
          <tr><td>Basic rate</td><td>£12,571 to £50,270</td><td>20%</td></tr>
          <tr><td>Higher rate</td><td>£50,271 to £125,140</td><td>40%</td></tr>
          <tr><td>Additional rate</td><td>Over £125,140</td><td>45%</td></tr>
        </tbody>
      </table>
      <p>The Personal Allowance shrinks by £1 for every £2 you earn above £100,000, so it is gone at £125,140. Between those two figures each extra £1 costs 40p in tax plus 20p from the lost allowance: a marginal rate of 60% before National Insurance.</p>
      <h3>National Insurance</h3>
      <p>Employees pay Class 1 National Insurance at 8% on pay between £12,570 and £50,270 a year, and 2% on everything above £50,270. Unlike income tax it is worked out on each pay period, so the yearly figure here assumes the same pay every month.</p>
      <h3>Worked example</h3>
      <p>On a £35,000 salary, £22,430 is taxed at 20% (£4,486.00) and the same £22,430 attracts 8% National Insurance (£1,794.40). That leaves £28,719.60 a year, or £2,393.30 a month.</p>
      <h3>Scottish income tax, 2026/27</h3>
      <p>If you live in Scotland, income tax has six bands, applied to pay above your Personal Allowance. National Insurance is the same as in the rest of the UK.</p>
      <table class="band-table">
        <thead><tr><th scope="col">Band</th><th scope="col">Pay with the full allowance</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          <tr><td>Starter</td><td>£12,571 to £16,537</td><td>19%</td></tr>
          <tr><td>Basic</td><td>£16,538 to £29,526</td><td>20%</td></tr>
          <tr><td>Intermediate</td><td>£29,527 to £43,662</td><td>21%</td></tr>
          <tr><td>Higher</td><td>£43,663 to £75,000</td><td>42%</td></tr>
          <tr><td>Advanced</td><td>£75,001 to £125,140</td><td>45%</td></tr>
          <tr><td>Top</td><td>Over £125,140</td><td>48%</td></tr>
        </tbody>
      </table>
      <p>Below about £33,500 a Scottish taxpayer pays slightly less income tax than in England (£39.67 less at £25,000); above it, more. On £35,000 the difference is £15.07, on £60,000 it is £1,750.05.</p>
      <h3>Student loans</h3>
      <p>Repayments are 9% of pay above your plan’s threshold (6% for a postgraduate loan, which you repay alongside any undergraduate plan): Plan 1 £26,900, Plan 2 £29,385, Plan 4 £33,795, Plan 5 £25,000 and postgraduate £21,000 a year for 2026/27. On £40,000 with a Plan 2 loan that is £955.35 a year.</p>
      <h3>Pensions</h3>
      <p>With <strong>salary sacrifice</strong> the contribution comes off your pay before income tax and National Insurance. A <strong>net pay arrangement</strong> takes it before income tax but not National Insurance. With <strong>relief at source</strong> it comes from pay after tax and your provider adds 20% basic-rate relief, so 80p of every £1 comes from you; higher-rate relief is claimed separately. Under auto-enrolment, at least 5% comes from you and 3% from your employer, on qualifying earnings between £6,240 and £50,270.</p>`,
    leavesOut: [
      'Pensions worked out on qualifying earnings only; the percentage here applies to the whole salary.',
      'Higher-rate pension relief claimed through Self Assessment under relief at source.',
      'Benefits in kind, other income, and tax codes other than 1257L (or S1257L in Scotland).',
      'Student loan deductions, which payroll rounds down each pay period, so the yearly total can be slightly lower.',
    ],
    sources: [
      ['HMRC: Rates and thresholds for employers 2026 to 2027 (Scottish bands, student loans)', 'https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027'],
      ['GOV.UK: Scottish Income Tax', 'https://www.gov.uk/scottish-income-tax'],
      ['GOV.UK: Repaying your student loan', 'https://www.gov.uk/repaying-your-student-loan/what-you-pay'],
      ['GOV.UK: Tax on your private pension contributions', 'https://www.gov.uk/tax-on-your-private-pension/pension-tax-relief'],
      ['GOV.UK: Income Tax rates and Personal Allowances', 'https://www.gov.uk/income-tax-rates'],
      ['GOV.UK: Income over £100,000', 'https://www.gov.uk/income-tax-rates/income-over-100000'],
      ['GOV.UK: National Insurance rates', 'https://www.gov.uk/national-insurance/how-much-you-pay'],
    ],
  },
  {
    slug: 'canada-take-home-pay-calculator',
    name: 'Canada',
    short: 'Canada',
    regime: 3,
    currency: { code: 'CAD', symbol: '$', precision: 2 },
    taxYear: '2026',
    title: 'Canada Income Tax & Take-Home Pay Calculator 2026',
    h1: 'Canada take-home pay calculator.',
    description: 'Estimate your Canadian take-home pay for 2026: federal income tax, CPP, CPP2 and EI on any salary, with an optional provincial rate.',
    intro: 'Enter your salary to see 2026 federal income tax, CPP and EI contributions, and your net pay. Add your province’s rate to include provincial tax.',
    taxLabel: 'Federal income tax',
    taxLabelWithExtra: 'Income tax (federal + provincial)',
    socialLabel: 'CPP and EI',
    hours: '40',
    defaultAmount: '65000',
    biweeklyLabel: 'Bi-weekly',
    extra: {
      label: 'Provincial tax (% of taxable income)',
      default: '0',
      hint: 'Leave at 0 to see federal tax only, or enter a single average rate for your province.',
      before: 'before provincial tax',
      error: 'Enter a provincial rate between 0% and 80%.',
    },
    examples: ['40000', '50000', '60000', '70000', '80000', '100000', '120000', '150000', '200000'],
    guide: `
      <h2>How Canadian take-home pay is worked out</h2>
      <p>Payroll takes three things off gross pay: federal income tax, provincial or territorial income tax, and your CPP and EI contributions. This page works out the federal and payroll parts exactly and leaves provincial tax to the rate you enter.</p>
      <h3>Federal income tax, 2026</h3>
      <table class="band-table">
        <thead><tr><th scope="col">Taxable income</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          <tr><td>Up to $58,523</td><td>14%</td></tr>
          <tr><td>$58,523 to $117,045</td><td>20.5%</td></tr>
          <tr><td>$117,045 to $181,440</td><td>26%</td></tr>
          <tr><td>$181,440 to $258,482</td><td>29%</td></tr>
          <tr><td>Over $258,482</td><td>33%</td></tr>
        </tbody>
      </table>
      <p>Tax is then reduced by non-refundable credits at 14%: the basic personal amount of $16,452 (reduced gradually to $14,829 as taxable income rises from $181,440 to $258,482), the Canada employment amount of up to $1,501, and the base part of your CPP and EI contributions.</p>
      <h3>CPP, CPP2 and EI</h3>
      <p>Employees pay CPP at 5.95% of pay between $3,500 and $74,600, then CPP2 at 4% on pay between $74,600 and $85,000. EI premiums are 1.63% of pay up to $68,900. The enhanced part of CPP (1 of the 5.95 points) and all of CPP2 are deducted from income before tax rather than claimed as credits.</p>
      <h3>Worked example</h3>
      <p>On $65,000, CPP is $3,659.25 (base $3,044.25 plus enhanced $615.00) and EI is $1,059.50, $4,718.75 in all. Federal income tax after credits is $6,306.98, leaving $53,974.27 a year before provincial tax, or $4,497.86 a month.</p>`,
    leavesOut: [
      'Real provincial and territorial brackets and credits. The rate you enter is applied to all taxable income.',
      'Quebec, which has its own pension plan (QPP), parental insurance (QPIP) and a federal abatement.',
      'RRSP and pension deductions, union dues, and other credits such as the Canada workers benefit.',
    ],
    sources: [
      ['CRA: Tax rates and income brackets for individuals', 'https://www.canada.ca/en/revenue-agency/services/tax/individuals/tax-rates-brackets.html'],
      ['CRA: CPP contribution rates, maximums and exemptions', 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/payroll-deductions-contributions/canada-pension-plan-cpp/cpp-contribution-rates-maximums-exemptions.html'],
      ['CRA: EI premium rates and maximums', 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/payroll-deductions-contributions/employment-insurance-ei/ei-premium-rates-maximums.html'],
    ],
  },
  {
    slug: 'australia-take-home-pay-calculator',
    name: 'Australia',
    short: 'Australia',
    regime: 4,
    currency: { code: 'AUD', symbol: '$', precision: 2 },
    taxYear: '2026–27',
    title: 'Australia Pay & PAYG Tax Calculator 2026–27',
    h1: 'Australia take-home pay calculator.',
    description: 'Work out your Australian take-home pay for 2026–27: resident income tax and the Medicare levy on any salary, with fortnightly and monthly pay.',
    intro: 'Enter your salary to see resident income tax (PAYG) for 2026–27, the Medicare levy, and your pay after tax each fortnight and month.',
    taxLabel: 'Income tax',
    socialLabel: 'Medicare levy',
    hours: '38',
    defaultAmount: '80000',
    biweeklyLabel: 'Fortnightly',
    extra: null,
    examples: ['30000', '45000', '60000', '70000', '80000', '100000', '120000', '135000', '150000', '190000', '250000'],
    guide: `
      <h2>How Australian take-home pay is worked out</h2>
      <p>For an Australian resident who claims the tax-free threshold, pay after tax is salary minus income tax and the Medicare levy. Superannuation is paid by your employer on top of your salary, so it does not come out of take-home pay.</p>
      <h3>Resident income tax, 2026–27</h3>
      <table class="band-table">
        <thead><tr><th scope="col">Taxable income</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          <tr><td>$0 to $18,200</td><td>0%</td></tr>
          <tr><td>$18,201 to $45,000</td><td>15%</td></tr>
          <tr><td>$45,001 to $135,000</td><td>30%</td></tr>
          <tr><td>$135,001 to $190,000</td><td>37%</td></tr>
          <tr><td>Over $190,000</td><td>45%</td></tr>
        </tbody>
      </table>
      <p>From 1 July 2026 the rate on income between $18,201 and $45,000 falls from 16% to 15%. It is legislated to fall again, to 14%, from 1 July 2027.</p>
      <h3>Medicare levy</h3>
      <p>The levy is 2% of taxable income. Below $28,011 there is none, and just above that it is 10% of the amount over $28,011 until that reaches the full 2%. The $28,011 threshold is the 2025–26 figure; the 2026–27 threshold is usually announced in the May Budget and will be updated here.</p>
      <h3>Worked example</h3>
      <p>On $80,000, income tax is $4,020 on the slice to $45,000 plus $10,500 on the slice above it, $14,520 in all. The Medicare levy is $1,600, leaving $63,880 a year, $5,323.33 a month or $2,456.92 a fortnight.</p>`,
    leavesOut: [
      'The low income tax offset of up to $700, which lowers tax on incomes under $66,667.',
      'HELP and other study loan repayments, and the Medicare levy surcharge for higher earners without private hospital cover.',
      'Salary sacrifice into super, deductions, and non-resident or working holiday maker rates.',
    ],
    sources: [
      ['ATO: Tax rates for Australian residents', 'https://www.ato.gov.au/tax-rates-and-codes/tax-rates-australian-residents'],
      ['ATO: Medicare levy reduction for low-income earners', 'https://www.ato.gov.au/individuals-and-families/medicare-and-private-health-insurance/medicare-levy/medicare-levy-reduction/medicare-levy-reduction-for-low-income-earners'],
    ],
  },
  {
    slug: 'india-take-home-pay-calculator',
    name: 'India',
    short: 'India',
    regime: 6,
    currency: { code: 'INR', symbol: '₹', precision: 2 },
    taxYear: 'FY 2026–27',
    title: 'India In-Hand Salary Calculator FY 2026–27',
    h1: 'India take-home salary calculator.',
    description: 'Calculate your in-hand salary for FY 2026–27 under the new tax regime: slab tax, the ₹12 lakh rebate with marginal relief, and 4% cess.',
    intro: 'Enter your annual CTC or gross salary to see income tax under the new regime for FY 2026–27 and your in-hand pay each month.',
    taxLabel: 'Income tax including 4% cess',
    socialLabel: null,
    hours: '48',
    defaultAmount: '1500000',
    biweeklyLabel: null,
    extra: null,
    examples: ['600000', '800000', '1000000', '1200000', '1275000', '1300000', '1500000', '1800000', '2000000', '2500000', '3000000', '4000000', '5000000'],
    examplesNote: 'Salaries up to ₹12.75 lakh pay no tax; the surcharge above ₹50 lakh is not included.',
    guide: `
      <h2>How in-hand salary is worked out under the new regime</h2>
      <p>The new tax regime is the default for salaried employees. Starting from gross salary, a ₹75,000 standard deduction gives taxable income, slab rates apply to that, and a 4% health and education cess is added to the tax.</p>
      <h3>Slab rates, FY 2026–27</h3>
      <table class="band-table">
        <thead><tr><th scope="col">Taxable income</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          <tr><td>Up to ₹4 lakh</td><td>0%</td></tr>
          <tr><td>₹4 lakh to ₹8 lakh</td><td>5%</td></tr>
          <tr><td>₹8 lakh to ₹12 lakh</td><td>10%</td></tr>
          <tr><td>₹12 lakh to ₹16 lakh</td><td>15%</td></tr>
          <tr><td>₹16 lakh to ₹20 lakh</td><td>20%</td></tr>
          <tr><td>₹20 lakh to ₹24 lakh</td><td>25%</td></tr>
          <tr><td>Above ₹24 lakh</td><td>30%</td></tr>
        </tbody>
      </table>
      <h3>The ₹12 lakh rebate and marginal relief</h3>
      <p>If taxable income is ₹12 lakh or less, a rebate cancels the tax, so a salary of up to ₹12.75 lakh pays nothing. Just above that limit, marginal relief caps the tax at the amount by which taxable income exceeds ₹12 lakh, so earning ₹1,000 more never costs more than about ₹1,040 in tax once cess is added. Relief runs out at a taxable income of about ₹12.7 lakh, where normal slab tax becomes the smaller figure.</p>
      <h3>Worked example</h3>
      <p>On ₹15 lakh, taxable income is ₹14.25 lakh. Slab tax is ₹20,000 + ₹40,000 + ₹33,750 = ₹93,750, and with 4% cess ₹97,500. That leaves ₹14,02,500 a year, or ₹1,16,875 a month.</p>`,
    leavesOut: [
      'The old tax regime and its deductions, such as 80C, HRA and home loan interest.',
      'The surcharge on income above ₹50 lakh, so the examples stop at ₹50 lakh.',
      'Employee provident fund contributions, professional tax, and employer contributions that are part of CTC but not paid out.',
    ],
    sources: [
      ['Income Tax Department: Salaried individuals for AY 2027–28', 'https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1'],
    ],
  },
];

// Appended to src/take-home-countries.mjs: five countries computed by src/country-tax.mjs.
// Worked figures in the guides come from the same functions (th() below), so prose and
// calculator cannot disagree.
const th = (code, amount, opts = {}) => countryTakeHome(code, BigInt(amount) * 100n, opts, 4000, 52);
const yearSelect = (years, selected) => `          <label class="field">Tax year
            <select id="th-opt-year" data-opt="year" autocomplete="off">
${years.map(([value, label]) => `              <option value="${value}"${value === selected ? ' selected' : ''}>${label}</option>`).join('\n')}
            </select>
          </label>`;

const ie = th('IE', 50000, { year: '2026' });
const ie27 = th('IE', 50000, { year: '2027' });
const mt = th('MT', 30000, { year: '2027' });
const nz = th('NZ', 70000, { kiwisaver: '3.5' });
const sg = th('SG', 72000, { cpf: 'yes' });
const za = th('ZA', 420000);

export const moreCountries = [
  {
    slug: 'ireland-take-home-pay-calculator',
    name: 'Ireland',
    short: 'Ireland',
    regime: null,
    jsCountry: 'IE',
    optionDefaults: { year: '2026' },
    options: yearSelect([['2026', '2026'], ['2027', '2027 (Budget 2027)']], '2026'),
    currency: { code: 'EUR', symbol: '€', precision: 2 },
    taxYear: '2026',
    title: 'Ireland Take-Home Pay & Tax Calculator 2026',
    h1: 'Ireland take-home pay calculator.',
    description: 'Work out your take-home pay in Ireland: income tax with the personal and PAYE credits, USC and PRSI on any salary, for 2026 or Budget 2027.',
    intro: 'Enter your gross salary to see income tax, the Universal Social Charge and PRSI for a single PAYE employee, and what reaches your account each month. Switch to 2027 for the Budget 2027 changes.',
    taxLabel: 'Income tax',
    socialLabel: 'PRSI',
    hours: '39',
    defaultAmount: '50000',
    biweeklyLabel: 'Every two weeks',
    extra: null,
    examples: ['25000', '30000', '35000', '40000', '44000', '50000', '60000', '70000', '80000', '100000', '150000'],
    examplesNote: '€44,000 is where the 40% rate starts for a single person in 2026.',
    guide: `
      <h2>How Irish take-home pay is worked out</h2>
      <p>A PAYE employee pays three things on salary: income tax, the Universal Social Charge (USC) and PRSI. Each works on gross pay in its own way.</p>
      <h3>Income tax, 2026</h3>
      <p>The first €44,000 is taxed at 20% and the rest at 40%. Two tax credits, the personal credit and the employee (PAYE) credit of €2,000 each, then come off the tax, so €4,000 in all.</p>
      <h3>Universal Social Charge, 2026</h3>
      <table class="band-table">
        <thead><tr><th scope="col">Income</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          <tr><td>First €12,012</td><td>0.5%</td></tr>
          <tr><td>€12,012 to €28,700</td><td>2%</td></tr>
          <tr><td>€28,700 to €70,044</td><td>3%</td></tr>
          <tr><td>Over €70,044</td><td>8%</td></tr>
        </tbody>
      </table>
      <p>If your total income is €13,000 or less, no USC is due at all.</p>
      <h3>PRSI</h3>
      <p>Class A employees pay PRSI on all pay once it is over €352 a week. The rate rose from 4.2% to 4.35% on 1 October 2026, so a full year of equal monthly pay is nine months at 4.2% and three at 4.35%. Between €352.01 and €424 a week a PRSI credit of up to €12 a week reduces it.</p>
      <h3>Worked example</h3>
      <p>On €50,000, income tax is €8,800 + €2,400 − €4,000 = €${ie.tax}, USC is €${ie.payroll[0].amount} and PRSI €${ie.social}. That leaves €${ie.year} a year, or €${ie.month} a month.</p>
      <h3>Budget 2027</h3>
      <p>Budget 2027 raises the 20% band to €46,500, both tax credits to €2,125 and the top of the 2% USC band to €30,300; PRSI stays 4.35% until it rises by a further 0.15 points on 1 October 2027. On €50,000 that means €${ie27.year} a year in 2027. These are the announced figures in the Finance (No.2) Bill 2026.</p>`,
    leavesOut: [
      'The rent tax credit and other credits you may claim, and pension contributions, which reduce income tax.',
      'Married, civil partner and single-parent tax bands and credits.',
      'Reduced USC rates for people aged 70 and over or with a full medical card.',
      'PRSI and tax worked out on each pay date; the yearly figure assumes equal monthly pay.',
    ],
    sources: [
      ['Revenue: Tax rates, bands and reliefs', 'https://www.revenue.ie/en/personal-tax-credits-reliefs-and-exemptions/tax-relief-charts/index.aspx'],
      ['Revenue: USC rates and thresholds', 'https://www.revenue.ie/en/jobs-and-pensions/usc/standard-rates-thresholds.aspx'],
      ['Department of Social Protection: PRSI contribution rates (SW14, January 2026)', 'https://assets.gov.ie/static/documents/cb168977/PRSI_C20260116_Contribution_Rates_and_User_Guide_-_SW_14_-_English_Version_-_January_2026_.pdf-web.pdf'],
      ['Department of Social Protection: PRSI changes from 1 October 2026', 'https://assets.gov.ie/static/documents/64de05a7/20260623_20250620_Mid_Year_Advance_Notice_-_June_2026_final.pdf_FINAL_3.pdf'],
      ['Department of Finance: Budget 2027 tax policy changes', 'https://assets.gov.ie/static/documents/3aa2894e/Budget_2027_-_Tax_Policy_Changes_Summary_-_Eng.pdf'],
    ],
  },
  {
    slug: 'malta-take-home-pay-calculator',
    name: 'Malta',
    short: 'Malta',
    regime: null,
    jsCountry: 'MT',
    optionDefaults: { year: '2027' },
    options: yearSelect([['2027', '2027'], ['2026', '2026']], '2027'),
    currency: { code: 'EUR', symbol: '€', precision: 2 },
    taxYear: '2027',
    title: 'Malta Salary & Tax Calculator 2027: Net Pay',
    h1: 'Malta take-home pay calculator.',
    description: 'Work out your net salary in Malta: income tax at the single rates and Class 1 social security on any salary, for 2027 or 2026.',
    intro: 'Enter your gross yearly salary to see income tax at the single rates, your social security contribution and your net pay each month. Switch to 2026 for this year’s contribution rates.',
    taxLabel: 'Income tax',
    socialLabel: 'Social security (Class 1)',
    hours: '40',
    defaultAmount: '30000',
    biweeklyLabel: 'Every two weeks',
    extra: null,
    examples: ['15000', '20000', '25000', '30000', '35000', '40000', '50000', '60000', '80000', '100000'],
    examplesNote: 'Social security stops rising at about €29,900 a year (the weekly maximum).',
    guide: `
      <h2>How Maltese take-home pay is worked out</h2>
      <p>An employee pays income tax and a Class 1 social security contribution. The single rates below apply to a single person, or to anyone who chooses single computation.</p>
      <h3>Income tax, single rates</h3>
      <table class="band-table">
        <thead><tr><th scope="col">Chargeable income</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          <tr><td>Up to €12,000</td><td>0%</td></tr>
          <tr><td>€12,001 to €16,000</td><td>15%</td></tr>
          <tr><td>€16,001 to €60,000</td><td>25%</td></tr>
          <tr><td>Over €60,000</td><td>35%</td></tr>
        </tbody>
      </table>
      <p>The rates are the same for 2026 and 2027. The official table writes them as the top rate less a fixed amount, such as 25% of income less €3,400, which gives the same result.</p>
      <h3>Social security, Class 1</h3>
      <p>For employees born from 1962, the contribution is 10% of the basic weekly wage, with a weekly maximum of €57.43 in 2027 (€55.93 in 2026) once the wage passes €574.30 a week. On a low wage a flat €23.99 a week applies instead (€22.94 in 2026). The year here has 52 contribution weeks.</p>
      <h3>Worked example, 2027</h3>
      <p>On €30,000, income tax is €${mt.tax} and social security €${mt.social}, leaving €${mt.year} a year, or €${mt.month} a month.</p>`,
    leavesOut: [
      'The statutory bonuses and cost-of-living increase paid on top of salary.',
      'Married and parent rates, and the tax credits and deductions they bring.',
      'Contributions for employees born before 1962, who have a lower maximum.',
      'Whether social security reduces chargeable income; this page assumes it does not.',
    ],
    sources: [
      ['MTCA: Tax rates for individuals, 2027', 'https://mtca.gov.mt/personal-tax/tax-rates/tax-ratesindividuals/2027'],
      ['MTCA: Tax rates for individuals, 2026', 'https://mtca.gov.mt/personal-tax/tax-rates/tax-ratesindividuals/2026'],
      ['MTCA: Class 1 social security contribution rates, 2027', 'https://mtca.gov.mt/personal-tax/fss/social-security-contribution-rates/class-1---social-security-contribution-rates/2027'],
      ['MTCA: Class 1 social security contribution rates, 2026', 'https://mtca.gov.mt/personal-tax/fss/social-security-contribution-rates/class-1---social-security-contribution-rates/2026'],
    ],
  },
  {
    slug: 'new-zealand-take-home-pay-calculator',
    name: 'New Zealand',
    short: 'NZ',
    regime: null,
    jsCountry: 'NZ',
    optionDefaults: { kiwisaver: '3.5' },
    options: `          <label class="field">KiwiSaver
            <select id="th-kiwisaver" data-opt="kiwisaver" autocomplete="off">
              <option value="0">Not a member</option>
              <option value="3">3% (temporary rate)</option>
              <option value="3.5" selected>3.5% (default)</option>
              <option value="4">4%</option>
              <option value="6">6%</option>
              <option value="8">8%</option>
              <option value="10">10%</option>
            </select>
          </label>
          <label class="field check"><input id="th-nz-loan" data-opt="studentLoan" type="checkbox" autocomplete="off"> Student loan</label>`,
    currency: { code: 'NZD', symbol: '$', precision: 2 },
    taxYear: '2026/27',
    title: 'NZ PAYE & Take-Home Pay Calculator 2026/27',
    h1: 'New Zealand take-home pay calculator.',
    description: 'Work out your New Zealand take-home pay for 2026/27: PAYE income tax, the ACC levy, the independent earner tax credit, KiwiSaver and student loan.',
    intro: 'Enter your salary to see PAYE tax, the ACC earners’ levy, KiwiSaver and student loan deductions for the year from 1 April 2026, and your pay each fortnight.',
    taxLabel: 'Income tax (PAYE)',
    socialLabel: 'ACC earners’ levy',
    hours: '40',
    defaultAmount: '70000',
    biweeklyLabel: 'Fortnightly',
    extra: null,
    examples: ['30000', '40000', '50000', '60000', '70000', '80000', '100000', '120000', '150000', '200000'],
    examplesNote: 'With KiwiSaver at the 3.5% default and no student loan.',
    guide: `
      <h2>How New Zealand take-home pay is worked out</h2>
      <p>PAYE takes income tax and the ACC earners’ levy from every pay, plus KiwiSaver and student loan repayments if they apply to you.</p>
      <h3>Income tax, 2026/27</h3>
      <table class="band-table">
        <thead><tr><th scope="col">Income</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          <tr><td>Up to $15,600</td><td>10.5%</td></tr>
          <tr><td>$15,601 to $53,500</td><td>17.5%</td></tr>
          <tr><td>$53,501 to $78,100</td><td>30%</td></tr>
          <tr><td>$78,101 to $180,000</td><td>33%</td></tr>
          <tr><td>Over $180,000</td><td>39%</td></tr>
        </tbody>
      </table>
      <p>On incomes from $24,000 to $66,000 the independent earner tax credit takes $520 a year off the tax, falling by 13 cents per dollar to nothing at $70,000. It is not available if you receive Working for Families, a main benefit or NZ Super.</p>
      <h3>ACC, KiwiSaver and student loans</h3>
      <p>The ACC earners’ levy is 1.75% of earnings up to $156,641. KiwiSaver members contribute 3.5% of gross pay by default from 1 April 2026 (4% from April 2028), or 4%, 6%, 8% or 10% if they choose; contributions come from pay after tax. Student loan repayments are 12% of pay over $24,128 a year.</p>
      <h3>Worked example</h3>
      <p>On $70,000, income tax is $${nz.tax} (the independent earner tax credit has run out at this income), the ACC levy is $${nz.social} and KiwiSaver at 3.5% is $${nz.payroll[0].amount}, leaving $${nz.year} a year or $${nz.biweekly} a fortnight.</p>`,
    leavesOut: [
      'Secondary tax codes for a second job, and the extra pay (ESCT on employer KiwiSaver) that does not come from your salary.',
      'Working for Families and other credits.',
      'The government KiwiSaver contribution, paid into your account rather than through pay.',
    ],
    sources: [
      ['Inland Revenue: Tax rates for individuals', 'https://www.ird.govt.nz/income-tax/income-tax-for-individuals/tax-codes-and-tax-rates-for-individuals/tax-rates-for-individuals'],
      ['Inland Revenue: ACC earners’ levy rates', 'https://www.ird.govt.nz/income-tax/income-tax-for-individuals/acc-clients-and-carers/acc-earners-levy-rates'],
      ['Inland Revenue: Independent earner tax credit', 'https://www.ird.govt.nz/income-tax/income-tax-for-individuals/individual-tax-credits/independent-earner-tax-credit-ietc'],
      ['Inland Revenue: KiwiSaver changes', 'https://www.ird.govt.nz/kiwisaver-changes'],
      ['Inland Revenue: Payroll calculations and business rules, 2026/27', 'https://www.ird.govt.nz/-/media/project/ir/home/documents/digital-service-providers/software-providers/payroll-calculations-business-rules-specifications/payroll-calculations-and-business-rules-specification.pdf'],
    ],
  },
  {
    slug: 'singapore-take-home-pay-calculator',
    name: 'Singapore',
    short: 'Singapore',
    regime: null,
    jsCountry: 'SG',
    optionDefaults: { cpf: 'yes' },
    options: `          <label class="field wide">Residency
            <select id="th-sg-cpf" data-opt="cpf" autocomplete="off">
              <option value="yes" selected>Singapore citizen or PR, age 55 or below (CPF)</option>
              <option value="no">Foreign employee, tax resident (no CPF)</option>
            </select>
          </label>`,
    currency: { code: 'SGD', symbol: '$', precision: 2 },
    taxYear: 'YA 2027',
    title: 'Singapore Take-Home Pay & CPF Calculator 2026',
    h1: 'Singapore take-home pay calculator.',
    description: 'Work out your Singapore take-home pay: employee CPF and resident income tax on any salary for 2026 income (YA 2027), with monthly pay after CPF.',
    intro: 'Enter your salary to see your 20% CPF contribution, the income tax due on 2026 income and what you keep each month. Choose foreign employee for pay without CPF.',
    taxLabel: 'Income tax',
    socialLabel: 'CPF (employee)',
    hours: '44',
    defaultAmount: '72000',
    biweeklyLabel: null,
    extra: null,
    examples: ['36000', '48000', '60000', '72000', '84000', '96000', '120000', '150000', '200000', '300000'],
    examplesNote: 'For a citizen or PR aged 55 or below paid 12 equal monthly salaries, without bonuses.',
    guide: `
      <h2>How Singapore take-home pay is worked out</h2>
      <p>Citizens and permanent residents pay CPF on every salary. Income tax is not withheld: it is assessed the following year on the year’s income, so 2026 income is taxed in year of assessment 2027.</p>
      <h3>CPF</h3>
      <p>Employees aged 55 or below contribute 20% of ordinary wages (the employer adds 17%), on wages up to $8,000 a month from January 2026, so at most $19,200 a year from salary. CPF goes into your own accounts, so it is savings rather than tax, and it is not counted in the effective tax rate here.</p>
      <h3>Income tax, resident rates</h3>
      <table class="band-table">
        <thead><tr><th scope="col">Chargeable income</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          <tr><td>First $20,000</td><td>0%</td></tr>
          <tr><td>$20,001 to $30,000</td><td>2%</td></tr>
          <tr><td>$30,001 to $40,000</td><td>3.5%</td></tr>
          <tr><td>$40,001 to $80,000</td><td>7%</td></tr>
          <tr><td>$80,001 to $120,000</td><td>11.5%</td></tr>
          <tr><td>$120,001 to $160,000</td><td>15%</td></tr>
          <tr><td>$160,001 to $200,000</td><td>18%</td></tr>
          <tr><td>$200,001 to $240,000</td><td>19%</td></tr>
          <tr><td>$240,001 to $280,000</td><td>19.5%</td></tr>
          <tr><td>$280,001 to $320,000</td><td>20%</td></tr>
          <tr><td>$320,001 to $500,000</td><td>22%</td></tr>
          <tr><td>$500,001 to $1,000,000</td><td>23%</td></tr>
          <tr><td>Over $1,000,000</td><td>24%</td></tr>
        </tbody>
      </table>
      <p>Chargeable income is salary less the $1,000 earned income relief and your CPF contributions, which are tax-deductible.</p>
      <h3>Worked example</h3>
      <p>On $72,000 ($6,000 a month), CPF is $${sg.social}, chargeable income is $${(72000 - 1000 - 14400).toLocaleString('en-US')} and income tax $${sg.tax}. That leaves $${sg.year} a year, or $${sg.month} a month after setting the tax aside.</p>`,
    leavesOut: [
      'Bonuses and other additional wages, which have their own CPF ceiling.',
      'Lower CPF rates for wages of $750 a month or less, and the rates from age 55.',
      'Reliefs such as parent, course fees or SRS, and any tax rebate announced in Budget 2027.',
      'Non-resident rates for foreigners in Singapore under 183 days.',
    ],
    sources: [
      ['IRAS: Individual income tax rates', 'https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-residency-and-tax-rates/individual-income-tax-rates'],
      ['IRAS: Earned income relief', 'https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-reliefs-rebates-and-deductions/tax-reliefs/earned-income-relief'],
      ['IRAS: CPF relief for employees', 'https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-reliefs-rebates-and-deductions/tax-reliefs/central-provident-fund(cpf)-relief-for-employees'],
      ['CPF Board: CPF changes in 2026', 'https://www.cpf.gov.sg/member/infohub/news/news-releases/cpf-related-changes-taking-place-in-2026-what-you-need-to-know'],
    ],
  },
  {
    slug: 'south-africa-take-home-pay-calculator',
    name: 'South Africa',
    short: 'South Africa',
    regime: null,
    jsCountry: 'ZA',
    optionDefaults: {},
    options: '',
    currency: { code: 'ZAR', symbol: 'R', precision: 2 },
    taxYear: '2026/27',
    title: 'South Africa Salary & PAYE Calculator 2026/27',
    h1: 'South Africa take-home pay calculator.',
    description: 'Work out your South African take-home pay for the 2027 tax year: PAYE income tax after the primary rebate and UIF on any salary, monthly and yearly.',
    intro: 'Enter your salary to see PAYE income tax and UIF for the tax year from 1 March 2026 to 28 February 2027, and your net pay each month.',
    taxLabel: 'Income tax (PAYE)',
    socialLabel: 'UIF',
    hours: '45',
    defaultAmount: '420000',
    biweeklyLabel: null,
    extra: null,
    examples: ['120000', '180000', '240000', '300000', '360000', '420000', '600000', '800000', '1000000', '1500000'],
    examplesNote: 'For an employee under 65 with no retirement fund or medical scheme.',
    guide: `
      <h2>How South African take-home pay is worked out</h2>
      <p>Employers deduct PAYE income tax and UIF from each salary. The tax year runs from 1 March to the end of February.</p>
      <h3>Income tax, 2027 tax year</h3>
      <table class="band-table">
        <thead><tr><th scope="col">Taxable income</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          <tr><td>Up to R245,100</td><td>18%</td></tr>
          <tr><td>R245,101 to R383,100</td><td>26%</td></tr>
          <tr><td>R383,101 to R530,200</td><td>31%</td></tr>
          <tr><td>R530,201 to R695,800</td><td>36%</td></tr>
          <tr><td>R695,801 to R887,000</td><td>39%</td></tr>
          <tr><td>R887,001 to R1,878,600</td><td>41%</td></tr>
          <tr><td>Over R1,878,600</td><td>45%</td></tr>
        </tbody>
      </table>
      <p>The primary rebate of R17,820 then comes off the tax, so anyone under 65 earning R99,000 or less pays none.</p>
      <h3>UIF</h3>
      <p>Employees pay 1% of pay to the Unemployment Insurance Fund, on pay up to R17,712 a month, so at most R177.12 a month. The employer pays the same again.</p>
      <h3>Worked example</h3>
      <p>On R420,000 (R35,000 a month), income tax is R${za.tax} after the rebate and UIF R${za.social}, leaving R${za.year} a year, or R${za.month} a month.</p>`,
    leavesOut: [
      'Retirement fund contributions and medical scheme fees credits, which reduce tax.',
      'The secondary and tertiary rebates for people aged 65 and 75 and over.',
      'Bonuses and travel allowances.',
    ],
    sources: [
      ['SARS: Rates of tax for individuals', 'https://www.sars.gov.za/tax-rates/income-tax/rates-of-tax-for-individuals/'],
      ['SARS: Guide for employers in respect of employees’ tax (2027)', 'https://www.sars.gov.za/wp-content/uploads/Ops/Guides/PAYE-GEN-01-G21-Guide-for-Employers-iro-Employees-Tax-for-2027-External-Guide.pdf'],
      ['SARS: Unemployment Insurance Fund', 'https://www.sars.gov.za/types-of-tax/unemployment-insurance-fund/'],
    ],
  },
];

export const countries = [...baseCountries, ...moreCountries];
