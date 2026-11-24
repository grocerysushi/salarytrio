// State pages added in November 2026, in the same shape as src/us-states.mjs, which
// merges them in. Researched 2026-11-24 against the official sources listed in each entry.
// `check` holds hand-worked state tax figures on $40,000, $75,000 and $150,000 (single,
// 2026) that test.mjs compares with src/state-tax.mjs.

// Batch B
const batch_b = [
  {
    slug: 'hawaii-paycheck-calculator',
    name: 'Hawaii',
    abbr: 'HI',
    rule: {
      incomeLabel: 'Hawaii income tax',
      // $8,000 standard deduction (Act 46, 2024, for 2026) + $1,144 personal exemption.
      deduction: 9144,
      // Single schedule for tax years 2025 and 2026 (Act 46; HRS 235-51(c) "taxable year
      // beginning after December 31, 2024"), printed with whole-dollar bases.
      brackets: [
        { upTo: 9600, pct: '1.4', base: 0 },
        { upTo: 14400, pct: '3.2', base: 134 },
        { upTo: 19200, pct: '5.5', base: 288 },
        { upTo: 24000, pct: '6.4', base: 552 },
        { upTo: 36000, pct: '6.8', base: 859 },
        { upTo: 48000, pct: '7.2', base: 1675 },
        { upTo: 125000, pct: '7.6', base: 2539 },
        { upTo: 175000, pct: '7.9', base: 8391 },
        { upTo: 225000, pct: '8.25', base: 12341 },
        { upTo: 275000, pct: '9', base: 16466 },
        { upTo: 325000, pct: '10', base: 20966 },
        { upTo: null, pct: '11', base: 25966 },
      ],
      // TDI: 0.5% of weekly wages, at most $7.50 a week in 2026 (0.5% of the $1,500.21
      // weekly wage base). Expressed as a yearly maximum of 52 x $7.50 = $390.00.
      payroll: [{ label: 'HI Temporary Disability Insurance (TDI)', pct: '0.5', cap: null, max: '390.00' }],
    },
    deductionText: 'the $8,000 standard deduction and the $1,144 personal exemption',
    notes: 'Hawaii has twelve brackets for single filers, from 1.4% to 11%. Act 46 of 2024 doubled the standard deduction to $8,000 for 2026, and every filer also deducts a $1,144 personal exemption. Employers can take up to 0.5% of weekly pay for Temporary Disability Insurance, at most $7.50 a week ($390 a year) in 2026. Hawaii has no local income taxes.',
    leavesOut: [
      'The state tax table, which Hawaii requires for taxable income under $100,000; it can differ from the rate schedule by a few dollars.',
      'TDI is capped per week ($7.50); the calculator applies the cap as a yearly $390, which matches only if pay is spread evenly. Employers can also choose to pay all of it.',
      'The employee share of Prepaid Health Care premiums (up to 1.5% of pay), which depends on your employer’s health plan.',
      'Refundable credits for lower incomes, such as the food/excise tax credit.',
    ],
    sources: [
      ['Hawaii Department of Taxation: Announcement 2024-03 (Act 46 standard deduction and brackets)', 'https://files.hawaii.gov/tax/news/announce/ann24-03.pdf'],
      ['Hawaii Department of Taxation: 2025 Form N-11 instructions ($1,144 personal exemption)', 'https://files.hawaii.gov/tax/forms/2025/n11ins.pdf'],
      ['Hawaii DLIR Disability Compensation Division: 2026 maximum weekly wage base and TDI deduction', 'https://labor.hawaii.gov/dcd/files/2025/12/2026-Maximum-Weekly-Wage-Base.pdf'],
    ],
    rule2027: {
      incomeLabel: 'Hawaii income tax',
      deduction: 9144,
      // Act 24 (SB 3125 CD2, 2026), HRS 235-51(c) "taxable year beginning after December 31, 2026".
      brackets: [
        { upTo: 14400, pct: '1.4', base: 0 },
        { upTo: 19200, pct: '2.5', base: 202 },
        { upTo: 24000, pct: '5', base: 322 },
        { upTo: 36000, pct: '6.4', base: 562 },
        { upTo: 48000, pct: '6.8', base: 1330 },
        { upTo: 125000, pct: '7.2', base: 2146 },
        { upTo: 175000, pct: '7.6', base: 7690 },
        { upTo: 225000, pct: '8.25', base: 11490 },
        { upTo: 275000, pct: '9', base: 15615 },
        { upTo: 325000, pct: '10', base: 20115 },
        { upTo: 500000, pct: '11', base: 25115 },
        { upTo: null, pct: '13', base: 44365 },
      ],
      // 2027 TDI weekly maximum is not published yet (DLIR usually publishes in December);
      // the 2026 maximum is carried forward here.
      payroll: [{ label: 'HI Temporary Disability Insurance (TDI)', pct: '0.5', cap: null, max: '390.00' }],
    },
    pending2027: 'Hawaii has not published the 2027 TDI weekly maximum yet, so it is the 2026 amount ($7.50 a week).',
    notes2027: 'For 2027 Act 24 of 2026 widens the lower brackets on Act 46’s schedule, cuts the second and third rates to 2.5% and 5%, drops the 7.9% band, and adds a 13% rate on taxable income over $500,000; the standard deduction stays $8,000. The 2027 TDI weekly maximum is not published yet, so the 2026 maximum ($7.50 a week) is used until DLIR releases it, usually in December.',
    sources2027: [
      ['Hawaii Department of Taxation: Announcement 2026-06 (Act 24 brackets)', 'https://files.hawaii.gov/tax/news/announce/ann26-06.pdf'],
      ['Hawaii Legislature: SB 3125 SD1 HD1 CD2 (Act 24, 2026), single rate schedules', 'https://data.capitol.hawaii.gov/sessions/session2026/bills/SB3125_CD2_.PDF'],
      ['Hawaii Department of Taxation: Announcement 2024-03 (2027 standard deduction unchanged at $8,000)', 'https://files.hawaii.gov/tax/news/announce/ann24-03.pdf'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '1325.21', payroll: ['200.00'], how: 'Taxable 40,000 - 9,144 = 30,856 (24,000 to 36,000 band): 859 + 6.8% x 6,856 = 859 + 466.208 = 1,325.21. TDI 0.5% x 40,000 = 200.00 (under the $390 cap).' },
      { gross: 75000, stateIncomeTax: '3896.06', payroll: ['375.00'], how: 'Taxable 75,000 - 9,144 = 65,856 (48,000 to 125,000 band): 2,539 + 7.6% x 17,856 = 2,539 + 1,357.056 = 3,896.06. TDI 0.5% x 75,000 = 375.00 (weekly 1,442.31 is under the 1,500.21 base).' },
      { gross: 150000, stateIncomeTax: '9643.62', payroll: ['390.00'], how: 'Taxable 150,000 - 9,144 = 140,856 (125,000 to 175,000 band): 8,391 + 7.9% x 15,856 = 8,391 + 1,252.624 = 9,643.62. TDI 0.5% x 150,000 = 750.00, capped at 52 x 7.50 = 390.00.' },
    ],
  },
  {
    slug: 'idaho-paycheck-calculator',
    name: 'Idaho',
    abbr: 'ID',
    rule: {
      incomeLabel: 'Idaho income tax',
      // Idaho starts from federal AGI and allows the federal standard deduction (HB 559 of
      // 2026 conforms to the IRC as of 1 January 2026, including the $16,100 amount).
      deduction: 16100,
      // 0% on the first $4,811 of taxable income (2025 indexed amount; 2026 not published),
      // then 5.3%. The $10 Permanent Building Fund tax is due from everyone required to file
      // (gross income over the standard deduction), i.e. whenever taxable income > 0, so it
      // is added once in the first band.
      brackets: [
        { upTo: 4811, pct: '0', add: 10 },
        { upTo: null, pct: '5.3' },
      ],
      payroll: [],
    },
    deductionText: 'the $16,100 federal standard deduction (Idaho uses the federal amount)',
    notes: 'Idaho taxes income at a flat 5.3%, after House Bill 40 cut the rate from 5.695% in 2025, but the first $4,811 of taxable income is taxed at 0%. Idaho uses the federal standard deduction, $16,100 for 2026, and everyone who must file also pays a $10 Permanent Building Fund tax, included above. There are no state payroll deductions for employees and no local income taxes.',
    leavesOut: [
      'The 0% band is indexed for inflation and the 2026 amount is not published yet; this page uses the 2025 amount, $4,811.',
      'The grocery credit ($155 per person for 2025), which is refunded on the return.',
      'Withholding tables, which use $16,100 but ignore the 0% band, so paychecks take slightly more than the tax owed.',
    ],
    sources: [
      ['Idaho State Tax Commission: Individual income tax rate schedule', 'https://tax.idaho.gov/taxes/income-tax/individual-income/individual-income-tax-rate-schedule/'],
      ['Idaho State Tax Commission: 2025 Form 40 instructions (tax worksheet, Permanent Building Fund tax)', 'https://tax.idaho.gov/document-mngr/forms_EIN00046'],
      ['Idaho Code 63-3024 (rate and inflation indexing)', 'https://legislature.idaho.gov/statutesrules/idstat/title63/t63ch30/sect63-3024/'],
      ['Idaho Legislature: House Bill 559 (2026), conformity to the Internal Revenue Code', 'https://legislature.idaho.gov/sessioninfo/2026/legislation/H0559/'],
      ['Idaho State Tax Commission: 2026 percentage withholding tables (EPB00744)', 'https://tax.idaho.gov/document-mngr/pubs_EPB00744'],
      ['IRS: 2026 inflation adjustments ($16,100 standard deduction)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
    ],
    rule2027: null,
    notes2027: 'No rate change is enacted for 2027; the 5.3% rate stays (House Bill 589 of 2026, which would have raised it, was not passed). The 2027 0% band is indexed and not published, and Idaho must pass its annual conformity bill in 2027 before the federal $16,600 standard deduction applies.',
    sources2027: [],
    check: [
      { gross: 40000, stateIncomeTax: '1021.72', payroll: [], how: 'Taxable 40,000 - 16,100 = 23,900. 5.3% x (23,900 - 4,811) = 5.3% x 19,089 = 1,011.717 = 1,011.72, plus $10 Permanent Building Fund tax = 1,021.72.' },
      { gross: 75000, stateIncomeTax: '2876.72', payroll: [], how: 'Taxable 75,000 - 16,100 = 58,900. 5.3% x (58,900 - 4,811) = 5.3% x 54,089 = 2,866.717 = 2,866.72, plus $10 = 2,876.72.' },
      { gross: 150000, stateIncomeTax: '6851.72', payroll: [], how: 'Taxable 150,000 - 16,100 = 133,900. 5.3% x (133,900 - 4,811) = 5.3% x 129,089 = 6,841.717 = 6,841.72, plus $10 = 6,851.72.' },
    ],
  },
  {
    slug: 'iowa-paycheck-calculator',
    name: 'Iowa',
    abbr: 'IA',
    rule: {
      incomeLabel: 'Iowa income tax',
      // Iowa starts from federal taxable income (since 2023, rolling IRC conformity), so the
      // 2026 federal standard deduction applies.
      localLabel: 'School district surtax',
      localOnTax: true,
      deduction: 16100,
      credits: 40,
      brackets: [{ upTo: null, pct: '3.8' }],
      payroll: [],
    },
    deductionText: 'the $16,100 federal standard deduction (Iowa starts from federal taxable income), with a $40 personal exemption credit taken off the tax',
    deductionText2027: 'the $16,600 federal standard deduction (Iowa starts from federal taxable income), with a $40 personal exemption credit taken off the tax',
    notes: 'Iowa taxes all taxable income at a flat 3.8%, after Senate File 2442 of 2024 replaced its brackets. It starts from federal taxable income, so it uses the federal $16,100 standard deduction, and a $40 personal exemption credit comes off the tax. Most school districts add an income surtax, a percentage of your Iowa tax rather than of your pay; enter your district’s rate to include it. There are no state payroll deductions for employees.',
    local: {
      label: 'School district surtax (% of your Iowa tax)',
      default: '0',
      hint: 'Most Iowa school districts add a surtax of a few percent of your Iowa income tax, set by the district you live in on 31 December. The Department of Revenue lists every district’s rate.',
      before: 'before school surtax',
      error: 'Enter a surtax rate between 0% and 80%.',
    },
    leavesOut: [
      'Your school district’s surtax rate, which you enter, and the Appanoose County emergency medical services surtax.',
      'Withholding: the IA W-4 formula uses its own deduction, not the federal standard deduction, so paychecks can differ from the tax owed.',
      'Iowa credits other than the personal exemption credit.',
    ],
    sources: [
      ['Iowa Department of Revenue: 2026 individual income tax rate', 'https://revenue.iowa.gov/press-release/2025-10-21/idr-announces-2026-individual-income-tax-and-interest-rates'],
      ['Iowa Department of Revenue: IA 1040 instructions, conformity with the IRC (federal taxable income starting point)', 'https://revenue.iowa.gov/taxes/tax-guidance/individual-income-tax/1040-expanded-instructions/conformity-irc'],
      ['Iowa Department of Revenue: IA 1040 instructions, exemption credits ($40)', 'https://revenue.iowa.gov/taxes/tax-guidance/individual-income-tax/1040-expanded-instructions/exemption-credits'],
      ['Iowa Department of Revenue: 2026 withholding formula', 'https://revenue.iowa.gov/media/53/download?inline'],
      ['IRS: 2026 inflation adjustments ($16,100 standard deduction)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
      ['Iowa Department of Revenue: School district surtax instructions', 'https://revenue.iowa.gov/taxes/tax-guidance/individual-income-tax/1040-expanded-instructions/school-district-surtaxemergency'],
    ],
    rule2027: {
      incomeLabel: 'Iowa income tax',
      localLabel: 'School district surtax',
      localOnTax: true,
      deduction: 16600,
      credits: 40,
      brackets: [{ upTo: null, pct: '3.8' }],
      payroll: [],
    },
    notes2027: 'The rate stays 3.8% for 2027; the Department of Revenue’s 2027 withholding formula, released in November 2026, keeps it. Because Iowa follows federal taxable income, the deduction rises with the federal standard deduction to $16,600.',
    sources2027: [
      ['Iowa Department of Revenue: 2027 withholding formula (3.8%)', 'https://revenue.iowa.gov/media/61/download?inline'],
      ['IRS: 2027 inflation adjustments (Rev. Proc. 2026-35, $16,600 standard deduction)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '868.20', payroll: [], how: 'Taxable 40,000 - 16,100 = 23,900. 3.8% x 23,900 = 908.20, minus $40 credit = 868.20.' },
      { gross: 75000, stateIncomeTax: '2198.20', payroll: [], how: 'Taxable 75,000 - 16,100 = 58,900. 3.8% x 58,900 = 2,238.20, minus $40 = 2,198.20.' },
      { gross: 150000, stateIncomeTax: '5048.20', payroll: [], how: 'Taxable 150,000 - 16,100 = 133,900. 3.8% x 133,900 = 5,088.20, minus $40 = 5,048.20.' },
    ],
  },
  {
    slug: 'kentucky-paycheck-calculator',
    name: 'Kentucky',
    abbr: 'KY',
    rule: {
      incomeLabel: 'Kentucky income tax',
      deduction: 3360,
      brackets: [{ upTo: null, pct: '3.5' }],
      payroll: [],
    },
    deductionText: 'the $3,360 standard deduction',
    deductionText2027: 'the $3,470 standard deduction',
    notes: 'Kentucky charges a flat 3.5% for 2026, down from 4%, after a $3,360 standard deduction. Cities and counties add occupational license taxes on gross wages where you work: Louisville Metro charges 2.2% to Jefferson County residents and 1.45% to people who commute in, and Lexington-Fayette charges 2.25%. There are no state payroll deductions for employees.',
    local: {
      label: 'City or county occupational tax (% of gross pay)',
      default: '0',
      hint: 'Louisville Metro charges 2.2% if you live in Jefferson County and 1.45% if you only work there; Lexington-Fayette charges 2.25%. Many other cities and counties levy their own rate where you work.',
      before: 'before local tax',
      error: 'Enter a local rate between 0% and 80%.',
    },
    leavesOut: [
      'Your exact local occupational tax, which depends on where you work and can include both a city and a county rate.',
      'The family size tax credit for low incomes and other Kentucky credits.',
    ],
    sources: [
      ['Kentucky Revised Statutes 141.020 (rate)', 'https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=56339'],
      ['Kentucky Department of Revenue: 2026 standard deduction', 'https://revenue.ky.gov/News/Pages/Kentucky-DOR-Announces-2026-Standard-Deduction.aspx'],
      ['Kentucky Department of Revenue: 2026 withholding formula', 'https://revenue.ky.gov/Forms/2026%20Withholding%20Formula.pdf'],
      ['Louisville Metro Revenue Commission: Form OL-3 (2.2% resident, 1.45% non-resident)', 'https://louisvilleky.gov/revenue-commission/forms/form-ol-3-occupational-license-return'],
      ['Lexington-Fayette Urban County Government: Occupational license fee rates', 'https://www.lexingtonky.gov/working/business-licensing-taxes/occupational-license-fee-rates-current-forms'],
    ],
    rule2027: {
      incomeLabel: 'Kentucky income tax',
      deduction: 3470,
      brackets: [{ upTo: null, pct: '3.5' }],
      payroll: [],
    },
    notes2027: 'The rate stays 3.5% for 2027: the budget director reported in 2025 that revenue for fiscal 2024-2025 missed the trigger for a cut, and KRS 141.020 lets the rate fall only if the General Assembly acts, which it did not. The standard deduction rises to $3,470.',
    sources2027: [
      ['Kentucky Department of Revenue: 2027 standard deduction', 'https://revenue.ky.gov/News/Pages/Kentucky-DOR-Announces-2027-Standard-Deduction.aspx'],
      ['Kentucky Revised Statutes 141.020(2)(g) (rate maintained unless the General Assembly acts)', 'https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=56339'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '1282.40', payroll: [], how: 'Taxable 40,000 - 3,360 = 36,640. 3.5% x 36,640 = 1,282.40.' },
      { gross: 75000, stateIncomeTax: '2507.40', payroll: [], how: 'Taxable 75,000 - 3,360 = 71,640. 3.5% x 71,640 = 2,507.40.' },
      { gross: 150000, stateIncomeTax: '5132.40', payroll: [], how: 'Taxable 150,000 - 3,360 = 146,640. 3.5% x 146,640 = 5,132.40.' },
    ],
  },
  {
    slug: 'louisiana-paycheck-calculator',
    name: 'Louisiana',
    abbr: 'LA',
    rule: {
      incomeLabel: 'Louisiana income tax',
      deduction: 12838,
      brackets: [{ upTo: null, pct: '3' }],
      payroll: [],
    },
    deductionText: 'the $12,838 standard deduction',
    notes: 'Louisiana replaced its graduated brackets with a flat 3% rate in 2025 and raised its combined personal exemption and standard deduction to $12,500. The deduction is now indexed to inflation: $12,838 for single filers in 2026, up from $12,500. There are no state payroll deductions for employees and no local income taxes.',
    leavesOut: [
      'Withholding: 2026 tables use 3.09% and a $12,875 deduction, so paychecks take a little more than the tax owed.',
      'Louisiana credits and the retirement income exemption.',
    ],
    sources: [
      ['Louisiana Department of Revenue: Individual income tax rate (3%)', 'https://revenue.louisiana.gov/tax-education-and-faqs/faqs/income-tax-reform/what-are-the-individual-income-tax-rates-and-brackets/'],
      ['Louisiana Department of Revenue: Revenue Information Bulletin 26-019 (2026 standard deduction)', 'https://dam.ldr.la.gov/lawspolicies/RIB%2026-019.pdf'],
      ['Louisiana Department of Revenue: Revenue Information Bulletin 26-005 (2026 withholding tables)', 'https://dam.ldr.la.gov/lawspolicies/RIB%2026-005-Updated%20Withholding%20Tables.pdf'],
    ],
    rule2027: null,
    notes2027: 'The 3% rate continues in 2027; the old revenue triggers for rate cuts were repealed. The standard deduction is indexed each year to the prior year’s CPI-U, and the 2027 amount is usually announced the following autumn.',
    sources2027: [
      ['Louisiana Department of Revenue: Standard deduction indexing', 'https://revenue.louisiana.gov/tax-education-and-faqs/faqs/income-tax-reform/will-the-standard-deduction-change-each-year-or-stay-the-same/'],
      ['Louisiana Department of Revenue: Rate-reduction triggers repealed', 'https://revenue.louisiana.gov/tax-education-and-faqs/faqs/income-tax-reform/does-louisiana-still-have-individual-income-tax-triggers/'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '814.86', payroll: [], how: 'Taxable 40,000 - 12,838 = 27,162. 3% x 27,162 = 814.86.' },
      { gross: 75000, stateIncomeTax: '1864.86', payroll: [], how: 'Taxable 75,000 - 12,838 = 62,162. 3% x 62,162 = 1,864.86.' },
      { gross: 150000, stateIncomeTax: '4114.86', payroll: [], how: 'Taxable 150,000 - 12,838 = 137,162. 3% x 137,162 = 4,114.86.' },
    ],
  },
  {
    slug: 'mississippi-paycheck-calculator',
    name: 'Mississippi',
    abbr: 'MS',
    rule: {
      incomeLabel: 'Mississippi income tax',
      // $2,300 standard deduction + $6,000 personal exemption.
      deduction: 8300,
      brackets: [
        { upTo: 10000, pct: '0' },
        { upTo: null, pct: '4' },
      ],
      payroll: [],
    },
    deductionText: 'the $2,300 standard deduction and the $6,000 personal exemption',
    notes: 'Mississippi taxes nothing on the first $10,000 of taxable income and 4% on the rest in 2026, down from 4.4%. House Bill 1 of 2025 cuts the rate each year to 3% by 2030. Single filers deduct a $2,300 standard deduction and a $6,000 personal exemption. There are no state payroll deductions for employees and no local income taxes.',
    leavesOut: [
      'Itemized deductions and Mississippi credits.',
      'Extra withholding chosen on Form 89-350.',
    ],
    sources: [
      ['Mississippi Department of Revenue: General information (rates, exemptions, standard deduction)', 'https://www.dor.ms.gov/general-information'],
      ['Mississippi Legislature: House Bill 1 (2025), as signed (rate schedule)', 'https://billstatus.ls.state.ms.us/documents/2025/pdf/HB/0001-0099/HB0001SG.pdf'],
    ],
    rule2027: {
      incomeLabel: 'Mississippi income tax',
      deduction: 8300,
      brackets: [
        { upTo: 10000, pct: '0' },
        { upTo: null, pct: '3.75' },
      ],
      payroll: [],
    },
    notes2027: 'House Bill 1 of 2025 sets the 2027 rate at 3.75% on taxable income over $10,000, then 3.5% for 2028. The $2,300 deduction and $6,000 exemption are fixed by statute and do not change.',
    sources2027: [
      ['Mississippi Legislature: House Bill 1 (2025), as signed', 'https://billstatus.ls.state.ms.us/documents/2025/pdf/HB/0001-0099/HB0001SG.pdf'],
      ['Mississippi Department of Revenue: General information', 'https://www.dor.ms.gov/general-information'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '868.00', payroll: [], how: 'Taxable 40,000 - 8,300 = 31,700. 0% on 10,000; 4% x 21,700 = 868.00.' },
      { gross: 75000, stateIncomeTax: '2268.00', payroll: [], how: 'Taxable 75,000 - 8,300 = 66,700. 4% x (66,700 - 10,000) = 4% x 56,700 = 2,268.00.' },
      { gross: 150000, stateIncomeTax: '5268.00', payroll: [], how: 'Taxable 150,000 - 8,300 = 141,700. 4% x (141,700 - 10,000) = 4% x 131,700 = 5,268.00.' },
    ],
  },
  {
    slug: 'montana-paycheck-calculator',
    name: 'Montana',
    abbr: 'MT',
    rule: {
      incomeLabel: 'Montana income tax',
      // Montana starts from federal taxable income: the federal $16,100 standard deduction.
      deduction: 16100,
      brackets: [
        { upTo: 47500, pct: '4.7' },
        { upTo: null, pct: '5.65' },
      ],
      payroll: [],
    },
    deductionText: 'the $16,100 federal standard deduction (Montana starts from federal taxable income)',
    deductionText2027: 'the $16,600 federal standard deduction (Montana starts from federal taxable income)',
    notes: 'Montana starts from federal taxable income, so it uses the same $16,100 standard deduction as your federal return. It has two brackets: 4.7% on the first $47,500 and 5.65% above, after House Bill 337 of 2025 widened the lower bracket and cut the top rate. There are no state payroll deductions for employees and no local income taxes.',
    leavesOut: [
      'The Montana earned income credit (20% of the federal credit) and other credits.',
      'The lower rates on long-term capital gains.',
    ],
    sources: [
      ['Montana Department of Revenue: HB 337 income tax changes', 'https://revenue.mt.gov/news/recent-news/HB-337'],
      ['Montana Department of Revenue: 2026 Publication 1 (federal taxable income, 2026 and 2027 tax tables)', 'https://revenuefiles.mt.gov/files/Forms/Publication-1/Publication-1-2026.pdf'],
      ['IRS: 2026 inflation adjustments ($16,100 standard deduction)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
    ],
    rule2027: {
      incomeLabel: 'Montana income tax',
      deduction: 16600,
      brackets: [
        { upTo: 65000, pct: '4.7' },
        { upTo: null, pct: '5.4' },
      ],
      payroll: [],
    },
    notes2027: 'For 2027 House Bill 337 widens the 4.7% bracket to $65,000 and cuts the top rate to 5.4%. The deduction follows the federal standard deduction, $16,600 for 2027.',
    sources2027: [
      ['Montana Department of Revenue: HB 337 income tax changes (2027 brackets)', 'https://revenue.mt.gov/news/recent-news/HB-337'],
      ['Montana Department of Revenue: 2026 Publication 1 (2027 tax tables)', 'https://revenuefiles.mt.gov/files/Forms/Publication-1/Publication-1-2026.pdf'],
      ['IRS: 2027 inflation adjustments (Rev. Proc. 2026-35, $16,600 standard deduction)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '1123.30', payroll: [], how: 'Taxable 40,000 - 16,100 = 23,900. 4.7% x 23,900 = 1,123.30.' },
      { gross: 75000, stateIncomeTax: '2876.60', payroll: [], how: 'Taxable 75,000 - 16,100 = 58,900. 4.7% x 47,500 = 2,232.50; 5.65% x 11,400 = 644.10; total 2,876.60.' },
      { gross: 150000, stateIncomeTax: '7114.10', payroll: [], how: 'Taxable 150,000 - 16,100 = 133,900. 4.7% x 47,500 = 2,232.50; 5.65% x 86,400 = 4,881.60; total 7,114.10.' },
    ],
  },
];

// Batch C
const nmRule2026 = {
  incomeLabel: 'New Mexico income tax',
  // PIT-1 line 12: the federal standard deduction ($16,100 for 2026).
  deduction: 16100,
  // Low- and middle-income exemption (PIT-1 line 14 worksheet): $2,500 less 15% of federal
  // AGI over $20,000 for a single filer, never below zero (so none at $36,667 and above).
  slidingDeduction: { max: 2500, tiers: [{ over: 20000, pct: '15' }] },
  // Section 7-2-7 NMSA 1978 (Laws 2024, ch. 67), single schedule, not indexed.
  brackets: [
    { upTo: 5500, pct: '1.5' },
    { upTo: 16500, pct: '3.2' },
    { upTo: 33500, pct: '4.3' },
    { upTo: 66500, pct: '4.7' },
    { upTo: 210000, pct: '4.9' },
    { upTo: null, pct: '5.9' },
  ],
  payroll: [
    // A flat $2.25 a quarter ($9.00 a year).
    { label: 'NM workers’ compensation fee (employee share)', flat: '9.00' },
  ],
};

const okRule2026 = {
  incomeLabel: 'Oklahoma income tax',
  // $6,350 standard deduction + $1,000 personal exemption.
  deduction: 7350,
  // 68 O.S. 2355(D)(1) as amended by HB 2764 (2025), tax year 2026 onward.
  brackets: [
    { upTo: 3750, pct: '0' },
    { upTo: 4900, pct: '2.5' },
    { upTo: 7200, pct: '3.5' },
    { upTo: null, pct: '4.5' },
  ],
  payroll: [],
};

const batch_c = [
  {
    slug: 'nebraska-paycheck-calculator',
    name: 'Nebraska',
    abbr: 'NE',
    rule: {
      incomeLabel: 'Nebraska income tax',
      deduction: 8850,
      credits: 176,
      brackets: [
        { upTo: 4130, pct: '2.46' },
        { upTo: 24760, pct: '3.51' },
        { upTo: null, pct: '4.55' },
      ],
      payroll: [],
    },
    deductionText: 'the $8,850 standard deduction, with a $176 personal exemption credit taken off the tax',
    notes: 'Nebraska is cutting its income tax in steps set by LB 754 (2023). For 2026 the top rate falls to 4.55%, which now applies to all taxable income over $24,760; the first $4,130 is taxed at 2.46% and the next band at 3.51%. Single filers deduct $8,850 and take a $176 personal exemption credit off the tax. There are no state payroll deductions for employees and no local income taxes.',
    leavesOut: [
      'The 2026 brackets, standard deduction and $176 credit come from the Department of Revenue’s draft 2026 forms (dated 17 August 2026); the final forms could still change.',
      'The official tax table, which taxes income below $100,000 in small bands and can differ from the exact schedule by a few cents.',
      'Withholding (Circular EN), which uses its own formula and can differ from the tax owed.',
      'Nebraska credits such as the earned income credit and the property tax credits.',
    ],
    sources: [
      ['Nebraska Department of Revenue: 2026 Tax Calculation Schedule (draft)', 'https://revenue.nebraska.gov/sites/default/files/doc/tax-forms/drafts/2026_tax_calculation_schedule.pdf'],
      ['Nebraska Department of Revenue: 2026 Form 1040N (draft)', 'https://revenue.nebraska.gov/sites/default/files/doc/tax-forms/drafts/f_1040n.pdf'],
      ['Nebraska Revised Statutes 77-2715.03 (rate schedule)', 'https://nebraskalegislature.gov/laws/statutes.php?statute=77-2715.03'],
    ],
    rule2027: null,
    notes2027: 'By statute the two top rates both fall to 3.99% for 2027 (the 2.46% and 3.51% bands stay). The bracket limits and standard deduction are indexed, and the Department of Revenue has not yet published the 2027 amounts.',
    sources2027: [
      ['Nebraska Revised Statutes 77-2715.03 (3.99% for 2027)', 'https://nebraskalegislature.gov/laws/statutes.php?statute=77-2715.03'],
      ['Nebraska Department of Revenue: Income tax withholding (2027 Circular EN)', 'https://revenue.nebraska.gov/businesses/nebraska-income-tax-withholding'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '940.46', payroll: [], how: 'Taxable 40,000 - 8,850 = 31,150. 4,130 x 2.46% = 101.60; (24,760 - 4,130) x 3.51% = 20,630 x 3.51% = 724.11; (31,150 - 24,760) x 4.55% = 6,390 x 4.55% = 290.75. Tax 1,116.46 (schedule: 825.71 + 290.745). Less credit 176 = 940.46.' },
      { gross: 75000, stateIncomeTax: '2532.96', payroll: [], how: 'Taxable 66,150. 101.60 + 724.11 + (66,150 - 24,760) x 4.55% = 41,390 x 4.55% = 1,883.25. Tax 2,708.96 less 176 = 2,532.96.' },
      { gross: 150000, stateIncomeTax: '5945.46', payroll: [], how: 'Taxable 141,150. 101.60 + 724.11 + 116,390 x 4.55% = 5,295.75. Tax 6,121.46 less 176 = 5,945.46.' },
    ],
  },
  {
    slug: 'new-mexico-paycheck-calculator',
    name: 'New Mexico',
    abbr: 'NM',
    rule: nmRule2026,
    deductionText: 'the $16,100 federal standard deduction, plus a low- and middle-income exemption of up to $2,500 that is gone by $36,667 of income',
    notes: 'New Mexico has six brackets for single filers, from 1.5% to 5.9%, after the 2024 restructuring that took effect in 2025; they are set in statute and not indexed. It uses the federal standard deduction, $16,100 for 2026, and gives a low- and middle-income exemption of up to $2,500 that phases out by $36,667. Employees also pay $2.25 a quarter toward the workers’ compensation fee, $9 a year. There are no local income taxes.',
    leavesOut: [
      'The official tax table, which taxes income below $100,000 in $100 bands; the 2025 table for incomes over $100,000 also prints bases $2 lower than the statute, which this page follows.',
      'Withholding (FYI-104), which uses its own formula and can differ from the tax owed.',
      'Credits and rebates such as the working families tax credit, the child income tax credit and the low-income comprehensive tax rebate.',
      'The workers’ compensation fee for part-year workers, which is charged only for each quarter you are employed on its last working day.',
    ],
    sources: [
      ['New Mexico Legislature: HB 252 (2024), final version, Section 7-2-7 rates from 2025', 'https://www.nmlegis.gov/Sessions/24%20Regular/final/HB0252.pdf'],
      ['NM Taxation and Revenue Department: 2025 PIT-1 instructions (standard deduction, low- and middle-income exemption worksheet)', 'https://realfile.tax.newmexico.gov/2025pit-1-ins.pdf'],
      ['NM Taxation and Revenue Department: FYI-104, New Mexico Withholding Tax (effective 1 January 2026)', 'https://klvg4oyd4j.execute-api.us-west-2.amazonaws.com/prod/PublicFiles/34821a9573ca43e7b06dfad20f5183fd/99f34f8c-568d-42ab-8569-659e31586239/FYI-104%202026.pdf'],
      ['NM Taxation and Revenue Department: New tax and fee changes beginning July 1 (workers’ compensation fee)', 'https://www.tax.newmexico.gov/wp-content/uploads/2025/06/2025.06.04_New-tax-and-fee-changes-beginning-July-1.pdf'],
      ['IRS: 2026 inflation adjustments (federal standard deduction)', 'https://www.irs.gov/node/151941'],
    ],
    rule2027: { ...nmRule2026, deduction: 16600 },
    notes2027: 'The brackets and the low- and middle-income exemption are fixed in statute, and the 2026 session did not change them, so the only change for 2027 is the federal standard deduction, $16,600. The employee workers’ compensation fee stays $2.25 a quarter until July 2028.',
    sources2027: [
      ['IRS: Inflation adjustments for tax year 2027 (Rev. Proc. 2026-35)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
      ['NM Taxation and Revenue Department: Recent legislative tax changes (August 2026)', 'https://www.nmlegis.gov/handouts/ZFFSS%20080326%20Item%205%20TRD%20Affordability%20Tax%20Changes.pdf'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '752.70', payroll: ['9.00'], how: 'Exemption 2,500 - 15% x (40,000 - 20,000) = 2,500 - 3,000, so 0. Taxable 40,000 - 16,100 = 23,900. 5,500 x 1.5% = 82.50; 11,000 x 3.2% = 352.00; (23,900 - 16,500) x 4.3% = 318.20. Tax 752.70. Fee 4 x 2.25 = 9.00.' },
      { gross: 75000, stateIncomeTax: '2359.30', payroll: ['9.00'], how: 'Taxable 58,900. 82.50 + 352.00 + 17,000 x 4.3% = 731.00 + (58,900 - 33,500) x 4.7% = 1,193.80. Tax 2,359.30. Fee 9.00.' },
      { gross: 150000, stateIncomeTax: '6019.10', payroll: ['9.00'], how: 'Taxable 133,900. Statute: 2,716.50 + 4.9% x (133,900 - 66,500) = 2,716.50 + 3,302.60 = 6,019.10. Fee 9.00.' },
    ],
  },
  {
    slug: 'north-dakota-paycheck-calculator',
    name: 'North Dakota',
    abbr: 'ND',
    rule: {
      incomeLabel: 'North Dakota income tax',
      deduction: 16100,
      brackets: [
        { upTo: 49575, pct: '0' },
        { upTo: 250400, pct: '1.95' },
        { upTo: null, pct: '2.5' },
      ],
      payroll: [],
    },
    deductionText: 'the $16,100 federal standard deduction (North Dakota starts from federal taxable income)',
    notes: 'North Dakota starts from federal taxable income, so it uses the same $16,100 standard deduction as your federal return. For 2026 the first $49,575 of taxable income is taxed at 0%, income up to $250,400 at 1.95%, and anything above at 2.5%, the lowest rates of any state with a graduated income tax. There are no state payroll deductions for employees and no local income taxes.',
    leavesOut: [
      'The official tax table, which taxes income in small bands and can differ from the exact schedule by a few cents.',
      'Withholding, which uses its own formula and can differ from the tax owed.',
      'North Dakota subtractions and credits, such as the marriage penalty credit.',
    ],
    sources: [
      ['North Dakota Office of State Tax Commissioner: 2026 Form ND-1ES (2026 tax rate schedules)', 'https://www.tax.nd.gov/sites/www/files/documents/forms/individual/2025-iit/28709-form-nd-1es-2026.pdf'],
      ['North Dakota Office of State Tax Commissioner: 2026 income tax withholding rates booklet', 'https://www.tax.nd.gov/sites/www/files/documents/forms/individual/2026-iit/2026-income-tax-withholding-rates-booklet.pdf'],
      ['IRS: 2026 inflation adjustments (federal standard deduction)', 'https://www.irs.gov/node/151941'],
    ],
    rule2027: null,
    notes2027: 'The bracket limits are indexed and the 2027 schedule is not published yet; it usually appears with the 2027 Form ND-1ES in December. The federal standard deduction rises to $16,600 for 2027.',
    sources2027: [
      ['IRS: Inflation adjustments for tax year 2027 (Rev. Proc. 2026-35)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '0.00', payroll: [], how: 'Taxable 40,000 - 16,100 = 23,900, all in the 0% band (up to 49,575). Tax 0.' },
      { gross: 75000, stateIncomeTax: '181.84', payroll: [], how: 'Taxable 58,900. (58,900 - 49,575) x 1.95% = 9,325 x 1.95% = 181.8375 = 181.84.' },
      { gross: 150000, stateIncomeTax: '1644.34', payroll: [], how: 'Taxable 133,900. (133,900 - 49,575) x 1.95% = 84,325 x 1.95% = 1,644.3375 = 1,644.34.' },
    ],
  },
  {
    slug: 'oklahoma-paycheck-calculator',
    name: 'Oklahoma',
    abbr: 'OK',
    rule: okRule2026,
    deductionText: 'the $6,350 standard deduction and the $1,000 personal exemption',
    notes: 'Oklahoma cut its top rate from 4.75% to 4.5% for 2026 and reduced its six brackets to four (HB 2764, 2025). Single filers pay nothing on the first $3,750 of taxable income, 2.5% on the next $1,150, 3.5% on the next $2,300 and 4.5% on everything above $7,200. The standard deduction is $6,350 and the personal exemption $1,000. There are no state payroll deductions for employees and no local income taxes.',
    leavesOut: [
      'The official tax table, which taxes income below $100,000 in small bands and can differ from the exact schedule by a few cents.',
      'The 2026 standard deduction and exemption are the 2025 amounts in the Tax Commission’s Form 511 packet; the 2026 withholding tables match them.',
      'Oklahoma credits such as the sales tax relief credit and the earned income credit.',
    ],
    sources: [
      ['Oklahoma Legislature: HB 2764 (2025), enrolled', 'https://www.oklegislature.gov/cf_pdf/2025-26%20ENR/hB/HB2764%20ENR.PDF'],
      ['Oklahoma Tax Commission: 2026 withholding tables (OW-2)', 'https://oklahoma.gov/content/dam/ok/en/tax/documents/resources/publications/businesses/withholding-tables/WHTables-2026.pdf'],
      ['Oklahoma Tax Commission: Form 511 packet (standard deduction and exemption)', 'https://oklahoma.gov/content/dam/ok/en/tax/documents/forms/individuals/current/511-Pkt.pdf'],
    ],
    rule2027: okRule2026,
    notes2027: 'Nothing changes for 2027: the rates and brackets are fixed in statute. HB 2764 can cut every rate by 0.25 points when revenue grows enough, but the first possible certification (December 2026, final in February 2027) would take effect on 1 January 2028 at the earliest.',
    sources2027: [
      ['Oklahoma Legislature: HB 2764 (2025), enrolled (rate-cut trigger)', 'https://www.oklegislature.gov/cf_pdf/2025-26%20ENR/hB/HB2764%20ENR.PDF'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '1254.50', payroll: [], how: 'Taxable 40,000 - 7,350 = 32,650. 3,750 x 0% = 0; 1,150 x 2.5% = 28.75; 2,300 x 3.5% = 80.50; (32,650 - 7,200) x 4.5% = 25,450 x 4.5% = 1,145.25. Tax 1,254.50.' },
      { gross: 75000, stateIncomeTax: '2829.50', payroll: [], how: 'Taxable 67,650. 28.75 + 80.50 + 60,450 x 4.5% = 2,720.25. Tax 2,829.50.' },
      { gross: 150000, stateIncomeTax: '6204.50', payroll: [], how: 'Taxable 142,650. 28.75 + 80.50 + 135,450 x 4.5% = 6,095.25. Tax 6,204.50.' },
    ],
  },
  {
    slug: 'rhode-island-paycheck-calculator',
    name: 'Rhode Island',
    abbr: 'RI',
    rule: {
      incomeLabel: 'Rhode Island income tax',
      // $11,200 standard deduction + $5,250 exemption = $16,450. Above $261,000 of modified
      // federal AGI both are cut in $7,450 steps (worksheet: excess / 7,450 rounded up to a
      // whole number n; keep 80%, 60%, 40%, 20% for n = 1 to 4; nothing above $290,800).
      deduction: [
        [261000, 16450],
        [268450, 13160],
        [275900, 9870],
        [283350, 6580],
        [290800, 3290],
        [null, 0],
      ],
      brackets: [
        { upTo: 82050, pct: '3.75' },
        { upTo: 186450, pct: '4.75' },
        { upTo: null, pct: '5.99' },
      ],
      payroll: [{ label: 'RI temporary disability insurance (TDI)', pct: '1.1', cap: 100000 }],
    },
    deductionText: 'the $11,200 standard deduction and the $5,250 personal exemption (both cut in steps between $261,000 and $290,800 of income, and gone above that)',
    notes: 'Rhode Island has three brackets for 2026: 3.75% on the first $82,050 of taxable income, 4.75% up to $186,450 and 5.99% above that. Single filers deduct $11,200 and a $5,250 exemption, both reduced in four steps once income passes $261,000 and gone above $290,800. Employees also pay temporary disability insurance, which covers caregiver leave too: 1.1% of the first $100,000 of wages in 2026, at most $1,100.',
    leavesOut: [
      'The official tax table, which taxes income below $100,000 in small bands and can differ from the exact schedule by a few cents.',
      'Withholding tables, which can differ from the tax owed.',
      'Rhode Island credits such as the earned income credit and the property tax relief credit.',
    ],
    sources: [
      ['RI Division of Taxation: ADV 2025-22, inflation-adjusted amounts for Tax Year 2026', 'https://tax.ri.gov/sites/g/files/xkgbur541/files/2025-11/ADV_2025_22_Inflation_Adjustments.pdf'],
      ['RI Division of Taxation: 2025 tax rate schedule and worksheets (phase-out method)', 'https://tax.ri.gov/sites/g/files/xkgbur541/files/2026-01/2025%20Tax%20Rate%20and%20Worksheets.pdf'],
      ['RI Department of Labor and Training: 2026 UI and TDI quick reference', 'https://dlt.ri.gov/sites/g/files/xkgbur571/files/2026-06/7.1.26%20UI%20%26%20TDI%20Quick%20Reference.pdf'],
      ['RI Department of Labor and Training: 2026 UI and TDI tax rates', 'https://dlt.ri.gov/press-releases/2026-tax-rates-unemployment-insurance-and-temporary-disability-insurance'],
    ],
    rule2027: null,
    notes2027: 'A new high-income surtax starts in 2027: 1% of income over $1 million, rising to 2% in 2028 and 3% from 2029. Brackets, the standard deduction and the exemption are indexed and the 2027 amounts are not published yet; the 2027 TDI rate and wage base are usually announced in December.',
    sources2027: [
      ['RI Division of Taxation: 2026 summary of legislative changes (high-income surtax)', 'https://tax.ri.gov/sites/g/files/xkgbur541/files/2026-07/2026_summary_of_legislative_changes.pdf'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '883.13', payroll: ['440.00'], how: 'Taxable 40,000 - 16,450 = 23,550 x 3.75% = 883.125 = 883.13. TDI 40,000 x 1.1% = 440.00.' },
      { gross: 75000, stateIncomeTax: '2195.63', payroll: ['825.00'], how: 'Taxable 58,550 x 3.75% = 2,195.625 = 2,195.63. TDI 75,000 x 1.1% = 825.00.' },
      { gross: 150000, stateIncomeTax: '5523.13', payroll: ['1100.00'], how: 'Taxable 133,550. 82,050 x 3.75% = 3,076.88; (133,550 - 82,050) x 4.75% = 51,500 x 4.75% = 2,446.25. Tax 5,523.13 (schedule: 3,076.88 + 2,446.25). TDI on the first 100,000: 1,100.00.' },
    ],
  },
  {
    slug: 'utah-paycheck-calculator',
    name: 'Utah',
    abbr: 'UT',
    rule: {
      incomeLabel: 'Utah income tax',
      // No deduction: Utah taxes state taxable income (= federal AGI for wages) at 4.45%.
      // Taxpayer tax credit (Utah Code 59-10-1018): 6% of the $16,100 federal standard
      // deduction, less 1.3% of income over the base phase-out amount ($18,213 is the 2025
      // figure; the 2026 one is not published).
      brackets: [{ upTo: null, pct: '4.45' }],
      phaseCredit: { amount: 966, over: 18213, pct: '1.3' },
      payroll: [],
    },
    deductionText: 'nothing: Utah taxes all income at 4.45% and instead gives a taxpayer credit of up to $966, which shrinks by 1.3% of income over about $18,213',
    notes: 'Utah taxes all income at one flat rate, cut to 4.45% for 2026 by SB 60, retroactive to January. Instead of a standard deduction, it gives a taxpayer credit of 6% of the federal standard deduction, $966 for 2026, which shrinks by 1.3 cents for each dollar of income over a base amount and is gone by about $92,500. There are no state payroll deductions for employees and no local income taxes.',
    leavesOut: [
      'The 2026 credit phase-out base is not published yet; this page uses the 2025 amount of $18,213, so the credit may be a few dollars higher for 2026.',
      'Withholding (Publication 14), which used 4.5% until 1 June 2026 and its own credit formula, so paychecks can differ from the tax owed.',
      'Utah credits such as the retirement, Social Security and child tax credits.',
    ],
    sources: [
      ['Utah Legislature: SB 60 (2026), Income Tax Rate Amendments, enrolled', 'https://le.utah.gov/Session/2026/bills/enrolled/SB0060.pdf'],
      ['Utah Code 59-10-1018 (taxpayer tax credit)', 'https://le.utah.gov/xcode/Title59/Chapter10/C59-10-S1018_2026050620260506.pdf'],
      ['Utah State Tax Commission: 2025 TC-40 instructions (credit worksheet, base phase-out amount)', 'https://files.tax.utah.gov/tax/forms/2025/tc-40inst.pdf'],
      ['Utah State Tax Commission: Publication 14, Withholding Tax Guide (Rev. 4/26)', 'https://files.tax.utah.gov/tax/forms/pubs/pub-14.pdf'],
    ],
    rule2027: null,
    notes2027: 'The rate stays 4.45% unless the 2027 Legislature changes it. The taxpayer credit grows to $996 (6% of the $16,600 federal standard deduction), and its phase-out base is indexed and not yet published.',
    sources2027: [
      ['IRS: Inflation adjustments for tax year 2027 (Rev. Proc. 2026-35)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '1097.23', payroll: [], how: 'Tax 40,000 x 4.45% = 1,780.00. Credit: 966.00 - 1.3% x (40,000 - 18,213) = 966.00 - 283.23 = 682.77. Tax 1,780.00 - 682.77 = 1,097.23. (The flat rule alone gives 1,780.00.)' },
      { gross: 75000, stateIncomeTax: '3109.73', payroll: [], how: 'Tax 75,000 x 4.45% = 3,337.50. Credit 966.00 - 1.3% x 56,787 = 966.00 - 738.23 = 227.77. Tax 3,109.73. (The flat rule alone gives 3,337.50.)' },
      { gross: 150000, stateIncomeTax: '6675.00', payroll: [], how: 'Tax 150,000 x 4.45% = 6,675.00. Credit 966.00 - 1.3% x 131,787 = negative, so 0. Tax 6,675.00.' },
    ],
  },
  {
    slug: 'vermont-paycheck-calculator',
    name: 'Vermont',
    abbr: 'VT',
    rule: {
      incomeLabel: 'Vermont income tax',
      // $7,850 standard deduction + $5,400 personal exemption.
      deduction: 13250,
      // 2026 limits = GB-1210 (2026) annual single thresholds minus its $3,925 offset; the same
      // method reproduces the published 2025 schedule exactly (offset $3,825).
      brackets: [
        { upTo: 50750, pct: '3.35' },
        { upTo: 122850, pct: '6.6' },
        { upTo: 256300, pct: '7.6' },
        { upTo: null, pct: '8.75' },
      ],
      payroll: [{ label: 'VT Child Care Contribution (employee share)', pct: '0.11', cap: null }],
    },
    deductionText: 'the $7,850 standard deduction and the $5,400 personal exemption',
    notes: 'Vermont has four brackets, from 3.35% to 8.75%; for 2026 the 3.35% rate covers the first $50,750 of taxable income and 6.6% the income up to $122,850. Single filers deduct a $7,850 standard deduction and a $5,400 personal exemption. Since July 2024 employers pay a 0.44% Child Care Contribution and may take up to a quarter of it, 0.11% of wages, from your pay; the calculator assumes they do. There are no local income taxes.',
    leavesOut: [
      'The 2026 return rate schedule is not published yet; the brackets come from the 2026 withholding tables, which matched the 2025 schedule exactly once their built-in offset is removed.',
      'Employers who take less than 0.11% for the Child Care Contribution, or nothing.',
      'The rule that tax is at least 3% of income above $150,000, which never applies to a wage earner taking the standard deduction.',
      'The official tax table for taxable income under $75,000, which uses small bands and can differ by a few cents.',
    ],
    sources: [
      ['Vermont Department of Taxes: GB-1210, 2026 withholding instructions, tables and charts', 'https://tax.vermont.gov/sites/tax/files/documents/GB-1210-2026.pdf'],
      ['Vermont Department of Taxes: 2026 Fall Symposium slides (2026 standard deduction and exemption)', 'https://tax.vermont.gov/sites/tax/files/documents/2026%20Fall%20Symposium%20-%20All%20Slides%20w%20alt%20text.pdf'],
      ['Vermont Department of Taxes: 2025 rate schedules', 'https://tax.vermont.gov/sites/tax/files/documents/RateSched-2025.pdf'],
      ['Vermont Department of Taxes: Child Care Contribution', 'https://tax.vermont.gov/business/child-care-contribution'],
      ['Vermont Statutes 32 V.S.A. 5822 (rates and indexing)', 'https://legislature.vermont.gov/statutes/section/32/151/05822'],
    ],
    rule2027: null,
    notes2027: 'The brackets, standard deduction and exemption are indexed, and the 2027 amounts are usually published with the withholding tables in December. The Child Care Contribution stays 0.44%, with up to 0.11% taken from employees.',
    sources2027: [],
    check: [
      { gross: 40000, stateIncomeTax: '896.13', payroll: ['44.00'], how: 'Taxable 40,000 - 13,250 = 26,750 x 3.35% = 896.125 = 896.13. Child Care Contribution 40,000 x 0.11% = 44.00.' },
      { gross: 75000, stateIncomeTax: '2426.13', payroll: ['82.50'], how: 'Taxable 61,750. 50,750 x 3.35% = 1,700.13; 11,000 x 6.6% = 726.00. Tax 2,426.13. CCC 75,000 x 0.11% = 82.50.' },
      { gross: 150000, stateIncomeTax: '7515.13', payroll: ['165.00'], how: 'Taxable 136,750. 1,700.13 + 72,100 x 6.6% = 4,758.60 + 13,900 x 7.6% = 1,056.40. Tax 7,515.13 (above 3% of AGI, 4,500). CCC 165.00.' },
    ],
  },
];

// Batch D
const batch_d = [
  {
    slug: 'west-virginia-paycheck-calculator',
    name: 'West Virginia',
    abbr: 'WV',
    rule: {
      incomeLabel: 'West Virginia income tax',
      deduction: 2000,
      // W. Va. Code § 11-21-4j (SB 392 of 2026), single/joint/head of household schedule.
      brackets: [
        { upTo: 10000, pct: '2.11' },
        { upTo: 25000, pct: '2.81' },
        { upTo: 40000, pct: '3.16' },
        { upTo: 60000, pct: '4.22' },
        { upTo: null, pct: '4.58' },
      ],
      payroll: [],
    },
    deductionText: 'the $2,000 personal exemption (West Virginia has no standard deduction)',
    notes: 'West Virginia has five brackets, from 2.11% to 4.58%, after SB 392 cut every rate by about 5% for 2026, retroactive to 1 January. There is no standard deduction: a single filer subtracts only the $2,000 personal exemption, so pay above $62,000 is taxed at 4.58%. Employees pay no state payroll deductions, and cities do not levy income taxes, though some, such as Charleston, take a flat city service fee of $3 a week from people who work there.',
    leavesOut: [
      'The low-income earned income exclusion (up to $10,000 when federal adjusted gross income is $10,000 or less) and the Family Tax Credit for low incomes.',
      'The return’s tax table: below $100,000 of taxable income the IT-140 looks tax up in small income steps, so the tax filed can differ from this exact calculation by a few dollars.',
      'Withholding: employers use the two-earner tables in IT-100.2A unless you ask for the one-earner tables, and tables before April 2026 still used the 2025 rates, so paychecks may not match the tax owed.',
      'City service (user) fees, such as Charleston’s $3 a week, which are flat amounts rather than a percentage of pay.',
    ],
    sources: [
      ['WV Tax Division: Personal income tax reduction (SB 392), 2026 rate schedules', 'https://tax.wv.gov/Individuals/Pages/PersonalIncomeTaxReductionBill.aspx'],
      ['WV Tax Division: IT-100.2A percentage method of withholding (March 2026), $2,000 per exemption', 'https://tax.wv.gov/Documents/Withholding/it100.2a.pdf'],
      ['WV Tax Division: 2025 IT-140 instructions (personal exemption, low-income exclusion, tax table)', 'https://tax.wv.gov/Documents/PIT/2025/it140.PersonalIncomeTaxFormsAndInstructions.2025.pdf'],
      ['City of Charleston: City service fee overview', 'https://www.charlestonwv.gov/sites/default/files/documents/2022-12/CITY%20SERVICE%20FEE%20OVERVIEW%2012.22%20%282%29.pdf'],
    ],
    rule2027: null,
    notes2027: 'No 2027 rate cut has been enacted or triggered. W. Va. Code § 11-21-4h allows a further cut of up to 10% from 1 January 2027 if the 15 August 2026 revenue test was met, but the Revenue Secretary told the Legislature’s finance committee in August 2026 that collections fell well short, so the 2026 rates and $2,000 exemption are expected to continue.',
    sources2027: [
      ['W. Va. Code § 11-21-4h (revenue trigger for further rate reductions)', 'https://code.wvlegislature.gov/11-21-4h/'],
      ['West Virginia Legislature: SB 392 (2026), enrolled text', 'https://www.wvlegislature.gov/Bill_Text_HTML/2026_SESSIONS/RS/bills/sb392%20sub1%20enr.pdf'],
    ],
    check: [
      {
        gross: 40000,
        stateIncomeTax: '1043.30',
        payroll: [],
        how: 'Taxable = 40,000 - 2,000 = 38,000. 10,000 x 2.11% = 211.00; 15,000 x 2.81% = 421.50; 13,000 x 3.16% = 410.80. Total 1,043.30 (schedule: 632.50 + 3.16% x 13,000).',
      },
      {
        gross: 75000,
        stateIncomeTax: '2545.90',
        payroll: [],
        how: 'Taxable = 75,000 - 2,000 = 73,000. 211.00 + 421.50 + 15,000 x 3.16% = 474.00 + 20,000 x 4.22% = 844.00 + 13,000 x 4.58% = 595.40. Total 2,545.90 (schedule: 1,950.50 + 4.58% x 13,000).',
      },
      {
        gross: 150000,
        stateIncomeTax: '5980.90',
        payroll: [],
        how: 'Taxable = 150,000 - 2,000 = 148,000. 1,950.50 on the first 60,000 + 88,000 x 4.58% = 4,030.40. Total 5,980.90.',
      },
    ],
  },
  {
    slug: 'alaska-paycheck-calculator',
    name: 'Alaska',
    abbr: 'AK',
    rule: {
      incomeLabel: 'Alaska income tax',
      brackets: [],
      payroll: [{ label: 'AK unemployment insurance (employee share)', pct: '0.5', cap: 54200 }],
    },
    noIncomeTax: true,
    notes: 'Alaska repealed its individual income tax in 1980, so wages carry no state income tax. Unlike most states, Alaska makes employees pay toward unemployment insurance: 0.5% of wages up to the 2026 taxable wage base of $54,200, at most $271 a year, and every paycheck shows it. The state runs mainly on Permanent Fund investment earnings and oil revenue, about two-thirds and a quarter of its unrestricted general fund in the fiscal 2026 forecast.',
    leavesOut: [
      'Pre-tax deductions such as 401(k) and health insurance, which lower federal tax.',
      'Filing statuses other than single, and federal credits.',
      'The Permanent Fund Dividend, which Alaska does not tax but which counts as federal taxable income.',
      'A wage base restarted by a second employer in the same year, which can push the unemployment contribution above $271.',
    ],
    sources: [
      ['Alaska Department of Labor: 2026 unemployment insurance tax rates (wage base and employee rate)', 'https://labor.alaska.gov/estax/2026-experience-rates.html'],
      ['Alaska Department of Labor: Rate and taxable wage base by year (employee total $271.00)', 'https://labor.alaska.gov/estax/faq/w1.htm'],
      ['Alaska Department of Labor: UI tax base calculation for 2026', 'https://live.laborstats.alaska.gov/sites/default/files/2025-12/The%20taxable%20wage%20base.pdf'],
      ['Alaska Department of Revenue, Tax Division: 2025 Annual Report (1980 repeal of the individual income tax)', 'https://tax.alaska.gov/programs/programs/reports/AnnualReport.aspx?Year=2025'],
      ['Alaska Department of Revenue, Tax Division: Fall 2025 revenue forecast summary tables', 'https://tax.alaska.gov/programs/documentviewer/viewer.aspx?1980r'],
    ],
    rule2027: null,
    notes2027: 'The 2027 taxable wage base has not been published. It is 75% of the average annual wage in the year to June 2026, rounded to the nearest $100; the 2026 figure was released in December 2025, so the 2027 one is expected in December 2026, along with the 2027 employee rate.',
    sources2027: [
      ['Alaska Department of Labor: UI tax base calculation method (2026 sheet)', 'https://live.laborstats.alaska.gov/sites/default/files/2025-12/The%20taxable%20wage%20base.pdf'],
    ],
    check: [
      { gross: 40000, stateIncomeTax: '0.00', payroll: ['200.00'], how: 'No income tax. UI: 40,000 is under the 54,200 base; 40,000 x 0.5% = 200.00.' },
      { gross: 75000, stateIncomeTax: '0.00', payroll: ['271.00'], how: 'No income tax. UI capped at the base: 54,200 x 0.5% = 271.00.' },
      { gross: 150000, stateIncomeTax: '0.00', payroll: ['271.00'], how: 'No income tax. UI capped at the base: 54,200 x 0.5% = 271.00.' },
    ],
  },
  {
    slug: 'nevada-paycheck-calculator',
    name: 'Nevada',
    abbr: 'NV',
    rule: { incomeLabel: 'Nevada income tax', brackets: [], payroll: [] },
    noIncomeTax: true,
    notes: 'Nevada’s constitution says no income tax may be levied on the wages or personal income of individuals, so your pay is taxed only by the federal government: income tax, Social Security and Medicare. Employers pay unemployment insurance and the Modified Business Tax (1.17% of wages above $50,000 a quarter for most businesses), and state law forbids taking either from employees’ pay. The state relies instead on sales tax, gaming taxes and taxes on businesses.',
    leavesOut: [
      'Pre-tax deductions such as 401(k) and health insurance, which lower federal tax.',
      'Filing statuses other than single, and federal credits.',
    ],
    sources: [
      ['Nevada Constitution, Article 10, Section 1(9)', 'https://www.leg.state.nv.us/Division/Legal/LawLibrary/Const/NVConst.html'],
      ['NRS 612.535: unemployment contributions must not be deducted from wages', 'https://www.leg.state.nv.us/NRS/NRS-612.html#NRS612Sec535'],
      ['NRS 363B.110: Modified Business Tax, must not be deducted from wages', 'https://www.leg.state.nv.us/NRS/NRS-363B.html#NRS363BSec110'],
      ['Nevada Department of Taxation: Modified Business Tax (1.17% rate)', 'https://tax.nv.gov/tax-types/modified-business-tax'],
    ],
    rule2027: null,
    notes2027: 'Nothing changes for 2027: the constitution still bars a tax on wages and there is no employee payroll deduction.',
    sources2027: [],
    check: [
      { gross: 40000, stateIncomeTax: '0.00', payroll: [], how: 'No state income tax and no employee payroll deductions.' },
      { gross: 75000, stateIncomeTax: '0.00', payroll: [], how: 'No state income tax and no employee payroll deductions.' },
      { gross: 150000, stateIncomeTax: '0.00', payroll: [], how: 'No state income tax and no employee payroll deductions.' },
    ],
  },
  {
    slug: 'new-hampshire-paycheck-calculator',
    name: 'New Hampshire',
    abbr: 'NH',
    rule: { incomeLabel: 'New Hampshire income tax', brackets: [], payroll: [] },
    noIncomeTax: true,
    notes: 'New Hampshire has never taxed wages. Its only personal income tax, the Interest and Dividends Tax, was repealed from 1 January 2025, so in 2026 there is no state income tax of any kind. Unemployment insurance is paid by employers and state law bars deducting it from pay, so your paycheck only loses federal income tax, Social Security and Medicare. The state relies instead on business profits and enterprise taxes, a meals and rooms tax and local property taxes.',
    leavesOut: [
      'Pre-tax deductions such as 401(k) and health insurance, which lower federal tax.',
      'Filing statuses other than single, and federal credits.',
      'New Hampshire’s voluntary paid family and medical leave plan; if your employer offers it and passes on part of the premium, that comes out of pay.',
    ],
    sources: [
      ['NH Department of Revenue Administration: Overview of New Hampshire taxes (January 2025), Interest and Dividends Tax repealed 1 January 2025', 'https://gc.nh.gov/lba/Revenues/FY%2026-27/HWM%20Agency%20Presentations/2025%20Overview%20of%20NH%20DRA%20Taxes_1.21.2025.pdf'],
      ['NH Department of Revenue Administration: Interest and Dividends Tax', 'https://www.revenue.nh.gov/taxes-glance/interest-dividends-tax'],
      ['RSA 282-A:157: no deduction from wages for employer unemployment contributions', 'https://gc.nh.gov/rsa/html/XXIII/282-A/282-A-157.htm'],
    ],
    rule2027: null,
    notes2027: 'Nothing changes for 2027: there is no tax on wages or investment income and no employee payroll deduction.',
    sources2027: [],
    check: [
      { gross: 40000, stateIncomeTax: '0.00', payroll: [], how: 'No state income tax and no employee payroll deductions.' },
      { gross: 75000, stateIncomeTax: '0.00', payroll: [], how: 'No state income tax and no employee payroll deductions.' },
      { gross: 150000, stateIncomeTax: '0.00', payroll: [], how: 'No state income tax and no employee payroll deductions.' },
    ],
  },
  {
    slug: 'south-dakota-paycheck-calculator',
    name: 'South Dakota',
    abbr: 'SD',
    rule: { incomeLabel: 'South Dakota income tax', brackets: [], payroll: [] },
    noIncomeTax: true,
    notes: 'South Dakota does not tax individual income, so wages are taxed only by the federal government: income tax, Social Security and Medicare. Unemployment insurance is paid by employers, and state law bars deducting it from wages, so there are no state payroll deductions and no local income taxes. The state relies instead on a 4.2% state sales tax, city sales taxes and property taxes.',
    leavesOut: [
      'Pre-tax deductions such as 401(k) and health insurance, which lower federal tax.',
      'Filing statuses other than single, and federal credits.',
    ],
    sources: [
      ['South Dakota Department of Revenue: Taxes for individuals', 'https://dor.sd.gov/individuals/taxes/'],
      ['South Dakota Department of Revenue: Sales and use tax (4.2% state rate)', 'https://dor.sd.gov/businesses/taxes/sales-use-tax/'],
      ['SDCL 61-5-36: deduction of unemployment contributions from wages prohibited', 'https://sdlegislature.gov/Statutes/61-5-36'],
    ],
    rule2027: null,
    notes2027: 'Nothing changes for 2027: there is no income tax and no employee payroll deduction.',
    sources2027: [],
    check: [
      { gross: 40000, stateIncomeTax: '0.00', payroll: [], how: 'No state income tax and no employee payroll deductions.' },
      { gross: 75000, stateIncomeTax: '0.00', payroll: [], how: 'No state income tax and no employee payroll deductions.' },
      { gross: 150000, stateIncomeTax: '0.00', payroll: [], how: 'No state income tax and no employee payroll deductions.' },
    ],
  },
  {
    slug: 'wyoming-paycheck-calculator',
    name: 'Wyoming',
    abbr: 'WY',
    rule: { incomeLabel: 'Wyoming income tax', brackets: [], payroll: [] },
    noIncomeTax: true,
    notes: 'Wyoming has no individual income tax and no corporate income tax, so wages are taxed only by the federal government: income tax, Social Security and Medicare. Unemployment insurance is paid by employers and by law cannot be deducted from wages, so there are no state payroll deductions. The state relies instead on mineral severance taxes, property taxes and a 4% statewide sales tax, to which counties can add voter-approved local taxes.',
    leavesOut: [
      'Pre-tax deductions such as 401(k) and health insurance, which lower federal tax.',
      'Filing statuses other than single, and federal credits.',
    ],
    sources: [
      ['Wyoming Legislative Service Office: Wyoming tax structure compared with other states', 'https://wyoleg.gov/InterimCommittee/2021/03-202105102-6.wyotaxstructurecomparisontootherstatesLSO.pdf'],
      ['W.S. 27-3-503: unemployment contributions shall not be deducted from employee wages', 'https://wyoleg.gov/statutes/compress/title27.pdf'],
      ['Wyoming Department of Revenue: Excise tax FAQs (4% statewide sales tax)', 'https://excise-tax-div.wyo.gov/general-administrative/excise-tax-faqs'],
    ],
    rule2027: null,
    notes2027: 'Nothing changes for 2027: there is no income tax and no employee payroll deduction.',
    sources2027: [],
    check: [
      { gross: 40000, stateIncomeTax: '0.00', payroll: [], how: 'No state income tax and no employee payroll deductions.' },
      { gross: 75000, stateIncomeTax: '0.00', payroll: [], how: 'No state income tax and no employee payroll deductions.' },
      { gross: 150000, stateIncomeTax: '0.00', payroll: [], how: 'No state income tax and no employee payroll deductions.' },
    ],
  },
];

export const moreStates = [...batch_b, ...batch_c, ...batch_d];
