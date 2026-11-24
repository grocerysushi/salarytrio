// One take-home pay page per country, rendered by build.mjs from src/take-home.html.
// The calculator, default result and example table are computed by the Wasm engine
// (calc_tax in converter.rs); everything written here is that country's own guide.
// Figures quoted in prose must match the constants in converter.rs (test.mjs checks).

export const TAX_CHECKED = '2026-11-23';

export const countries = [
  {
    slug: 'us-take-home-pay-calculator',
    name: 'United States',
    short: 'US',
    regime: 8,
    // The page opens on 2027; the tax year box switches the engine to 2026 (regime 1).
    years: [{ year: '2027', regime: 8 }, { year: '2026', regime: 1 }],
    currency: { code: 'USD', symbol: '$', precision: 2 },
    taxYear: '2027',
    title: 'US Paycheck Calculator 2027: Take-Home Pay After Tax',
    h1: 'US take-home pay calculator.',
    description: 'Work out your US take-home pay for 2027 or 2026: federal income tax, Social Security and Medicare on any salary, with an optional state tax rate.',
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
      <p>On $75,000, taxable income is $58,400 after the standard deduction. Federal tax is $1,280 + $4,707 + $1,402.50 = $7,389.50. Social Security is $4,650 and Medicare $1,087.50. That leaves $61,873 a year before state tax, or $2,379.73 every two weeks: $280.50 more than in 2026, when the same salary kept $61,592.50.</p>`,
    leavesOut: [
      'Filing statuses other than single, such as married filing jointly or head of household.',
      'Real state and city brackets. The rate you enter is applied to all gross pay.',
      '401(k), HSA and health insurance deductions taken before tax, and credits such as the child tax credit.',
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
