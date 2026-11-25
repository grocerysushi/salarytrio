// Tax year 2027 updates for the original 24 state pages, merged into src/us-states.mjs.
// Researched 2026-11-24 from official sources only. Each rule2027 starts from the 2026 rule
// and applies only the 2027 changes that are officially published or fixed by statute.
// Anything carried over from 2026 because the 2027 figure is not out yet is listed in
// `unchangedParts`. rule2027 is null when no 2027 figure is officially known.

const SS_WAGE_BASE_2027 = 192300; // 2027 Social Security wage base (OASDI maximum taxable earnings)

export const STATES_2027_CHECKED = '2026-11-24';

export const updates = [
  {
    abbr: 'CA',
    rule2027: {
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
      payroll: [{ label: 'CA State Disability Insurance (SDI)', pct: '1.4', cap: null }],
    },
    unchangedParts: 'The standard deduction ($5,900), the personal exemption credit ($158) and all bracket thresholds are the 2026 figures. California indexes them every year and the Franchise Tax Board publishes the new amounts during the tax year (the 2026 figures came out in October 2026), so 2027 amounts are not out yet. Rates and the 1% Mental Health Services Tax over $1 million are fixed by statute and do not change.',
    notes2027: 'EDD has set the 2027 SDI withholding rate at 1.4%, up from 1.3%, still with no wage cap. California’s brackets, standard deduction and exemption credit are indexed; the 2027 amounts are usually published in the autumn of 2027.',
    sources2027: [
      ['EDD: Payroll tax rates and withholding (2027 SDI rate 1.4%)', 'https://edd.ca.gov/en/payroll_taxes/rates_and_withholding/'],
    ],
  },
  {
    abbr: 'NY',
    rule2027: {
      incomeLabel: 'New York State income tax',
      deduction: 8000,
      // Tax Law § 601(c)(1)(viii): taxable years beginning after 2026 and before 2033, single.
      brackets: [
        { upTo: 8500, pct: '3.8', base: 0 },
        { upTo: 11700, pct: '4.3', base: 323 },
        { upTo: 13900, pct: '5.05', base: 461 },
        { upTo: 80650, pct: '5.3', base: 572 },
        { upTo: 215400, pct: '5.8', base: 4110 },
        { upTo: 1077550, pct: '6.85', base: 11926 },
        { upTo: 5000000, pct: '9.65', base: 70983 },
        { upTo: 25000000, pct: '10.3', base: 449499 },
        { upTo: null, pct: '10.9', base: 2509499 },
      ],
      // Tax Law § 601(d-6)(3): supplemental tax for taxable years 2027 to 2032, unmarried individuals.
      // For taxable income $80,650–$215,400 the statute sets recapture base $0 and incremental
      // benefit $568 (5.8% x 80,650 - 4,110 = 567.70, rounded); below $80,650 it uses 5.80%.
      recapture: {
        start: 107650,
        full: 157650,
        flatPct: '5.8',
        phase: 50000,
        topAgi: 25000000,
        topPct: '10.9',
        tiers: [
          { over: 215400, upTo: 1077550, base: 568, incremental: 2261 },
          { over: 1077550, upTo: 5000000, base: 2829, incremental: 30172 },
          { over: 5000000, upTo: null, base: 33001, incremental: 32500 },
        ],
      },
      payroll: [
        { label: 'NY disability benefits (DBL)', pct: '0.5', cap: null, max: '31.20' },
        { label: 'NY Paid Family Leave (PFL)', pct: '0.452', cap: null, max: '451.81' },
      ],
    },
    unchangedParts: 'Nothing is carried over for lack of a 2027 figure. The $8,000 standard deduction and the DBL employee maximum of $0.60 a week ($31.20 a year) are fixed by statute and not indexed. New York’s brackets are not indexed either.',
    notes2027: 'The 2025 budget law cut the five lowest rates by a further 0.1 point for 2027 to 2032 (3.8%, 4.3%, 5.05%, 5.3% and 5.8%), with new recapture amounts in Tax Law § 601(d-6); the top rates of 9.65%, 10.3% and 10.9% stay through 2032. Paid Family Leave rises to 0.452% of pay, at most $451.81 a year.',
    sources2027: [
      ['NY Tax Law § 601 (rate schedule (c)(1)(viii) and recapture (d-6), 2027 to 2032)', 'https://legislation.nysenate.gov/pdf/laws/TAX601/'],
      ['NYS Department of Financial Services: 2027 Paid Family Leave rate decision', 'https://www.dfs.ny.gov/apps-and-licensing/health-insurers/pfl-rate-decision-2027-page'],
    ],
  },
  {
    abbr: 'TX',
    rule2027: { incomeLabel: 'Texas income tax', brackets: [], payroll: [] },
    unchangedParts: 'Nothing; Texas has no wage tax and no employee payroll deduction to update.',
    notes2027: 'No change for 2027. Texas has no personal income tax, and its constitution requires a statewide vote before one could be adopted.',
    sources2027: [
      ['Texas Comptroller: Taxes', 'https://comptroller.texas.gov/taxes/'],
    ],
  },
  {
    abbr: 'FL',
    rule2027: { incomeLabel: 'Florida income tax', brackets: [], payroll: [] },
    unchangedParts: 'Nothing; Florida has no wage tax and no employee payroll deduction to update.',
    notes2027: 'No change for 2027. Florida’s constitution bars a personal income tax.',
    sources2027: [
      ['Florida Department of Revenue: Taxes', 'https://floridarevenue.com/taxes/taxesfees/Pages/default.aspx'],
    ],
  },
  {
    abbr: 'PA',
    rule2027: {
      incomeLabel: 'Pennsylvania income tax',
      brackets: [{ upTo: null, pct: '3.07' }],
      payroll: [{ label: 'PA unemployment compensation (UC)', pct: '0.07', cap: null }],
    },
    unchangedParts: 'Nothing is carried over for lack of a 2027 figure. The 3.07% rate is fixed by statute; the employee UC rate for 2027 is published. Local earned income tax rates are entered by the user and are not part of the rule.',
    notes2027: 'No change for 2027. The state rate stays 3.07%, and the Department of Labor & Industry has set the employee unemployment compensation rate at 0.07% for calendar year 2027, on all wages.',
    sources2027: [
      ['PA Department of Labor & Industry: Calculating contributions (2027 employee rate 0.07%)', 'https://www.pa.gov/agencies/dli/resources/for-employers-and-educators/how-to-file/uc-tax/calculating-contributions--penalties-and-interest'],
      ['PA Department of Labor & Industry: Employee withholding', 'https://www.pa.gov/agencies/dli/resources/for-employers-and-educators/how-to-file/uc-tax/employee-withholding'],
    ],
  },
  {
    abbr: 'IL',
    rule2027: null,
    unchangedParts: '',
    notes2027: 'The 4.95% rate is fixed by statute, but the exemption allowance is indexed each year and the Department of Revenue has not yet published the 2027 amount (2026: $2,925). It is usually announced near the start of the year.',
    sources2027: [],
  },
  {
    abbr: 'OH',
    rule2027: null,
    unchangedParts: '',
    notes2027: 'The flat 2.75% rate above the zero bracket continues in 2027 under HB 96 (R.C. 5747.02), but HB 96 suspended inflation indexing only for 2025 and 2026, so the $26,050 threshold, the $332 base amount and the personal exemptions are due to be indexed for 2027. The Tax Commissioner has not published the 2027 amounts yet.',
    sources2027: [
      ['Ohio LSC: HB 96 final tax analysis (indexing suspended for 2025 and 2026 only)', 'https://www.lsc.ohio.gov/assets/legislation/136/hb96/en0/files/hb96-tax-bill-analysis-as-enacted-136th-general-assembly.pdf'],
    ],
  },
  {
    abbr: 'GA',
    rule2027: null,
    unchangedParts: '',
    notes2027: 'HB 463 (2026) set 4.99% for 2026 and provides further cuts of 0.125 point a year from 2027 until the rate reaches 3.99%, but each cut depends on revenue and reserve conditions. No official source yet confirms that a 2027 cut (to 4.865%) will take effect, so the 2027 rate is not known.',
    sources2027: [
      ['Georgia DOR: Important tax updates', 'https://dor.georgia.gov/taxes/important-tax-updates'],
    ],
  },
  {
    abbr: 'NC',
    rule2027: {
      incomeLabel: 'North Carolina income tax',
      deduction: 12750,
      brackets: [{ upTo: null, pct: '3.49' }],
      payroll: [],
    },
    unchangedParts: 'Nothing is carried over for lack of a 2027 figure. The $12,750 standard deduction is a fixed statutory amount (G.S. 105-153.5), not indexed.',
    notes2027: 'Session Law 2026-41 (the 2026 budget, approved 7 July 2026) replaced the revenue triggers with a fixed schedule: 3.49% for 2027 to 2029, 3.24% for 2030 to 2032 and 2.99% after that. The standard deduction stays $12,750.',
    sources2027: [
      ['NC General Assembly: Session Law 2026-41, section 44.1 (G.S. 105-153.7 rate schedule)', 'https://www.ncleg.gov/EnactedLegislation/SessionLaws/HTML/2025-2026/SL2026-41.html'],
    ],
  },
  {
    abbr: 'MI',
    rule2027: null,
    unchangedParts: '',
    notes2027: 'The 2027 personal exemption (2026: $5,900) is indexed and not yet published; Treasury issues it in the 2027 withholding guide (Form 446). The 4.25% rate can be cut temporarily by the statutory revenue trigger, which Treasury determines during the tax year, so the 2027 rate is not confirmed either.',
    sources2027: [],
  },
  {
    abbr: 'NJ',
    rule2027: {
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
        { label: 'NJ unemployment and workforce (UI/WF)', pct: '0.425', cap: 46400 },
        { label: 'NJ temporary disability (TDI)', pct: '0.24', cap: 177100 },
        { label: 'NJ family leave insurance (FLI)', pct: '0.24', cap: 177100 },
      ],
    },
    unchangedParts: 'Nothing is carried over for lack of a 2027 figure. New Jersey’s brackets and the $1,000 exemption are fixed by statute and not indexed.',
    notes2027: 'For 2027 the worker TDI rate rises to 0.24% (from 0.19%) and FLI to 0.24% (from 0.23%), both on the first $177,100. UI and workforce stay 0.425% combined (0.3825% + 0.0425%) on the first $46,400. Income tax rates are unchanged.',
    sources2027: [
      ['NJ Department of Labor: Rate information, contributions and due dates (2027 worker rates and wage bases)', 'https://www.nj.gov/labor/ea/employer-services/rate-info/'],
    ],
  },
  {
    abbr: 'VA',
    rule2027: {
      incomeLabel: 'Virginia income tax',
      deduction: 10130,
      brackets: [
        { upTo: 3000, pct: '2' },
        { upTo: 5000, pct: '3' },
        { upTo: 17000, pct: '5' },
        { upTo: null, pct: '5.75' },
      ],
      payroll: [],
    },
    unchangedParts: 'Nothing is carried over for lack of a 2027 figure. The brackets and the $930 personal exemption are fixed by statute and not indexed.',
    notes2027: 'The 2026 Appropriation Act (HB 30, Special Session I, Chapter 1) raises the single standard deduction to $9,200 for 2027 (from $8,750) and to $9,300 for 2028 and 2029; with the $930 exemption the 2027 deduction is $10,130. The higher amounts are due to lapse after 2029.',
    sources2027: [
      ['Virginia Tax: Legislative summary 26-82 (standard deduction, Code § 58.1-322.03)', 'https://www.tax.virginia.gov/laws-rules-decisions/legislative-summaries/26-82'],
    ],
  },
  {
    abbr: 'MA',
    rule2027: {
      incomeLabel: 'Massachusetts income tax',
      deduction: 4400,
      ficaDeduction: 2000,
      brackets: [
        { upTo: 1107750, pct: '5' },
        { upTo: null, pct: '9' },
      ],
      payroll: [{ label: 'MA Paid Family and Medical Leave (PFML)', pct: '0.46', cap: SS_WAGE_BASE_2027 }],
    },
    unchangedParts: 'The surtax threshold ($1,107,750) is the 2026 figure; it is indexed and the Department of Revenue had not certified the 2027 threshold as of 24 November 2026 (it certified 2026 on 20 November 2025). The 5% rate, $4,400 exemption and $2,000 FICA deduction cap are statutory and unchanged.',
    notes2027: 'The total PFML contribution stays 0.88% for 2027, but Chapter 101 of the Acts of 2026 swaps the family and medical shares (family 0.70%, up to 40% from employees; medical 0.18%, up to 100% from employees). The most an employer can take from pay is still 0.46%, on wages up to the Social Security wage base ($192,300 in 2027).',
    sources2027: [
      ['Mass.gov: PFML employer contribution rates and calculator (2027 rates)', 'https://www.mass.gov/info-details/paid-family-and-medical-leave-employer-contribution-rates-and-calculator'],
      ['Mass.gov: Department of Family and Medical Leave', 'https://www.mass.gov/orgs/department-of-family-and-medical-leave'],
      ['Social Security Administration: Contribution and benefit base', 'https://www.ssa.gov/oact/cola/cbb.html'],
    ],
  },
  {
    abbr: 'AZ',
    rule2027: null,
    unchangedParts: '',
    notes2027: 'The flat 2.5% rate is fixed by statute. A.R.S. 43-1041 (as amended by HB 4168 in 2026) sets a $15,750 single standard deduction adjusted each year by the federal inflation method, but the Department of Revenue has not published the 2027 Arizona amount.',
    sources2027: [
      ['Arizona Revised Statutes 43-1041 (standard deduction and inflation adjustment)', 'https://www.azleg.gov/ars/43/01041.htm'],
    ],
  },
  {
    abbr: 'CO',
    rule2027: {
      incomeLabel: 'Colorado income tax',
      deduction: 16600,
      brackets: [{ upTo: null, pct: '4.4' }],
      payroll: [{ label: 'CO FAMLI paid leave premium', pct: '0.43', cap: SS_WAGE_BASE_2027 }],
    },
    unchangedParts: 'The 4.4% rate is the statutory rate. A temporary TABOR rate cut for 2027 (as low as 4.25% under SB 24-228) depends on the size of the fiscal year 2026-27 surplus, which will not be known until 2027.',
    notes2027: 'Colorado starts from federal taxable income, so the 2027 deduction follows the federal single standard deduction of $16,600 (Rev. Proc. 2026-35). The FAMLI premium falls to 0.86% for 2027; employers can take up to half (0.43%) from pay, on wages up to the Social Security wage base ($192,300).',
    sources2027: [
      ['IRS: IR-2026-133, tax year 2027 inflation adjustments (Rev. Proc. 2026-35)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
      ['Colorado FAMLI business brief: 2027 premium rate 0.86%', 'https://content.govdelivery.com/accounts/CODLE/bulletins/42d3518'],
      ['Colorado Governor’s Office: FAMLI announces lower premium rate starting in 2027', 'https://governorsoffice.colorado.gov/governor/news/colorados-family-and-medical-leave-insurance-famli-announces-lower-premium-rate-starting-2027'],
    ],
  },
  {
    abbr: 'WA',
    rule2027: {
      incomeLabel: 'Washington income tax',
      brackets: [],
      payroll: [
        { label: 'WA Cares long-term care (0.58%)', pct: '0.58', cap: null },
        { label: 'WA Paid Family and Medical Leave', pct: '0.8484', cap: SS_WAGE_BASE_2027 },
      ],
    },
    unchangedParts: 'Nothing is carried over for lack of a 2027 figure. The WA Cares 0.58% premium is fixed by statute (RCW 50B.04.080).',
    notes2027: 'The paid family and medical leave premium rises to 1.2% of wages in 2027, and employees pay 70.7% of it (0.8484% of pay), on wages up to the Social Security wage base ($192,300). WA Cares stays 0.58% of all wages.',
    sources2027: [
      ['Employment Security Department: PFML premium rate increases to 1.2% in 2027', 'https://esd.wa.gov/about-us/news-release/2026/paid-family-medical-leave-premium-rate-increases-12-2027'],
      ['WA Cares Fund: Employers', 'https://wacaresfund.wa.gov/employers/'],
    ],
  },
  {
    abbr: 'WI',
    rule2027: null,
    unchangedParts: '',
    notes2027: 'Wisconsin indexes its brackets and sliding standard deduction each year; the Department of Revenue has not yet published the 2027 amounts. No rate change for 2027 has been enacted.',
    sources2027: [],
  },
  {
    abbr: 'MO',
    rule2027: {
      incomeLabel: 'Missouri income tax',
      deduction: 16600,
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
    unchangedParts: 'The bracket thresholds and the 4.7% top rate are the 2026 figures. The thresholds are indexed and the top rate can fall 0.1 point under the SB 3 (2022) revenue trigger; the Department of Revenue has not published its 2027 withholding formula, which normally confirms both. The federal tax deduction percentages and $5,000 cap are statutory.',
    notes2027: 'Missouri’s standard deduction equals the federal one (RSMo 143.131), so it rises to $16,600 for 2027 (Rev. Proc. 2026-35). The 2027 brackets and whether the top rate drops to 4.6% are not published yet; the 2027 withholding formula usually comes out in late November or December.',
    sources2027: [
      ['Missouri Revised Statutes 143.131 (standard deduction equals the federal amount)', 'https://revisor.mo.gov/main/OneSection.aspx?section=143.131'],
      ['IRS: IR-2026-133, tax year 2027 inflation adjustments (Rev. Proc. 2026-35)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
    ],
  },
  {
    abbr: 'OR',
    rule2027: {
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
        { label: 'Paid Leave Oregon', pct: '0.6', cap: SS_WAGE_BASE_2027 },
        { label: 'Oregon statewide transit tax', pct: '0.1', cap: null },
      ],
    },
    unchangedParts: 'The standard deduction ($2,910), the federal tax subtraction cap ($8,750) and its phase-out tiers, the personal credit ($263) and the lower bracket thresholds are the 2026 figures. Oregon indexes them; the Department of Revenue has not yet issued its 2027 withholding formulas. Rates and the $125,000 top-bracket threshold are statutory. The 0.1% transit tax is statutory.',
    notes2027: 'Paid Leave Oregon stays at 1% of wages in 2027, 60% paid by employees (0.6%), on wages up to $192,300. The indexed income tax amounts for 2027 are not out yet.',
    sources2027: [
      ['Oregon Employment Department: Current tax rate (2027 Paid Leave rate and wage maximum)', 'https://www.oregon.gov/employ/Businesses/Tax/Pages/Current-Tax-Rate.aspx'],
    ],
  },
  {
    abbr: 'IN',
    rule2027: {
      incomeLabel: 'Indiana income tax',
      localLabel: 'County income tax',
      localOnTaxable: true,
      deduction: 1000,
      brackets: [{ upTo: null, pct: '2.9' }],
      payroll: [],
    },
    unchangedParts: 'Nothing in the state rule is carried over; the $1,000 exemption is statutory. County rates for 2027 (the local input default of 2.02% for Marion County) will be confirmed in Departmental Notice #1 dated 1 January 2027.',
    notes2027: 'The state rate falls to 2.9% for 2027, from 2.95%. Further cuts after 2027 depend on revenue triggers.',
    sources2027: [
      ['Indiana DOR: Income tax rates (2026 rate 2.95%, 2.90% in 2027)', 'https://www.in.gov/dor/resources/tax-rates-and-reports/rates-fees-and-penalties/'],
    ],
  },
  {
    abbr: 'MD',
    rule2027: {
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
      payroll: [{ label: 'MD FAMLI paid leave', pct: '0.45', cap: SS_WAGE_BASE_2027 }],
    },
    unchangedParts: 'The standard deduction inside the deduction tiers ($3,400) is the 2026 figure; the Comptroller has not published 2027 withholding facts or forms. The brackets and the $3,200/$1,600/$800 personal exemption tiers are statutory. County rates for 2027 are not yet published.',
    notes2027: 'FAMLI contributions start on 1 January 2027: 0.9% of wages up to the Social Security wage base ($192,300), split equally, so employees pay up to 0.45%. Maryland Labor will announce the 2028 rate in November 2027.',
    sources2027: [
      ['Maryland Department of Labor: FAMLI, make contributions (2027 rate 0.9%, 0.45% each)', 'https://paidleave.maryland.gov/employers/make-contributions/'],
    ],
  },
  {
    abbr: 'SC',
    rule2027: null,
    unchangedParts: '',
    notes2027: 'Under Act 110 of 2026 the 5.21% top rate falls from 2027 only if the Board of Economic Advisors projects income tax revenue growth of at least 5%; the forecast in effect on 15 February 2027 fixes the cut. The $30,000 bracket is indexed by chained CPI and the 2027 figure is not published yet.',
    sources2027: [
      ['SC Department of Revenue: Information Letter #26-20 (Act 110 of 2026)', 'https://dor.sc.gov/sites/dor/files/policies/IL26-20.pdf'],
    ],
  },
  {
    abbr: 'TN',
    rule2027: { incomeLabel: 'Tennessee income tax', brackets: [], payroll: [] },
    unchangedParts: 'Nothing; Tennessee has no wage tax and no employee payroll deduction to update.',
    notes2027: 'No change for 2027. Tennessee has no tax on wages, and its constitution bars a tax on payroll or earned income.',
    sources2027: [
      ['Tennessee Department of Revenue: Hall income tax repeal', 'https://www.tn.gov/revenue/taxes/hall-income-tax.html'],
    ],
  },
  {
    abbr: 'MN',
    rule2027: {
      incomeLabel: 'Minnesota income tax',
      slidingDeduction: { max: 15300, tiers: [{ over: 244400, pct: '3' }, { over: 337800, pct: '10' }], maxCutPct: '80' },
      brackets: [
        { upTo: 33310, pct: '5.35' },
        { upTo: 109430, pct: '6.8' },
        { upTo: 203150, pct: '7.85' },
        { upTo: null, pct: '9.85' },
      ],
      payroll: [{ label: 'MN Paid Leave', pct: '0.44', cap: SS_WAGE_BASE_2027 }],
    },
    unchangedParts: 'The standard deduction ($15,300), its reduction thresholds ($244,400 and $337,800) and the bracket thresholds are the 2026 figures. Minnesota indexes them; the Department of Revenue usually publishes the next year’s amounts in December. Rates are statutory.',
    notes2027: 'DEED kept the Paid Leave premium at 0.88% for 2027; employers can take up to 0.44% from pay. Minnesota Statutes 268B.14 subd. 4 caps premium wages at the Social Security maximum, $192,300 for 2027.',
    sources2027: [
      ['Minnesota DEED: Paid Leave premium rate unchanged for 2027', 'https://content.govdelivery.com/accounts/MNDEED/bulletins/422fdf7'],
      ['Minnesota Statutes 268B.14 (premiums, wage limit)', 'https://www.revisor.mn.gov/statutes/cite/268B.14'],
    ],
  },
];

// What a page says while part of its 2027 rule is still the 2026 figure (shown under the
// calculator on the 2027 tax year), and deduction wording that changes with the 2027 rule.
export const pending2027 = {
  CA: 'California has not published its 2027 brackets, standard deduction or exemption credit yet, so those are the 2026 amounts. The 1.4% SDI rate is the 2027 one.',
  MA: 'Massachusetts has not certified the 2027 surtax threshold yet, so it is the 2026 amount.',
  CO: 'Colorado’s 2027 rate depends on the state’s surplus and is not set yet, so this uses the 4.4% statutory rate.',
  MO: 'Missouri has not published its 2027 brackets yet, so they are the 2026 ones. The deduction is the 2027 federal amount.',
  OR: 'Oregon has not published its 2027 indexed amounts yet, so the brackets, standard deduction and credit are 2026 figures. Paid Leave is the 2027 rate.',
  MD: 'Maryland has not published its 2027 standard deduction yet, so it is the 2026 amount. FAMLI contributions start in 2027.',
  MN: 'Minnesota has not published its 2027 brackets and standard deduction yet, so they are the 2026 amounts. Paid Leave is the 2027 rate.',
};
export const deductionText2027 = {
  VA: 'the $9,200 standard deduction and the $930 personal exemption',
  CO: 'the $16,600 federal standard deduction (Colorado starts from federal taxable income)',
  MO: 'the $16,600 standard deduction and part of your federal income tax (35% of it at low incomes, falling to none above $125,000, at most $5,000)',
};
