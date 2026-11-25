const marriedAll = {};
// State income tax for married filing jointly, head of household and married filing
// separately: fields that replace the single rule's fields for that status (shallow merge in
// src/us-federal.mjs ruleForStatus), merged into the rules by src/us-states.mjs. byStatus2027
// is given where the 2027 rule's married figures differ. `check` holds hand-worked figures
// that test.mjs compares with src/state-tax.mjs. Researched 2026-11-24 from official sources.

// Batch A
{
// ---------------------------------------------------------------- helpers
// Tiers [[gross up to, amount], ...] for an amount that starts at `full` up to `first`,
// then falls by `cut` for each `per` dollars (or part) above `first`, `steps` times.
function stepDown(first, full, per, cut, steps) {
  const rows = [[first, full]];
  for (let k = 1; k <= steps; k += 1) rows.push([first + per * k, full - cut * k]);
  return rows;
}

// ---------------------------------------------------------------- Alabama
// ALDOR withholding booklet (rev. January 2026), formula page, and 2025 Form 40 standard
// deduction chart (identical). Deduction tiers = standard deduction + personal exemption
// (+ dependent exemption for head of family).
//   Joint: $8,500 to $25,999, less $175 per $500 (or part) above, $5,000 from $35,500;
//          personal exemption $3,000.
//   Separate: $4,250 to $12,999, less $88 per $250 (or part) above, $2,500 from $17,750;
//          personal exemption $1,500.
//   Head of family: $5,200 to $25,999, less $135 per $500 (or part) above, $2,500 from
//          $35,500; personal exemption $3,000; one dependent exemption of $1,000 (AGI up to
//          $50,000), $500 ($50,001 to $100,000) or $300 (over $100,000).
// Rates: married filing jointly 2% on the first $1,000, 4% on the next $5,000, 5% over
// $6,000; all other statuses 2% / 4% / 5% at $500 / $3,000 (as single).
const alJointDeduction = [...stepDown(25999, 11500, 500, 175, 19), [null, 8000]];
const alSeparateDeduction = [...stepDown(12999, 5750, 250, 88, 19), [null, 4000]];
const alHeadDeduction = [...stepDown(25999, 9200, 500, 135, 19), [50000, 6500], [100000, 6000], [null, 5800]];

// ---------------------------------------------------------------- Arkansas
// 2025 Low Income Tax Tables (DFA, rev. 12/12/2025 and 09/29/2025), by AGI, standard
// deduction built in; tax before personal credits.
// Head of Household/Surviving Spouse with 1 or no dependents (filing status 3), AGI to $25,300.
const arHeadLow = [
  [20820, 0], [20900, 67], [21000, 77], [21100, 86], [21200, 95], [21300, 105], [21400, 114],
  [21500, 124], [21600, 133], [21700, 142], [21800, 152], [21900, 161], [22000, 171], [22100, 180],
  [22200, 189], [22300, 199], [22400, 208], [22500, 218], [22600, 227], [22700, 236], [22800, 246],
  [22900, 255], [23000, 265], [23100, 274], [23200, 283], [23300, 293], [23400, 302], [23500, 312],
  [23600, 321], [23700, 330], [23800, 340], [23900, 349], [24000, 359], [24100, 368], [24200, 377],
  [24300, 387], [24400, 396], [24500, 406], [24600, 415], [24700, 424], [24800, 434], [24900, 443],
  [25000, 453], [25100, 462], [25200, 471], [25300, 481],
];
// Married Filing Joint with one or no dependents (filing status 2), AGI to $29,000. Only
// the rows to $27,500 are used (maxGross below): from $27,501 the standard deduction and
// regular table, with the doubled additional credit, always give less tax (checked at every
// dollar to $29,000), and the filer picks the table on line 27.
const arJointLow = [
  [24695, 0], [24700, 77], [24800, 87], [24900, 98], [25000, 108], [25100, 118], [25200, 129],
  [25300, 139], [25400, 150], [25500, 160], [25600, 170], [25700, 181], [25800, 191], [25900, 202],
  [26000, 212], [26100, 222], [26200, 233], [26300, 243], [26400, 254], [26500, 264], [26600, 274],
  [26700, 285], [26800, 295], [26900, 306], [27000, 316], [27100, 326], [27200, 337], [27300, 347],
  [27400, 358], [27500, 368], [27600, 378], [27700, 389], [27800, 399], [27900, 410], [28000, 420],
  [28100, 430], [28200, 441], [28300, 451], [28400, 462], [28500, 472], [28600, 482], [28700, 493],
  [28800, 503], [28900, 514], [29000, 524],
];
// Credits by gross (= AGI).
// Joint: 2 personal credits x $29 = $58, plus the additional tax credit for qualified
// individuals DOUBLED for filing status 2 ($120 at net income up to $26,500, falling $10 per
// $100 to $0 above $27,600). Net income (line 28) is AGI when the low-income table is used
// (line 27 = 0, gross up to $27,500 here) and AGI - $4,940 above that.
const arJointCredits = [
  ...stepDown(26500, 178, 100, 10, 10), // low-income table, net = AGI: 26,500 -> 178 ... 27,500 -> 78
  ...stepDown(31440, 178, 100, 10, 11), // regular, net = AGI - 4,940: 31,440 -> 178 ... 32,540 -> 68
  [null, 58],
];
// Head of household: personal credit $29 + head-of-household credit $29 + one dependent $29
// = $87, plus the single (undoubled) additional credit: $60 at net income up to $26,500.
// In the low-income table (AGI <= $25,300) net = AGI, always <= $26,500; above it net =
// AGI - $2,470, so the tiers are the single ones plus $58.
const arHeadCredits = [...stepDown(28970, 147, 100, 5, 11), [null, 87]];

// ---------------------------------------------------------------- Connecticut
// 2026 Form CT-1040ES (Rev. 01/26), Tables A to E.
const ctJoint = {
  // Table A: $24,000 to $48,000, less $1,000 per $1,000 (or part) above, $0 over $71,000.
  deduction: [...stepDown(48000, 24000, 1000, 1000, 23), [null, 0]],
  // Table B (married filing jointly / qualifying surviving spouse).
  brackets: [
    { upTo: 20000, pct: '2' },
    { upTo: 100000, pct: '4.5' },
    { upTo: 200000, pct: '5.5' },
    { upTo: 400000, pct: '6' },
    { upTo: 500000, pct: '6.5' },
    { upTo: 1000000, pct: '6.9' },
    { upTo: null, pct: '6.99' },
  ],
  steppedAdds: [
    // Table C: $50 per $5,000 (or part) of AGI over $100,500, at most $500.
    [{ over: 100500, upTo: null, base: 0, per: 5000, amount: 50, max: 500 }],
    // Table D.
    [
      { over: 210000, upTo: 300000, base: 0, per: 10000, amount: 50 },
      { over: 300000, upTo: 400000, base: 500 },
      { over: 400000, upTo: 690000, base: 500, per: 10000, amount: 180 },
      { over: 690000, upTo: 1000000, base: 5900 },
      { over: 1000000, upTo: 1080000, base: 5900, per: 10000, amount: 100 },
      { over: 1080000, upTo: null, base: 6800 },
    ],
  ],
  // Table E.
  pctCreditTiers: [
    [30000, '75'], [30500, '70'], [31000, '65'], [31500, '60'], [32000, '55'], [32500, '50'],
    [33000, '45'], [33500, '40'], [40000, '35'], [40500, '30'], [41000, '25'], [41500, '20'],
    [50000, '15'], [50500, '14'], [51000, '13'], [51500, '12'], [52000, '11'], [96000, '10'],
    [96500, '9'], [97000, '8'], [97500, '7'], [98000, '6'], [98500, '5'], [99000, '4'],
    [99500, '3'], [100000, '2'], [100500, '1'], [null, '0'],
  ],
};
const ctHead = {
  // Table A: $19,000 to $38,000, less $1,000 per $1,000 (or part) above, $0 over $56,000.
  deduction: [...stepDown(38000, 19000, 1000, 1000, 18), [null, 0]],
  // Table B (head of household).
  brackets: [
    { upTo: 16000, pct: '2' },
    { upTo: 80000, pct: '4.5' },
    { upTo: 160000, pct: '5.5' },
    { upTo: 320000, pct: '6' },
    { upTo: 400000, pct: '6.5' },
    { upTo: 800000, pct: '6.9' },
    { upTo: null, pct: '6.99' },
  ],
  steppedAdds: [
    // Table C: $40 per $4,000 (or part) of AGI over $78,500, at most $400.
    [{ over: 78500, upTo: null, base: 0, per: 4000, amount: 40, max: 400 }],
    // Table D.
    [
      { over: 168000, upTo: 240000, base: 0, per: 8000, amount: 40 },
      { over: 240000, upTo: 320000, base: 400 },
      { over: 320000, upTo: 552000, base: 400, per: 8000, amount: 140 },
      { over: 552000, upTo: 800000, base: 4600 },
      { over: 800000, upTo: 864000, base: 4600, per: 8000, amount: 80 },
      { over: 864000, upTo: null, base: 5320 },
    ],
  ],
  // Table E.
  pctCreditTiers: [
    [24000, '75'], [24500, '70'], [25000, '65'], [25500, '60'], [26000, '55'], [26500, '50'],
    [27000, '45'], [27500, '40'], [34000, '35'], [34500, '30'], [35000, '25'], [35500, '20'],
    [44000, '15'], [44500, '14'], [45000, '13'], [45500, '12'], [46000, '11'], [74000, '10'],
    [74500, '9'], [75000, '8'], [75500, '7'], [76000, '6'], [76500, '5'], [77000, '4'],
    [77500, '3'], [78000, '2'], [78500, '1'], [null, '0'],
  ],
};
const ctSeparate = {
  // Table A: $12,000 to $24,000, less $1,000 per $1,000 (or part) above, $0 over $35,000.
  deduction: [...stepDown(24000, 12000, 1000, 1000, 11), [null, 0]],
  // Table B and Table D are the single ones (kept from the single rule).
  steppedAdds: [
    // Table C: $25 per $2,500 (or part) of AGI over $50,250, at most $250.
    [{ over: 50250, upTo: null, base: 0, per: 2500, amount: 25, max: 250 }],
    // Table D (single or married filing separately) - same as the single rule.
    [
      { over: 105000, upTo: 150000, base: 0, per: 5000, amount: 25 },
      { over: 150000, upTo: 200000, base: 250 },
      { over: 200000, upTo: 345000, base: 250, per: 5000, amount: 90 },
      { over: 345000, upTo: 500000, base: 2950 },
      { over: 500000, upTo: 540000, base: 2950, per: 5000, amount: 50 },
      { over: 540000, upTo: null, base: 3400 },
    ],
  ],
  // Table E.
  pctCreditTiers: [
    [15000, '75'], [15500, '70'], [16000, '65'], [16500, '60'], [17000, '55'], [17500, '50'],
    [18000, '45'], [18500, '40'], [20000, '35'], [20500, '30'], [21000, '25'], [21500, '20'],
    [25000, '15'], [25500, '14'], [26000, '13'], [26500, '12'], [27000, '11'], [48000, '10'],
    [48500, '9'], [49000, '8'], [49500, '7'], [50000, '6'], [50500, '5'], [51000, '4'],
    [51500, '3'], [52000, '2'], [52500, '1'], [null, '0'],
  ],
};

const married_a = {
  AL: {
    byStatus: {
      joint: {
        deduction: alJointDeduction,
        brackets: [
          { upTo: 1000, pct: '2' },
          { upTo: 6000, pct: '4' },
          { upTo: null, pct: '5' },
        ],
      },
      head: { deduction: alHeadDeduction },
      separate: { deduction: alSeparateDeduction },
    },
    // Statutory amounts, not indexed, no change enacted for 2027: same as 2026.
    byStatus2027: null,
    notes: 'Married couples filing jointly get an $8,500 standard deduction (shrinking to $5,000 between $26,000 and $35,500 of income), a $3,000 personal exemption and brackets twice as wide (2% on the first $1,000, 4% on the next $5,000, 5% above $6,000); heads of family get a $5,200 standard deduction (down to $2,500), a $3,000 exemption plus a dependent exemption ($1,000 up to $50,000 of income, $500 to $100,000, $300 above) and the single brackets; married filing separately gets $4,250 (down to $2,500 from $17,750), $1,500 and the single brackets. The whole federal income tax for the same filing status is deductible with no cap for any status; a couple filing jointly federally but separately in Alabama must split the joint federal tax by each spouse\'s share of federal AGI (not modelled: separate assumes separate federal returns too). Leaves out: the federal child tax credit is not netted out of the federal tax deducted for head of family unless the federal tax passed in includes it; the 2026 Form 40 booklet is not out, so the chart is from the January 2026 withholding booklet (identical to the 2025 Form 40 chart).',
    sources: [
      ['ALDOR: Withholding Tax Tables and Instructions for Employers (revised January 2026), formula and standard deduction schedule', 'https://www.revenue.alabama.gov/wp-content/uploads/2026/01/whbooklet_0126.pdf'],
      ['ALDOR: 2025 Form 40 standard deduction chart', 'https://www.revenue.alabama.gov/wp-content/uploads/2026/01/25stddeduction40.pdf'],
      ['ALDOR: 2025 Form 40 booklet (filing status, personal and dependent exemptions, joint federal / separate Alabama returns)', 'https://www.revenue.alabama.gov/wp-content/uploads/2026/01/25f40bk.pdf'],
      ['IRS: Rev. Proc. 2025-32 (2026 federal brackets used for the checks)', 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '3038.00', federalTax: '4640.00', how: 'Federal (joint): 75,000 - 32,200 = 42,800; 10% x 24,800 = 2,480 + 12% x 18,000 = 2,160 -> 4,640. AL deduction 5,000 (gross >= 35,500) + 3,000 exemption + 4,640 = 12,640. Taxable 62,360. Tax 2% x 1,000 = 20 + 4% x 5,000 = 200 + 5% x 56,360 = 2,818 -> 3,038.00.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '6253.00', federalTax: '15340.00', how: 'Federal: 117,800 taxable; 11,600 + 22% x 17,000 = 3,740 -> 15,340. AL deduction 5,000 + 3,000 + 15,340 = 23,340. Taxable 126,660. Tax 20 + 200 + 5% x 120,660 = 6,033 -> 6,253.00.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '3122.60', federalTax: '5748.00', how: 'Federal (head, no child credit): 75,000 - 24,150 = 50,850; 1,770 + 12% x 33,150 = 3,978 -> 5,748. AL deduction 2,500 + 3,000 + 500 dependent (AGI 50,001-100,000) + 5,748 = 11,748. Taxable 63,252. Tax 10 + 100 + 5% x 60,252 = 3,012.60 -> 3,122.60.' },
      { status: 'head', year: '2026', gross: 40000, stateIncomeTax: '1555.75', federalTax: '1585.00', how: 'Federal: 15,850 x 10% = 1,585. AL deduction 2,500 + 3,000 + 1,000 dependent (AGI <= 50,000) + 1,585 = 8,085. Taxable 31,915. Tax 10 + 100 + 5% x 28,915 = 1,445.75 -> 1,555.75.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3126.50', federalTax: '7670.00', how: 'Federal (separate, same brackets as single to $384,350): 58,900 taxable -> 7,670. AL deduction 2,500 (gross >= 17,750) + 1,500 + 7,670 = 11,670. Taxable 63,330. Tax 10 + 100 + 5% x 60,330 = 3,016.50 -> 3,126.50 (same as single).' },
    ],
  },

  AR: {
    byStatus: {
      joint: {
        deduction: 4940,
        lowTable: { maxGross: 27500, rows: arJointLow },
        credits: arJointCredits,
      },
      head: {
        lowTable: { maxGross: 25300, rows: arHeadLow },
        credits: arHeadCredits,
      },
      // Married filing separately on different returns (status 5): standard deduction
      // $2,470, one $29 credit, undoubled additional credit - as single - but married couples
      // must file jointly to use the low-income tables.
      separate: { lowTable: null },
    },
    byStatus2027: null,
    notes: 'Arkansas uses one rate table for every filing status. A joint return deducts $4,940 and takes two $29 personal credits and a doubled additional credit for net income up to $27,600; heads of household deduct $2,470 and take three $29 credits (the filer, the head-of-household credit and the dependent); married filing separately is taxed like a single filer but cannot use the low-income tables, which only married couples filing jointly may use. Couples can also file separately on the same return (status 4), each spouse taxed on their own income, which can be cheaper when both work; this needs each spouse\'s wages and is not modelled. Leaves out: the low-income tables and additional-credit table are the 2025 ones (the 2026 return tables are not out; the 2026 withholding formula keeps the $2,470 standard deduction and $29 credit); the joint and head tables are the ones for one or no dependents. Interpretation: the joint low-income table runs to $29,000 of AGI, but because using it makes net income equal AGI (no deduction on line 27), from $27,501 it loses the doubled additional credit and the standard deduction route is cheaper by up to about $114; since the filer selects the table on line 27, the rule uses the low-income table only to $27,500 (if the table were compulsory to $29,000, tax between $27,501 and $29,000 would be higher).',
    sources: [
      ['DFA: 2025 AR1000F/AR1000NR instructions (standard deduction by filing status, personal tax credits, filing statuses)', 'https://www.dfa.arkansas.gov/wp-content/uploads/2025_AR1000F_and_AR1000NR_Instructions.pdf'],
      ['DFA: 2025 tax tables (low income tables by filing status, regular table)', 'https://www.dfa.arkansas.gov/wp-content/uploads/2025_TaxTables.pdf'],
      ['DFA: 2025 additional tax credit for qualified individuals worksheet (doubled for filing status 2)', 'https://www.dfa.arkansas.gov/wp-content/uploads/2025_Final_AdditionalTaxCreditforQualifiedIndividuals_FI.pdf'],
      ['DFA: Withholding tax formula, effective 1 January 2026', 'https://www.dfa.arkansas.gov/wp-content/uploads/Withholding-Tax-Formula.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2167.06', how: 'Net 75,000 - 4,940 = 70,060 (<= 94,700). 2% x 5,600 = 112.00 + 3% x 4,800 = 144.00 + 3.4% x 10,400 = 353.60 + 3.7% x (70,060 - 26,399 = 43,661) = 1,615.46 -> 2,225.06. Less 2 x $29 = 58 (net over 27,600, no additional credit) -> 2,167.06.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5229.32', how: 'Net 145,060 > 94,700: 2% x 4,700 = 94.00 + 3.7% x 140,360 = 5,193.32 -> 5,287.32; bracket adjustment 0 (net over 97,600). Less 58 -> 5,229.32.' },
      { status: 'joint', year: '2026', gross: 27000, stateIncomeTax: '188.00', how: 'Low-income table, married filing joint with one or no dependents: AGI 26,901-27,000 -> 316. Credits: 2 x $29 = 58 + additional credit on net income = AGI 27,000 (26,901-27,000 -> $35) doubled = 70 -> 128. Tax 188.00.' },
      { status: 'joint', year: '2026', gross: 28000, stateIncomeTax: '318.07', how: 'Above $27,500 the standard deduction route is used (cheaper than the low-income table, which would give 420 - 58 = 362): net 28,000 - 4,940 = 23,060; 112.00 + 144.00 + 3.4% x (23,060 - 15,999 = 7,061) = 240.07 -> 496.07; credits 58 + doubled additional credit 120 (net <= 26,500) = 178 -> 318.07.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2229.45', how: 'Net 75,000 - 2,470 = 72,530. 112.00 + 144.00 + 353.60 + 3.7% x 46,131 = 1,706.85 -> 2,316.45. Less 3 x $29 = 87 -> 2,229.45.' },
      { status: 'head', year: '2026', gross: 22000, stateIncomeTax: '24.00', how: 'Low-income table, head of household with 1 or no dependents: AGI 21,901-22,000 -> 171. Credits 87 + additional credit 60 (net = AGI <= 26,500) = 147. Tax 24.00.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2287.45', how: 'Same as single: net 72,530 -> 2,316.45, less $29 -> 2,287.45.' },
      { status: 'separate', year: '2026', gross: 15000, stateIncomeTax: '62.93', how: 'No low-income table for married filing separately: net 12,530; 2% x 5,600 = 112.00 + 3% x (12,530 - 11,199 = 1,331) = 39.93 -> 151.93; credits 29 + 60 additional = 89 -> 62.93. (Single uses the low-income table: 61 - 89 -> 0.)' },
    ],
  },

  AZ: {
    byStatus: {
      joint: { deduction: 32200 },
      // Dependent tax credit: $100 for a dependent under 17, reduced by 5% for each $1,000
      // (or part) of federal AGI over $200,000, none over $219,000 (Form 140 Tables III and V).
      head: {
        deduction: 24150,
        credits: [[200000, 100], ...stepDown(201000, 95, 1000, 5, 18), [null, 0]],
      },
      separate: {},
    },
    byStatus2027: null,
    notes: 'Arizona taxes every filing status at a flat 2.5%; only the standard deduction differs, matching the federal one: for 2025 it was $31,500 joint, $23,625 head of household and $15,750 separate, and these pages assume the inflation-adjusted 2026 amounts equal the federal $32,200, $24,150 and $16,100, which the Department of Revenue has not yet published. Head of household includes the $100 dependent tax credit for one dependent under 17 ($25 if 17 or older), phased out above $200,000 of federal AGI. Spouses may file separately in Arizona even after a joint federal return, but as a community property state each separate return reports half of the couple\'s community income (wages earned during the marriage), so a separate return here should be given half the household wages.',
    sources: [
      ['ADOR: 2025 Form 140 instructions (standard deduction by filing status, dependent tax credit Tables I-V, filing status)', 'https://azdor.gov/sites/default/files/document/FORMS_INDIVIDUAL_2025_140i.pdf'],
      ['ADOR: 2026 estimated tax booklet (140ES)', 'https://azdor.gov/sites/default/files/document/FORMS_INDIVIDUAL_2026_140ESBooklet.pdf'],
      ['Arizona Revised Statutes 43-1041 (standard deduction by status, inflation adjustment)', 'https://www.azleg.gov/ars/43/01041.htm'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1070.00', how: '(75,000 - 32,200) x 2.5% = 42,800 x 2.5% = 1,070.00.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '2945.00', how: '117,800 x 2.5% = 2,945.00.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '1171.25', how: '(75,000 - 24,150) x 2.5% = 50,850 x 2.5% = 1,271.25, less $100 dependent tax credit -> 1,171.25.' },
      { status: 'head', year: '2026', gross: 210500, stateIncomeTax: '4613.75', how: '(210,500 - 24,150) x 2.5% = 186,350 x 2.5% = 4,658.75; AGI over 200,000 by 10,500 -> Table V .45 -> credit $100 x .45 = 45 -> 4,613.75.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '1472.50', how: '(75,000 - 16,100) x 2.5% = 1,472.50 (same as single).' },
    ],
  },

  CA: {
    byStatus: {
      // Schedule Y. The 1% Behavioral (Mental) Health Services Tax starts at $1,000,000 of
      // taxable income for every filing status, so 13.3% begins there.
      joint: {
        deduction: 11800,
        credits: 316,
        brackets: [
          { upTo: 22912, pct: '1' },
          { upTo: 54314, pct: '2' },
          { upTo: 85722, pct: '4' },
          { upTo: 118996, pct: '6' },
          { upTo: 150394, pct: '8' },
          { upTo: 768218, pct: '9.3' },
          { upTo: 921854, pct: '10.3' },
          { upTo: 1000000, pct: '11.3' },
          { upTo: 1536426, pct: '12.3' },
          { upTo: null, pct: '13.3' },
        ],
      },
      // Schedule Z. Exemption credit: $158 personal + $491 for one dependent.
      head: {
        deduction: 11800,
        credits: 649,
        brackets: [
          { upTo: 22927, pct: '1' },
          { upTo: 54316, pct: '2' },
          { upTo: 70018, pct: '4' },
          { upTo: 86654, pct: '6' },
          { upTo: 102356, pct: '8' },
          { upTo: 522385, pct: '9.3' },
          { upTo: 626864, pct: '10.3' },
          { upTo: 1000000, pct: '11.3' },
          { upTo: 1044771, pct: '12.3' },
          { upTo: null, pct: '13.3' },
        ],
      },
      separate: {},
    },
    // The site's 2027 rule carries the 2026 income tax figures (2027 indexing not out), so
    // the 2026 overrides apply unchanged.
    byStatus2027: null,
    notes: 'California\'s joint brackets are exactly twice the single ones, with an $11,800 standard deduction and a $316 exemption credit (two people); heads of household use their own schedule with the $11,800 deduction, the $158 personal credit and a $491 dependent credit; married filing separately is taxed like single. The 1% tax on taxable income over $1 million applies at $1 million for every status. Couples must generally use the same filing status as on their federal return, and as a community property state each separate return reports half of the community wages. Leaves out: the exemption credit phase-out above federal AGI of $252,203 single/separate, $504,411 joint and $378,310 head of household (2025 thresholds; 2026 not yet published).',
    sources: [
      ['FTB: 2026 indexing (rate schedules X, Y, Z; standard deductions; exemption credits)', 'https://www.ftb.ca.gov/about-ftb/newsroom/tax-news/2026/10.html'],
      ['FTB: 2025 Form 540 booklet (filing status, Behavioral Health Services Tax over $1,000,000, exemption credit AGI limits)', 'https://www.ftb.ca.gov/forms/2025/2025-540-booklet.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '896.60', how: 'Taxable 75,000 - 11,800 = 63,200. Schedule Y: 857.16 + 4% x (63,200 - 54,314 = 8,886) = 355.44 -> 1,212.60. Less 316 -> 896.60.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5330.24', how: 'Taxable 138,200. Schedule Y: 4,109.92 + 8% x (138,200 - 118,996 = 19,204) = 1,536.32 -> 5,646.24. Less 316 -> 5,330.24.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '563.41', how: 'Taxable 63,200. Schedule Z: 857.05 + 4% x (63,200 - 54,316 = 8,884) = 355.36 -> 1,212.41. Less 158 + 491 = 649 -> 563.41.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2665.12', how: 'Taxable 69,100. Schedule X: 2,054.96 + 8% x 9,602 = 768.16 -> 2,823.12. Less 158 -> 2,665.12 (same as single).' },
    ],
  },

  CO: {
    byStatus: {
      joint: { deduction: 32200 },
      head: { deduction: 24150 },
      separate: {},
    },
    // 2027 federal standard deductions (Rev. Proc. 2026-35): joint $33,200, head $24,925,
    // separate $16,600 (= the single rule2027).
    byStatus2027: {
      joint: { deduction: 33200 },
      head: { deduction: 24925 },
      separate: {},
    },
    notes: 'Colorado taxes federal taxable income at a flat 4.4% for every filing status, so the only difference is the federal standard deduction ($32,200 joint, $24,150 head of household, $16,100 separate for 2026; $33,200, $24,925 and $16,600 for 2027). Colorado filing status must match the federal one: couples who file jointly federally must file jointly in Colorado, and separate federal filers must file separately.',
    sources: [
      ['Colorado DOR: Individual Income Tax Guide (filing status same as federal)', 'https://tax.colorado.gov/individual-income-tax-guide'],
      ['IRS: Rev. Proc. 2025-32 (2026 standard deductions)', 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf'],
      ['IRS: Rev. Proc. 2026-35 (2027 standard deductions)', 'https://www.irs.gov/pub/irs-drop/rp-26-35.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1883.20', how: '(75,000 - 32,200) x 4.4% = 42,800 x 4.4% = 1,883.20.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5183.20', how: '117,800 x 4.4% = 5,183.20.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2237.40', how: '(75,000 - 24,150) x 4.4% = 50,850 x 4.4% = 2,237.40.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2591.60', how: '58,900 x 4.4% = 2,591.60 (same as single).' },
      { status: 'joint', year: '2027', gross: 75000, stateIncomeTax: '1839.20', how: '(75,000 - 33,200) x 4.4% = 41,800 x 4.4% = 1,839.20.' },
    ],
  },

  CT: {
    byStatus: {
      joint: ctJoint,
      head: ctHead,
      separate: ctSeparate,
    },
    // Tables are fixed in law and unchanged for 2027 (rule2027 differs only in payroll).
    byStatus2027: null,
    notes: 'Connecticut has separate tables for every filing status: joint filers get a $24,000 exemption (gone above $71,000), brackets twice as wide as single, and the 2% phase-out, recapture and personal credit tables at roughly double the single incomes; heads of household get a $19,000 exemption (gone above $56,000) and brackets 1.6 times the single ones; married filing separately gets a $12,000 exemption (gone above $35,000), the single brackets and recapture, and its own phase-out and credit tables at half the joint incomes. Filing status must generally match the federal one.',
    sources: [
      ['DRS: 2026 Form CT-1040ES (Tables A to E by filing status)', 'https://portal.ct.gov/-/media/drs/forms/2025/income/ct1040es-flat0126.pdf'],
      ['DRS: 2025 Form CT-1040 instructions (filing status must generally match federal)', 'https://portal.ct.gov/-/media/drs/forms/2025/income/2025-ct-1040-instructions_1225.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2587.50', how: 'Table A: AGI over 71,000 -> 0. Table B: 400 + 4.5% x 55,000 = 2,875. Table C: AGI <= 100,500 -> 0. D: 0. E: 52,000-96,000 -> .10, credit 287.50. Tax 2,587.50.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '7250.00', how: 'Taxable 150,000. Table B: 4,000 + 5.5% x 50,000 = 6,750. Table C: over 145,500 -> 500. D: <= 210,000 -> 0. E: .00. Tax 7,250.00.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2737.00', how: 'Table A: over 56,000 -> 0. Table B: 320 + 4.5% x 59,000 = 2,975. C: <= 78,500 -> 0. D 0. E: 74,500-75,000 -> .08, credit 238. Tax 2,737.00.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3625.00', how: 'Table A: over 35,000 -> 0. Table B (single/separate): 2,000 + 5.5% x 25,000 = 3,375. Table C (separate): over 72,750 -> 250. D: <= 105,000 -> 0. E: over 52,500 -> .00. Tax 3,625.00.' },
    ],
  },

  DE: {
    byStatus: {
      // Filing status 2 (joint): standard deduction $6,500, personal credits 2 x $110.
      joint: { deduction: 6500, credits: 220 },
      // Filing status 5 (head of household): $3,250, credits for the filer and one dependent.
      head: { credits: 220 },
      // Filing status 3 (separate returns): $3,250 and $110, as single.
      separate: {},
    },
    byStatus2027: null,
    notes: 'Delaware uses one rate table for every filing status. A joint return (status 2) deducts $6,500 and takes $220 in personal credits; head of household deducts $3,250 and takes $110 for the filer and $110 per dependent; married filing separately (status 3) is taxed like single. Married couples may instead file a combined separate return (status 4) on one form, each spouse taxed on their own income with $3,250 and $110 each; the Division of Revenue notes this is generally cheaper when both spouses have more than $9,400 of income, so the joint figure here is right for one-earner couples and an upper bound for two-earner couples.',
    needs: {
      joint: 'Optional (needs each spouse\'s wages, not modelled): combined separate return (status 4). Tax = singleTax(wages of spouse A) + singleTax(wages of spouse B), each with the single rule ($3,250 deduction, $110 credit, same brackets), floored at 0 per spouse; a couple would choose the lower of this and the joint figure.',
    },
    sources: [
      ['Division of Revenue: 2025 PIT-RES instructions (filing statuses 1-5, standard deduction by status, personal credits)', 'https://revenuefiles.delaware.gov/2025/PITForms_Instructions/Instructions/PIT-RES_Instructions_2025-01.pdf'],
      ['Delaware Code: Title 30, §§ 1108 and 1110 (standard deduction, personal credit)', 'https://delcode.delaware.gov/title30/c011/sc02/index.html'],
      ['Delaware Code: Title 30, § 1102 (rates)', 'https://delcode.delaware.gov/title30/c011/sc01/index.html'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '3284.50', how: 'Taxable 75,000 - 6,500 = 68,500. 0 + 2.2% x 3,000 = 66 + 3.9% x 5,000 = 195 + 4.8% x 10,000 = 480 + 5.2% x 5,000 = 260 + 5.55% x 35,000 = 1,942.50 + 6.6% x 8,500 = 561 -> 3,504.50. Less 220 -> 3,284.50.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '8234.50', how: 'Taxable 143,500. 2,943.50 + 6.6% x 83,500 = 5,511 -> 8,454.50. Less 220 -> 8,234.50.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '3499.00', how: 'Taxable 71,750. 2,943.50 + 6.6% x 11,750 = 775.50 -> 3,719.00. Less 220 -> 3,499.00.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3609.00', how: 'Taxable 71,750 -> 3,719.00, less 110 -> 3,609.00 (same as single).' },
    ],
  },
};
Object.assign(marriedAll, married_a);
}

// Batch B
{
const married_b = {
  DC: {
    byStatus: {
      joint: { deduction: 30000 },
      head: { deduction: 22500 },
      separate: {},
    },
    byStatus2027: null,
    notes: 'DC uses one rate table for every filing status; only the standard deduction changes, $30,000 for a joint return and $22,500 for head of household in 2026 (set by the FY2027 Budget Support Act, Act 26-0418), with no personal exemption. Married couples may instead file separately on one combined return, each spouse taxed on their own income through the full rate table with the $30,000 joint deduction shared; that usually lowers the tax for two earners, but it needs each spouse\'s wages, so the joint return is modeled.',
    sources: [
      ['DC OTR: Notice of Oct. 1, 2026, tax changes (2026 standard deduction by filing status)', 'https://otr.cfo.dc.gov/release/notice-oct-1-2026-tax-changes'],
      ['DC OTR: DC individual and fiduciary income tax rates', 'https://otr.cfo.dc.gov/page/dc-individual-and-fiduciary-income-tax-rates'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2525.00', how: 'taxable 45,000: $2,200 + 6.5% x 5,000' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '8600.00', how: 'taxable 120,000: $3,500 + 8.5% x 60,000' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '3012.50', how: 'taxable 52,500: $2,200 + 6.5% x 12,500' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3500.00', how: 'taxable 60,000: $400 + 6% x 30,000 + 6.5% x 20,000' },
    ],
  },

  GA: {
    byStatus: {
      // Joint standard deduction $30,000.
      joint: { deduction: 30000 },
      // $15,000 standard deduction plus one $5,000 dependent deduction.
      head: { deduction: 20000 },
      separate: {},
    },
    byStatus2027: null,
    notes: 'Georgia taxes every status at the same flat 4.99% for 2026; HB 463 sets the standard deduction at $30,000 for a joint return and $15,000 for single, head of household and married filing separately, and raises the deduction for each dependent from $4,000 to $5,000 (so head of household with one dependent deducts $20,000). Married couples generally file Georgia on the same status as their federal return.',
    sources: [
      ['Georgia DOR: Employer\'s Tax Guide 2026 (What\'s new; Table E standard deduction and dependent allowance)', 'https://dor.georgia.gov/document/document/2026-employers-tax-guide-updated-september-2026/download'],
      ['Georgia DOR: Important tax updates', 'https://dor.georgia.gov/taxes/important-tax-updates'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2245.50', how: '(75,000 - 30,000) x 4.99%' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5988.00', how: '(150,000 - 30,000) x 4.99%' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2744.50', how: '(75,000 - 15,000 - 5,000) x 4.99%' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2994.00', how: '(75,000 - 15,000) x 4.99%' },
    ],
  },

  HI: {
    byStatus: {
      // $16,000 standard deduction + 2 x $1,144 exemptions; Act 46 joint schedule (2025-2026).
      joint: {
        deduction: 18288,
        brackets: [
          { upTo: 19200, pct: '1.4', base: 0 },
          { upTo: 28800, pct: '3.2', base: 269 },
          { upTo: 38400, pct: '5.5', base: 576 },
          { upTo: 48000, pct: '6.4', base: 1104 },
          { upTo: 72000, pct: '6.8', base: 1718 },
          { upTo: 96000, pct: '7.2', base: 3350 },
          { upTo: 250000, pct: '7.6', base: 5078 },
          { upTo: 350000, pct: '7.9', base: 16782 },
          { upTo: 450000, pct: '8.25', base: 24682 },
          { upTo: 550000, pct: '9', base: 32932 },
          { upTo: 650000, pct: '10', base: 41932 },
          { upTo: null, pct: '11', base: 51932 },
        ],
      },
      // $12,000 standard deduction + 2 x $1,144 exemptions (filer and dependent); head schedule.
      head: {
        deduction: 14288,
        brackets: [
          { upTo: 14400, pct: '1.4', base: 0 },
          { upTo: 21600, pct: '3.2', base: 202 },
          { upTo: 28800, pct: '5.5', base: 432 },
          { upTo: 36000, pct: '6.4', base: 828 },
          { upTo: 54000, pct: '6.8', base: 1289 },
          { upTo: 72000, pct: '7.2', base: 2513 },
          { upTo: 187500, pct: '7.6', base: 3809 },
          { upTo: 262500, pct: '7.9', base: 12587 },
          { upTo: 337500, pct: '8.25', base: 18512 },
          { upTo: 412500, pct: '9', base: 24699 },
          { upTo: 487500, pct: '10', base: 31449 },
          { upTo: null, pct: '11', base: 38949 },
        ],
      },
      // Single schedule, $8,000 + one $1,144 exemption: same as single.
      separate: {},
    },
    // Act 24 (SB 3125 CD2, 2026) schedules for tax years 2027-2028; deductions unchanged.
    byStatus2027: {
      joint: {
        deduction: 18288,
        brackets: [
          { upTo: 28800, pct: '1.4', base: 0 },
          { upTo: 38400, pct: '2.5', base: 403 },
          { upTo: 48000, pct: '5', base: 643 },
          { upTo: 72000, pct: '6.4', base: 1123 },
          { upTo: 96000, pct: '6.8', base: 2659 },
          { upTo: 250000, pct: '7.2', base: 4291 },
          { upTo: 350000, pct: '7.6', base: 15379 },
          { upTo: 450000, pct: '8.25', base: 22979 },
          { upTo: 550000, pct: '9', base: 31229 },
          { upTo: 650000, pct: '10', base: 40229 },
          { upTo: 1000000, pct: '11', base: 50229 },
          { upTo: null, pct: '13', base: 88729 },
        ],
      },
      head: {
        deduction: 14288,
        brackets: [
          { upTo: 21600, pct: '1.4', base: 0 },
          { upTo: 28800, pct: '2.5', base: 302 },
          { upTo: 36000, pct: '5', base: 482 },
          { upTo: 54000, pct: '6.4', base: 842 },
          { upTo: 72000, pct: '6.8', base: 1994 },
          { upTo: 187500, pct: '7.2', base: 3218 },
          { upTo: 262500, pct: '7.6', base: 11534 },
          { upTo: 337500, pct: '8.25', base: 17234 },
          { upTo: 412500, pct: '9', base: 23422 },
          { upTo: 487500, pct: '10', base: 30172 },
          { upTo: 750000, pct: '11', base: 37672 },
          { upTo: null, pct: '13', base: 66547 },
        ],
      },
      separate: {},
    },
    notes: 'Hawaii has separate rate schedules for joint returns (brackets twice the single ones) and heads of household (one and a half times), while married filing separately uses the single schedule; for 2026 the standard deduction is $16,000 joint, $12,000 head of household and $8,000 single or separate (Act 46 of 2024), plus a $1,144 exemption per person. For 2027, Act 24 of 2026 cuts the second and third brackets to 2.5% and 5% and adds a 13% top rate above $1,000,000 joint, $750,000 head of household and $500,000 single or separate.',
    sources: [
      ['Hawaii Department of Taxation: Announcement 2024-03 (Act 46 standard deductions and 2025-2029 schedules by filing status)', 'https://files.hawaii.gov/tax/news/announce/ann24-03.pdf'],
      ['Hawaii Department of Taxation: Announcement 2026-06 (Act 24 bracket changes)', 'https://files.hawaii.gov/tax/news/announce/ann26-06.pdf'],
      ['Hawaii Legislature: SB 3125 SD1 HD1 CD2 (Act 24, 2026), section 235-51 schedules after Dec. 31, 2026', 'https://data.capitol.hawaii.gov/sessions/session2026/bills/SB3125_CD2_.HTM'],
      ['Hawaii Department of Taxation: 2025 Form N-11 instructions ($1,144 personal exemption)', 'https://files.hawaii.gov/tax/forms/2025/n11ins.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2310.42', how: 'taxable 56,712: $1,718 + 6.8% x 8,712' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '7792.11', how: 'taxable 131,712: $5,078 + 7.6% x 35,712' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2996.26', how: 'taxable 60,712: $2,513 + 7.2% x 6,712' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3896.06', how: 'taxable 65,856: $2,539 + 7.6% x 17,856 (single schedule)' },
      { status: 'joint', year: '2027', gross: 75000, stateIncomeTax: '1680.57', how: 'taxable 56,712: $1,123 + 6.4% x 8,712 (Act 24 joint schedule)' },
      { status: 'head', year: '2027', gross: 75000, stateIncomeTax: '2450.42', how: 'taxable 60,712: $1,994 + 6.8% x 6,712 (Act 24 head schedule)' },
    ],
  },

  IA: {
    byStatus: {
      // Federal joint standard deduction; two $40 personal credits.
      joint: { deduction: 32200, credits: 80 },
      // Federal head-of-household standard deduction; Iowa gives head of household two $40
      // personal credits, plus a $40 dependent credit.
      head: { deduction: 24150, credits: 120 },
      separate: {},
    },
    byStatus2027: {
      joint: { deduction: 33200, credits: 80 },
      head: { deduction: 24925, credits: 120 },
      separate: {},
    },
    notes: 'Iowa starts from federal taxable income, so each status gets its federal standard deduction ($32,200 joint, $24,150 head of household, $16,100 separate for 2026; $33,200, $24,925 and $16,600 for 2027), then applies the same flat 3.8%. The $40 personal credit counts twice on a joint return and, unusually, twice for head of household, plus $40 per dependent; married filing separately filers must claim the same dependents as on their federal return.',
    sources: [
      ['Iowa Department of Revenue: IA 1040 instructions, exemption credits', 'https://revenue.iowa.gov/taxes/tax-guidance/individual-income-tax/1040-expanded-instructions/exemption-credits'],
      ['Iowa Department of Revenue: IA 1040 instructions, conformity with the IRC (federal taxable income starting point)', 'https://revenue.iowa.gov/taxes/tax-guidance/individual-income-tax/1040-expanded-instructions/conformity-irc'],
      ['IRS: 2026 inflation adjustments (standard deduction by filing status)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
      ['IRS: 2027 inflation adjustments (Rev. Proc. 2026-35, standard deduction by filing status)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1546.40', how: '(75,000 - 32,200) x 3.8% - $80' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '4396.40', how: '(150,000 - 32,200) x 3.8% - $80' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '1812.30', how: '(75,000 - 24,150) x 3.8% - $120 (2 personal + 1 dependent credit)' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2198.20', how: '(75,000 - 16,100) x 3.8% - $40' },
      { status: 'joint', year: '2027', gross: 75000, stateIncomeTax: '1508.40', how: '(75,000 - 33,200) x 3.8% - $80' },
      { status: 'head', year: '2027', gross: 75000, stateIncomeTax: '1782.85', how: '(75,000 - 24,925) x 3.8% - $120' },
    ],
  },

  ID: {
    byStatus: {
      // Federal joint standard deduction; 0% on the first $9,622; $10 PBF tax per return.
      joint: { deduction: 32200, brackets: [{ upTo: 9622, pct: '0', add: 10 }, { upTo: null, pct: '5.3' }] },
      // Idaho treats a head-of-household return as a joint return for the rate schedule.
      head: { deduction: 24150, brackets: [{ upTo: 9622, pct: '0', add: 10 }, { upTo: null, pct: '5.3' }] },
      separate: {},
    },
    byStatus2027: null,
    notes: 'Idaho uses the federal standard deduction for each status ($32,200 joint, $24,150 head of household, $16,100 separate for 2026) and taxes joint returns, heads of household and surviving spouses on the married schedule, where the 0% band is twice as wide ($9,622) before the flat 5.3%; married filing separately uses the single schedule. The $10 Permanent Building Fund tax is charged once per return. The zero-rate bands are the latest published (2025 Form 40), since Idaho has not yet published its 2026 schedule.',
    sources: [
      ['Idaho Code 63-3024 (head of household and surviving spouse returns treated as joint returns)', 'https://legislature.idaho.gov/statutesrules/idstat/title63/t63ch30/sect63-3024/'],
      ['Idaho State Tax Commission: 2025 Form 40 instructions (tax worksheet by filing status, PBF tax)', 'https://tax.idaho.gov/document-mngr/forms_EIN00046'],
      ['Idaho State Tax Commission: Individual income tax rate schedule', 'https://tax.idaho.gov/taxes/income-tax/individual-income/individual-income-tax-rate-schedule/'],
      ['IRS: 2026 inflation adjustments (standard deduction by filing status)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1768.43', how: '(75,000 - 32,200 - 9,622) x 5.3% + $10 PBF' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5743.43', how: '(150,000 - 32,200 - 9,622) x 5.3% + $10 PBF' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2195.08', how: '(75,000 - 24,150 - 9,622) x 5.3% + $10 PBF' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2876.72', how: '(75,000 - 16,100 - 4,811) x 5.3% + $10 PBF' },
    ],
  },

  IL: {
    byStatus: {
      // Two $2,925 exemptions; lost when federal AGI exceeds $500,000 on a joint return.
      joint: { deduction: [[500000, 5850], [null, 0]] },
      // Filer plus one dependent; the $250,000 limit applies to all non-joint returns.
      head: { deduction: [[250000, 5850], [null, 0]] },
      separate: {},
    },
    byStatus2027: null,
    notes: 'Illinois taxes every status at the same flat 4.95%; the only difference is the $2,925 exemption per person for 2026 (two on a joint return, and the filer plus each dependent for head of household), which is lost entirely once federal AGI passes $500,000 on a joint return or $250,000 on any other return. Married filing separately is taxed like single.',
    sources: [
      ['Illinois Department of Revenue: Exemption allowance (amounts and AGI limits)', 'https://tax.illinois.gov/questionsandanswers/answer.851.html'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '3422.93', how: '(75,000 - 5,850) x 4.95%' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '7135.43', how: '(150,000 - 5,850) x 4.95%' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '3422.93', how: '(75,000 - 2 x 2,925) x 4.95%' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3567.71', how: '(75,000 - 2,925) x 4.95%' },
    ],
  },

  IN: {
    byStatus: {
      // $1,000 for each spouse.
      joint: { deduction: 2000 },
      // $1,000 filer + $1,000 dependent + $1,500 additional exemption for a dependent child.
      head: { deduction: 3500 },
      separate: {},
    },
    // The 2026 overrides apply unchanged over rule2027 (exemptions are fixed in statute).
    byStatus2027: null,
    notes: 'Indiana taxes every status at the same flat rate (2.95% for 2026, 2.9% for 2027) after $1,000 per person: $2,000 on a joint return, and for a single parent $1,000 each for the filer and the child plus a $1,500 additional exemption for a dependent child under 19 or a full-time student under 24 ($3,500; $2,000 if the dependent is not such a child, $5,000 in the first year a child qualifies). Indiana has no head-of-household status, so those filers file as single, and married couples must use the same joint or separate status as on their federal return; county tax applies to the same taxable income.',
    sources: [
      ['Indiana DOR: 2025 IT-40 booklet (Schedule 3 exemptions, Schedule IN-DEP additional dependent exemption, married filing requirements)', 'https://forms.in.gov/Download.aspx?id=16915'],
      ['Indiana DOR: Departmental Notice #1 (Oct. 1, 2026: exemptions and 2.95% rate)', 'https://www.in.gov/dor/files/dn01.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2153.50', how: '(75,000 - 2,000) x 2.95%, state tax only' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '4366.00', how: '(150,000 - 2,000) x 2.95%' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2109.25', how: '(75,000 - 1,000 - 1,000 - 1,500) x 2.95%' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2183.00', how: '(75,000 - 1,000) x 2.95%' },
    ],
  },
};
Object.assign(marriedAll, married_b);
}

// Batch C
{
const married_c = {
  KS: {
    byStatus: {
      // $8,240 standard deduction + $18,320 exemption allowance (two exemptions).
      joint: {
        deduction: 26560,
        brackets: [{ upTo: 46000, pct: '5.2' }, { upTo: null, pct: '5.58' }],
      },
      // $6,180 standard deduction + $9,160 exemption + $2,320 head-of-household exemption
      // + $2,320 for the one dependent. Single tax schedule.
      head: { deduction: 19980 },
      // $4,120 standard deduction + $9,160 exemption. Single tax schedule.
      separate: { deduction: 13280 },
    },
    byStatus2027: null,
    notes: 'Kansas filing status must match the federal one (a joint federal return means a joint Kansas return). Joint filers get an $8,240 standard deduction, an $18,320 exemption allowance and brackets twice as wide (5.2% up to $46,000); heads of household get a $6,180 standard deduction, the $9,160 exemption plus an extra $2,320 head-of-household exemption and $2,320 per dependent, on the single schedule; married filing separately gets a $4,120 standard deduction and the $9,160 exemption on the single schedule. These amounts are fixed in law, so 2027 is the same.',
    sources: [
      ['KDOR: 2026 K-40ES (standard deduction chart and tax computation schedules by status)', 'https://www.ksrevenue.gov/pdf/k-40es26.pdf'],
      ['KDOR: 2025 individual income tax booklet (filing status, exemption allowance $18,320 / $9,160, head of household and dependent exemptions $2,320)', 'https://www.ksrevenue.gov/pdf/ip25.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2528.15', how: 'Taxable 75,000 - 8,240 - 18,320 = 48,440. 5.2% x 46,000 = 2,392 + 5.58% x 2,440 = 136.15 -> 2,528.15.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '6713.15', how: 'Taxable 123,440. 2,392 + 5.58% x 77,440 = 4,321.15 -> 6,713.15.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2982.72', how: 'Taxable 75,000 - 6,180 - 9,160 - 2,320 - 2,320 = 55,020. 1,196 + 5.58% x 32,020 = 1,786.72 -> 2,982.72.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3356.58', how: 'Taxable 75,000 - 4,120 - 9,160 = 61,720. 1,196 + 5.58% x 38,720 = 2,160.58 -> 3,356.58.' },
    ],
  },

  KY: {
    byStatus: {
      // Filing Status 2, married filing separately on a combined return: each spouse
      // claims a $3,360 standard deduction (assumes each spouse has at least $3,360 of wages).
      joint: { deduction: 6720 },
      // Kentucky has no head-of-household status: federal heads of household file as Single
      // (Filing Status 1). No dependent exemption.
      head: {},
      // Filing Status 4: separate returns, one $3,360 deduction each, same flat rate.
      separate: {},
    },
    byStatus2027: {
      joint: { deduction: 6940 },
      head: {},
      separate: {},
    },
    needs: {
      joint: 'Modelled as Filing Status 2 (separately on a combined return), which needs each spouse\'s wages: tax = 3.5% x [max(0, wagesA - 3,360) + max(0, wagesB - 3,360)] (2027: 3,470). The deduction of 6,720 is exact only when each spouse earns at least $3,360; a one-earner couple gets max(0, wages - 3,360) x 3.5%, the same as Filing Status 3 (joint return, only one $3,360 deduction).',
    },
    notes: 'Kentucky lets a married couple file a joint return (one standard deduction for the couple), separately on one combined return (each spouse taxed on their own income with their own standard deduction, which the instructions say usually costs less), or on two separate returns; this models the combined return with both spouses working. Kentucky has no head-of-household status, so a federal head of household files as single, and there is no dependent exemption, only the low-income family size credit left out here.',
    sources: [
      ['Kentucky Department of Revenue: 2025 Form 740 instructions (Filing Status 1 to 4; "If filing a joint return, only one ... standard deduction is allowed")', 'https://revenue.ky.gov/Forms/740%20Packet%20Instructions.pdf'],
      ['Kentucky Department of Revenue: 2026 standard deduction', 'https://revenue.ky.gov/News/Pages/Kentucky-DOR-Announces-2026-Standard-Deduction.aspx'],
      ['Kentucky Department of Revenue: 2027 standard deduction', 'https://revenue.ky.gov/News/Pages/Kentucky-DOR-Announces-2027-Standard-Deduction.aspx'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2389.80', how: 'Combined return, both spouses working: 75,000 - 3,360 - 3,360 = 68,280. 3.5% x 68,280 = 2,389.80.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5014.80', how: '150,000 - 6,720 = 143,280. 3.5% x 143,280 = 5,014.80.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2507.40', how: 'Files as single: 75,000 - 3,360 = 71,640. 3.5% x 71,640 = 2,507.40.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2507.40', how: '75,000 - 3,360 = 71,640. 3.5% x 71,640 = 2,507.40.' },
    ],
  },

  LA: {
    byStatus: {
      joint: { deduction: 25676 },
      head: { deduction: 25676 },
      separate: {},
    },
    byStatus2027: null,
    notes: 'Since 2025 Louisiana has a flat 3% rate and a standard deduction that is 200% of the single amount for joint filers, heads of household and qualifying surviving spouses: $25,676 for 2026, against $12,838 for single and married filing separately. The extra $1,000 deduction for dependents was repealed, so a head of household gets nothing more for the child.',
    sources: [
      ['Louisiana Department of Revenue: Revenue Information Bulletin 26-019 (2026 standard deduction by filing status)', 'https://dam.ldr.la.gov/lawspolicies/RIB%2026-019.pdf'],
      ['Louisiana Department of Revenue: What is the standard deduction? (200% of the single amount for joint, head of household)', 'https://revenue.louisiana.gov/tax-education-and-faqs/faqs/income-tax-reform/what-is-the-standard-deduction/'],
      ['Louisiana Department of Revenue: Additional $1,000 deduction for dependents repealed', 'https://revenue.louisiana.gov/tax-education-and-faqs/faqs/income-tax-reform/can-i-still-claim-the-additional-1-000-deduction-for-the-blind-persons-65-and-dependents/'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1479.72', how: '75,000 - 25,676 = 49,324. 3% x 49,324 = 1,479.72.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '3729.72', how: '150,000 - 25,676 = 124,324. 3% x 124,324 = 3,729.72.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '1479.72', how: '75,000 - 25,676 = 49,324. 3% x 49,324 = 1,479.72.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '1864.86', how: '75,000 - 12,838 = 62,162. 3% x 62,162 = 1,864.86.' },
    ],
  },

  MA: {
    byStatus: {
      // $8,800 personal exemption; each spouse deducts up to $2,000 of their own FICA
      // (Form 1 lines 11a and 11b), modelled as up to $4,000 of the couple's FICA.
      joint: { deduction: 8800, ficaDeduction: 4000 },
      // $6,800 head-of-household exemption + $1,000 dependent exemption.
      head: { deduction: 7800 },
      // $4,400 exemption, $2,000 FICA cap: same as single.
      separate: {},
    },
    byStatus2027: null,
    needs: {
      joint: 'The FICA deduction is per spouse: min(2,000, 7.65% x wagesA) + min(2,000, 7.65% x wagesB). The schema gives min(4,000, 7.65% x combined wages), which is exact when each spouse earns at least $26,144 (7.65% = $2,000) but overstates it for a one-earner couple, who get at most $2,000.',
    },
    notes: 'Massachusetts taxes everyone at the same 5% rate and 4% surtax threshold ($1,107,750 for 2026, the same for every filing status); the filing status only changes the personal exemption: $8,800 joint, $6,800 head of household (plus $1,000 per dependent) and $4,400 single or married filing separately. Since 2024 couples who file jointly for federal purposes must file jointly in Massachusetts, and each spouse can deduct up to $2,000 of their own Social Security and Medicare tax.',
    sources: [
      ['Mass.gov: Personal income tax exemptions (exemption by filing status, $1,000 dependent exemption)', 'https://www.mass.gov/info-details/personal-income-tax-exemptions'],
      ['Mass.gov: Massachusetts 4% surtax on taxable income (2026 threshold, joint filing requirement)', 'https://www.mass.gov/info-details/massachusetts-4-surtax-on-taxable-income'],
      ['Mass.gov: Personal income tax for residents (Social Security and Medicare deduction on Form 1 lines 11a and 11b if married filing jointly)', 'https://www.mass.gov/guides/personal-income-tax-for-residents'],
      ['Mass.gov: Draft 2026 Form 1 (lines 11a and 11b, not more than $2,000 each)', 'https://www.mass.gov/doc/draft-2026-form-1-massachusetts-resident-income-tax-return/download'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '3110.00', how: 'FICA 7.65% x 75,000 = 5,737.50, capped at 4,000 (2,000 per spouse, both working). 75,000 - 8,800 - 4,000 = 62,200. 5% x 62,200 = 3,110.00.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '6860.00', how: '150,000 - 8,800 - 4,000 = 137,200. 5% x 137,200 = 6,860.00.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '3260.00', how: '75,000 - 6,800 - 1,000 - 2,000 = 65,200. 5% x 65,200 = 3,260.00.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3430.00', how: '75,000 - 4,400 - 2,000 = 68,600. 5% x 68,600 = 3,430.00.' },
    ],
  },

  MD: {
    byStatus: {
      // $6,700 standard deduction + two $3,200 exemptions, cut to $1,600 and $800 each over
      // $150,000 and $175,000 of federal AGI, and to nothing over $200,000.
      joint: {
        deduction: [[150000, 13100], [175000, 9900], [200000, 8300], [null, 6700]],
        brackets: [
          { upTo: 1000, pct: '2' }, { upTo: 2000, pct: '3' }, { upTo: 3000, pct: '4' },
          { upTo: 150000, pct: '4.75' }, { upTo: 175000, pct: '5' }, { upTo: 225000, pct: '5.25' },
          { upTo: 300000, pct: '5.5' }, { upTo: 600000, pct: '5.75' }, { upTo: 1200000, pct: '6.25' },
          { upTo: null, pct: '6.5' },
        ],
      },
      // Same deduction (filer + one dependent = two exemptions) and the same Schedule II.
      head: {
        deduction: [[150000, 13100], [175000, 9900], [200000, 8300], [null, 6700]],
        brackets: [
          { upTo: 1000, pct: '2' }, { upTo: 2000, pct: '3' }, { upTo: 3000, pct: '4' },
          { upTo: 150000, pct: '4.75' }, { upTo: 175000, pct: '5' }, { upTo: 225000, pct: '5.25' },
          { upTo: 300000, pct: '5.5' }, { upTo: 600000, pct: '5.75' }, { upTo: 1200000, pct: '6.25' },
          { upTo: null, pct: '6.5' },
        ],
      },
      // Schedule I, single standard deduction and single exemption phase-down.
      separate: {},
    },
    byStatus2027: null,
    notes: 'Married filing jointly, head of household and qualifying surviving spouse share Tax Rate Schedule II (4.75% up to $150,000, then 5%, 5.25%, 5.5%, 5.75%, 6.25% and 6.5% above $1.2 million), a $6,700 standard deduction and $3,200 exemptions that shrink to $1,600 and $800 over $150,000 and $175,000 of income and vanish over $200,000; married filing separately uses the single schedule, deduction and phase-down. The 2026 estimated-tax worksheet gives $6,700 (and $3,350 single) while the withholding guide uses $3,400 for everyone, so the 2026 return instructions may raise the joint amount.',
    sources: [
      ['Comptroller of Maryland: 2026 payment voucher worksheet for estimated tax (standard deduction by status, exemption chart, Tax Rate Schedules I and II)', 'https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/forms/worksheets/2026-pv-worksheet.pdf'],
      ['Comptroller of Maryland: Tax alert on 2025 legislative changes (standard deduction $3,350 / $6,700, new brackets by status)', 'https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/legal-publications/alerts/tax-alert-changes-to-standard-and-itemized-deductions-and-to-state-and-local-income-tax-rates-from-the-2025-legislative-session.pdf'],
      ['Comptroller of Maryland: 2026 Form MW507 (exemption reductions above $100,000 single, $150,000 joint or head of household)', 'https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/forms/2026/mw507.pdf'],
      ['Comptroller of Maryland: 2026 employer withholding guide (joint rate for married filing jointly and head of household)', 'https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/instructions/withholding/2026/withholding-guide.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2887.75', how: 'Deduction 6,700 + 2 x 3,200 = 13,100. Taxable 61,900. 20 + 30 + 40 + 4.75% x 58,900 = 2,797.75 -> 2,887.75 (county tax extra).' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '6450.25', how: 'Income not over 150,000, so full exemptions: taxable 136,900. 90 + 4.75% x 133,900 = 6,360.25 -> 6,450.25.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2887.75', how: 'Same as joint: 6,700 + 3,200 (filer) + 3,200 (dependent) = 13,100; taxable 61,900 on Schedule II -> 2,887.75.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3196.50', how: 'As single on the site: 3,400 + 3,200 = 6,600. Taxable 68,400. 90 + 4.75% x 65,400 = 3,106.50 -> 3,196.50.' },
    ],
  },

  ME: {
    byStatus: {
      // $31,400 standard deduction phased out over $204,550 to $354,550; $10,600 exemption
      // ($5,300 each) phased out over $409,150 to $534,150. 2% surcharge over $1,500,000.
      joint: {
        phaseOutDeduction: [
          { max: 31400, start: 204550, end: 354550, fractionDecimals: 4 },
          { max: 10600, start: 409150, end: 534150, fractionDecimals: 4 },
        ],
        brackets: [
          { upTo: 54850, pct: '5.8', base: 0 },
          { upTo: 129750, pct: '6.75', base: 3181 },
          { upTo: 1500000, pct: '7.15', base: 8237 },
        ],
        // Above $1.5 million: 8,237 + 7.15% x (TI - 129,750) + 2% x (TI - 1,500,000).
        highIncome: {
          over: 1500000,
          brackets: [
            { upTo: 129750, pct: '0', add: 8237 },
            { upTo: 1500000, pct: '7.15' },
            { upTo: null, pct: '9.15' },
          ],
        },
      },
      // $23,550 standard deduction phased out over $153,400 to $265,900; $5,300 exemption
      // phased out over $375,050 to $500,050. 2% surcharge over $1,500,000.
      head: {
        phaseOutDeduction: [
          { max: 23550, start: 153400, end: 265900, fractionDecimals: 4 },
          { max: 5300, start: 375050, end: 500050, fractionDecimals: 4 },
        ],
        brackets: [
          { upTo: 41100, pct: '5.8', base: 0 },
          { upTo: 97300, pct: '6.75', base: 2384 },
          { upTo: 1500000, pct: '7.15', base: 6178 },
        ],
        highIncome: {
          over: 1500000,
          brackets: [
            { upTo: 97300, pct: '0', add: 6178 },
            { upTo: 1500000, pct: '7.15' },
            { upTo: null, pct: '9.15' },
          ],
        },
      },
      // Single schedule and $15,700 deduction (same phase-out as single), but the exemption
      // phases out over $204,575 to $267,075 and the surcharge starts at $750,000.
      separate: {
        phaseOutDeduction: [
          { max: 15700, start: 102250, end: 177250, fractionDecimals: 4 },
          { max: 5300, start: 204575, end: 267075, fractionDecimals: 4 },
        ],
        brackets: [
          { upTo: 27400, pct: '5.8', base: 0 },
          { upTo: 64850, pct: '6.75', base: 1589 },
          { upTo: 750000, pct: '7.15', base: 4117 },
        ],
        highIncome: {
          over: 750000,
          brackets: [
            { upTo: 64850, pct: '0', add: 4117 },
            { upTo: 750000, pct: '7.15' },
            { upTo: null, pct: '9.15' },
          ],
        },
      },
    },
    byStatus2027: null,
    notes: 'Maine has separate rate schedules for joint filers (5.8% below $54,850, 6.75% to $129,750, 7.15% above) and heads of household (breaks at $41,100 and $97,300), with standard deductions of $31,400 and $23,550 and the 2% surcharge starting at $1.5 million for both; married filing separately uses the single schedule and $15,700 deduction but its surcharge starts at $750,000 and its exemption phases out from $204,575. Maine has no dependent exemption, only a $300 dependent credit, which is left out here with the other credits.',
    sources: [
      ['MRS: 2026 individual income tax rates (schedules, standard deduction and exemption by status, surcharge thresholds), revised 20 May 2026', 'https://www.maine.gov/revenue/sites/maine.gov.revenue/files/2026-05/ind_tax_rate_sched_2026_rev.pdf'],
      ['MRS: 2026 phaseout of itemized/standard deductions worksheet (thresholds by status)', 'https://www.maine.gov/revenue/sites/maine.gov.revenue/files/inline-files/26_item_stand_%20ded_phaseout_wksht_0.pdf'],
      ['MRS: 2026 phaseout of personal exemption worksheet (thresholds by status)', 'https://www.maine.gov/revenue/sites/maine.gov.revenue/files/inline-files/26_1040es_pers_exempt_phaseout_wksht.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1914.00', how: 'Deduction 31,400 + 10,600 = 42,000 (no phase-out). Taxable 33,000 x 5.8% = 1,914.00.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '6768.63', how: 'Taxable 150,000 - 42,000 = 108,000. 3,181 + 6.75% x 53,150 = 3,587.63 -> 6,768.63.' },
      { status: 'joint', year: '2026', gross: 2000000, stateIncomeTax: '151959.88', how: 'Deduction and exemption fully phased out; taxable 2,000,000. 8,237 + 7.15% x 1,370,250 (97,972.88) + 9.15% x 500,000 (45,750) = 151,959.88.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2724.88', how: 'Deduction 23,550 + 5,300 = 28,850. Taxable 46,150. 2,384 + 6.75% x 5,050 = 340.88 -> 2,724.88.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3384.50', how: 'Deduction 15,700 + 5,300 = 21,000. Taxable 54,000. 1,589 + 6.75% x 26,600 = 1,795.50 -> 3,384.50.' },
      { status: 'separate', year: '2026', gross: 250000, stateIncomeTax: '17251.70', how: 'Standard deduction gone (fraction 1.0000). Exemption fraction 45,425 / 62,500 = 0.7268; 5,300 - 3,852.04 = 1,447.96. Taxable 248,552.04. 4,117 + 7.15% x 183,702.04 = 13,134.70 -> 17,251.70.' },
    ],
  },

  MI: {
    byStatus: {
      // Two $5,900 personal exemptions.
      joint: { deduction: 11800 },
      // Files as single (no head-of-household status) with one $5,900 dependency exemption.
      head: { deduction: 11800 },
      separate: {},
    },
    byStatus2027: null,
    notes: 'Michigan has one flat rate for every filer; only the number of $5,900 exemptions changes: two on a joint return, one for each dependent. Michigan has no head-of-household status, so a federal head of household files as single and claims the child as a dependent; a joint federal return requires a joint Michigan return.',
    sources: [
      ['Michigan Treasury: 2026 Michigan Income Tax Withholding Guide (Form 446): $5,900 per personal and dependency exemption', 'https://www.michigan.gov/taxes/-/media/Project/Websites/taxes/Forms/SUW/TY2026/446_Withholding-Guide_2026.pdf'],
      ['Michigan Treasury: 2025 MI-1040 instruction book (line 7 filing status, line 9a exemptions for you, your spouse and dependents)', 'https://www.michigan.gov/taxes/-/media/Project/Websites/taxes/Forms/IIT/TY2025/MI-1040-Book.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2686.00', how: '75,000 - 2 x 5,900 = 63,200. 4.25% x 63,200 = 2,686.00.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5873.50', how: '150,000 - 11,800 = 138,200. 4.25% x 138,200 = 5,873.50.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2686.00', how: 'Single with one dependent: 75,000 - 11,800 = 63,200. 4.25% x 63,200 = 2,686.00.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2936.75', how: '75,000 - 5,900 = 69,100. 4.25% x 69,100 = 2,936.75.' },
    ],
  },
};
Object.assign(marriedAll, married_c);
}

// Batch D
{
// Minnesota dependent exemption for the one dependent of a head of household: $5,300 for 2026,
// less 2 percentage points for each $2,500 (or fraction) of federal AGI over $305,600 (head of
// household threshold), gone at $430,600. Written as exact gross tiers: [gross up to, dollars].
function mnDependentExemption(amount, threshold, step) {
  const tiers = [[threshold, amount]];
  for (let k = 1; k <= 50; k += 1) tiers.push([threshold + step * k, amount - (amount * 2 * k) / 100]);
  tiers.push([null, 0]);
  return tiers;
}

const mnSliding = (max, first, second) => ({
  max,
  tiers: [{ over: first, pct: '3' }, { over: second, pct: '10' }],
  maxCutPct: '80',
});

// Missouri's single rate table with every band doubled (see `needs`): exact for a married
// combined return whenever each spouse's share of Missouri taxable income is at least $9,436.
const moJointBrackets = [
  { upTo: 2696, pct: '0' },
  { upTo: 5392, pct: '2' },
  { upTo: 8088, pct: '2.5' },
  { upTo: 10784, pct: '3' },
  { upTo: 13480, pct: '3.5' },
  { upTo: 16176, pct: '4' },
  { upTo: 18872, pct: '4.5' },
  { upTo: null, pct: '4.7' },
];
const moFedPct = [[25000, '35'], [50000, '25'], [100000, '15'], [125000, '5'], [null, '0']];

const moNeeds = {
  joint: 'Missouri married filing combined (MO-1040 lines 1Y/1S, 7, 29Y/29S, 30): split Missouri AGI between spouses by their own wages; income percentage p = each spouse\'s share rounded to a whole percent (7Y + 7S = 100). Missouri taxable income T = total AGI - $32,200 standard deduction - federal tax deduction (federal MFJ tax x pctTiers on TOTAL Missouri AGI, capped at $10,000). Each spouse\'s taxable income = T x p; tax = single-table tax on spouse Y\'s share + single-table tax on spouse S\'s share (each share gets its own $1,348 0% band and the 2%-4.5% bands). The override doubles every band, which is exact whenever both shares are at least $9,436; a one-earner couple (100%/0%) pays the single table on all of T, i.e. $180.63 more (2026 bands).',
};

const msNeeds = {
  joint: 'Mississippi joint/combined return (Form 80-105, Columns A and B): each spouse\'s income goes in their own column, the $12,000 exemption and $4,600 standard deduction may be split between the columns in any way, and the tax schedule (0% on the first $10,000, then 4% for 2026 / 3.75% for 2027) is applied to each column separately and added. Exact algorithm (couple allocates deductions to minimize tax, as the instructions allow): with spouse wages w1 and w2, T = max(0, w1 + w2 - 16,600); tax = rate x max(0, T - min(10,000, w1) - min(10,000, w2)), since a column cannot have more taxable income than its own wages. With both spouses earning enough the 0% band is $20,000 (the override); a one-earner couple (all income in Column A, the "joint" method) gets only $10,000 at 0%, i.e. $400 more tax in 2026 ($375 in 2027).',
};

const married_d = {
  MN: {
    byStatus: {
      joint: {
        slidingDeduction: mnSliding(30600, 244400, 337800),
        brackets: [
          { upTo: 48700, pct: '5.35' },
          { upTo: 193480, pct: '6.8' },
          { upTo: 337930, pct: '7.85' },
          { upTo: null, pct: '9.85' },
        ],
      },
      head: {
        // Dependent exemption for the one qualifying dependent (Minn. Stat. 290.0121).
        deduction: mnDependentExemption(5300, 305600, 2500),
        slidingDeduction: mnSliding(23000, 244400, 337800),
        brackets: [
          { upTo: 41010, pct: '5.35' },
          { upTo: 164800, pct: '6.8' },
          { upTo: 270060, pct: '7.85' },
          { upTo: null, pct: '9.85' },
        ],
      },
      separate: {
        // Standard deduction $15,300 as for single, but the reduction thresholds are halved.
        slidingDeduction: mnSliding(15300, 122200, 168900),
        brackets: [
          { upTo: 24350, pct: '5.35' },
          { upTo: 96740, pct: '6.8' },
          { upTo: 168965, pct: '7.85' },
          { upTo: null, pct: '9.85' },
        ],
      },
    },
    // rule2027 repeats the 2026 income tax figures (2027 amounts not yet published), so the
    // 2026 overrides apply unchanged.
    byStatus2027: null,
    notes: 'Minnesota has its own bracket table for each filing status (2026: married joint 5.35% to $48,700, head of household to $41,010, married separate to $24,350) and a standard deduction of $30,600 joint, $23,000 head of household and $15,300 single or separate, cut by 3% of AGI over $244,400 and 10% over $337,800 (half those thresholds for married separate), at most 80%. A head of household also gets the $5,300 dependent exemption, phased out by 2% per $2,500 of AGI over $305,600; Minnesota filers must use the same filing status as on the federal return. Like the single rule, this uses the exact rate formula rather than the $100-bracket midpoint table that the Department of Revenue applies to taxable income under $90,000 (differences of a few dollars).',
    sources: [
      ['Minnesota Department of Revenue: Tax year 2026 inflation-adjusted amounts', 'https://www.revenue.state.mn.us/sites/default/files/2025-12/inflation-adjusted-amounts-2026.pdf'],
      ['Minnesota Department of Revenue: Minnesota income tax calculations for tax year 2026 (all filing statuses)', 'https://www.revenue.state.mn.us/sites/default/files/2026-10/it-algorithm-26.pdf'],
      ['Minnesota Statutes 290.0123 (standard deduction and its limitation)', 'https://www.revisor.mn.gov/statutes/cite/290.0123'],
      ['Minnesota Statutes 290.0121 (dependent exemption and phase-out)', 'https://www.revisor.mn.gov/statutes/cite/290.0121'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2375.40', how: 'arithmetic: taxable 75,000 - 30,600 = 44,400 x 5.35%' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '7413.05', how: 'arithmetic: taxable 119,400; 48,700 x 5.35% = 2,605.45 + 70,700 x 6.8% = 4,807.60' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2580.96', how: 'arithmetic: taxable 75,000 - 23,000 - 5,300 = 46,700; 41,010 x 5.35% = 2,194.04 + 5,690 x 6.8% = 386.92' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3706.53', how: 'arithmetic: taxable 75,000 - 15,300 = 59,700; 24,350 x 5.35% = 1,302.73 + 35,350 x 6.8% = 2,403.80' },
      { status: 'head', year: '2026', gross: 320000, stateIncomeTax: '21292.25', how: 'arithmetic: std deduction 23,000 - 3% x 75,600 = 20,732; exemption 5,300 less 12% (14,400 over = 6 steps of $2,500 or fraction) = 4,664; taxable 294,604; 2,194.04 + 123,790 x 6.8% = 8,417.72 + 105,260 x 7.85% = 8,262.91 + 24,544 x 9.85% = 2,417.58' },
    ],
  },

  MO: {
    byStatus: {
      joint: {
        deduction: 32200,
        federalDeduction: { pctTiers: moFedPct, cap: 10000 },
        brackets: moJointBrackets,
      },
      head: {
        // Federal head-of-household standard deduction $24,150 + $1,400 head-of-household
        // additional exemption (MO-1040 line 15). Federal tax cap stays $5,000.
        deduction: 25550,
      },
      separate: {},
    },
    needs: moNeeds,
    byStatus2027: {
      joint: {
        deduction: 33200,
        federalDeduction: { pctTiers: moFedPct, cap: 10000 },
        brackets: moJointBrackets,
      },
      head: { deduction: 26325 },
      separate: {},
    },
    notes: 'Missouri uses the federal standard deduction for each status ($32,200 joint, $24,150 head of household, $16,100 separate for 2026; $33,200, $24,925 and $16,600 for 2027) plus a $1,400 extra exemption for heads of household, and the federal tax deduction is capped at $10,000 on a married combined return ($5,000 for every other status, same AGI percentage tiers on total Missouri AGI). Married couples must use the same status as federally; a joint federal return becomes a Missouri "married filing combined" return, where income is split between the spouses and each spouse\'s share is taxed on the single rate table, so the override doubles every bracket (exact when both spouses have at least $9,436 of taxable income each; see needs). The 2027 overrides keep the 2026 brackets, as the site\'s 2027 rule does.',
    sources: [
      ['Missouri DOR: 2025 Form MO-1040 instructions (combined return, lines 7, 12-15, 29-30)', 'https://dor.mo.gov/forms/MO-1040%20Instructions_2025.pdf'],
      ['Missouri DOR: 2026 withholding tax formula (standard deduction by status)', 'https://dor.mo.gov/forms/Withholding%20Formula_2026.pdf'],
      ['Missouri Revised Statutes 143.131 (standard deduction equals the federal amount)', 'https://revisor.mo.gov/main/OneSection.aspx?section=143.131'],
      ['IRS: Tax year 2027 inflation adjustments (standard deductions $33,200 joint, $24,925 head of household)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1617.62', how: 'arithmetic: federal MFJ tax on 42,800 = 4,640; x 15% = 696.00; taxable 75,000 - 32,200 - 696 = 42,104; doubled bands 525.72 + 23,232 x 4.7% = 1,091.90 (federalTax 464000 cents)' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5175.34', how: 'arithmetic: federal MFJ tax 15,340, 0% above $125,000 AGI; taxable 117,800; 525.72 + 98,928 x 4.7% = 4,649.62 (federalTax 1534000 cents)' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2102.99', how: 'arithmetic: federal HoH tax on 50,850 = 5,748; x 15% = 862.20; taxable 75,000 - 24,150 - 1,400 - 862.20 = 48,587.80; 262.86 + 39,151.80 x 4.7% = 1,840.13 (federalTax 574800 cents)' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2533.59', how: 'arithmetic: federal MFS tax on 58,900 = 7,670; x 15% = 1,150.50; taxable 57,749.50; 262.86 + 48,313.50 x 4.7% = 2,270.73 (federalTax 767000 cents)' },
    ],
  },

  MS: {
    byStatus: {
      joint: {
        // $12,000 exemption + $4,600 standard deduction; each spouse's column gets $10,000 at 0%.
        deduction: 16600,
        brackets: [{ upTo: 20000, pct: '0' }, { upTo: null, pct: '4' }],
      },
      head: {
        // Head of family exemption $8,000 + $1,500 for the required dependent + $3,400 standard.
        deduction: 12900,
      },
      separate: {},
    },
    needs: msNeeds,
    byStatus2027: {
      joint: {
        deduction: 16600,
        brackets: [{ upTo: 20000, pct: '0' }, { upTo: null, pct: '3.75' }],
      },
      head: { deduction: 12900 },
      separate: {},
    },
    notes: 'Mississippi married couples get a $12,000 exemption and $4,600 standard deduction ($6,000 and $2,300 each if they file separate returns); on a joint or combined return each spouse\'s income is taxed in its own column, so each gets the first $10,000 at 0%, which the joint override models as a $20,000 zero band for a two-earner couple (see needs). Head of family gets an $8,000 exemption plus $1,500 for the required dependent and a $3,400 standard deduction; these amounts are fixed by statute and are taken from the 2025 Form 80-100 instructions, the latest published.',
    sources: [
      ['Mississippi DOR: 2025 Form 80-100 instructions (filing status, exemptions, standard deduction, Column A and B tax computation)', 'https://www.dor.ms.gov/sites/default/files/tax-forms/individual/80100251%202.pdf'],
      ['Mississippi DOR: General information (exemptions and standard deductions by status, combined return example)', 'https://www.dor.ms.gov/general-information'],
      ['Mississippi Legislature: House Bill 1 (2025), as signed (rate schedule)', 'https://billstatus.ls.state.ms.us/documents/2025/pdf/HB/0001-0099/HB0001SG.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1536.00', how: 'arithmetic: taxable 75,000 - 16,600 = 58,400; (58,400 - 20,000) x 4%' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '4536.00', how: 'arithmetic: taxable 133,400; (133,400 - 20,000) x 4%' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2084.00', how: 'arithmetic: taxable 75,000 - 12,900 = 62,100; (62,100 - 10,000) x 4%' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2268.00', how: 'arithmetic: taxable 75,000 - 8,300 = 66,700; (66,700 - 10,000) x 4%' },
    ],
  },

  MT: {
    byStatus: {
      joint: { deduction: 32200, brackets: [{ upTo: 95000, pct: '4.7' }, { upTo: null, pct: '5.65' }] },
      head: { deduction: 24150, brackets: [{ upTo: 71250, pct: '4.7' }, { upTo: null, pct: '5.65' }] },
      separate: {},
    },
    byStatus2027: {
      joint: { deduction: 33200, brackets: [{ upTo: 130000, pct: '4.7' }, { upTo: null, pct: '5.4' }] },
      head: { deduction: 24925, brackets: [{ upTo: 97500, pct: '4.7' }, { upTo: null, pct: '5.4' }] },
      separate: {},
    },
    notes: 'Montana starts from federal taxable income, so the deduction is the federal standard deduction for the status ($32,200 joint, $24,150 head of household, $16,100 separate for 2026). The 4.7% band runs to $95,000 for joint filers and $71,250 for heads of household in 2026 ($130,000 and $97,500 in 2027, when the top rate is 5.4%); married filing separately uses the single table.',
    sources: [
      ['Montana Department of Revenue: 2026 Publication 1 (2026 and 2027 tax tables by filing status)', 'https://revenuefiles.mt.gov/files/Forms/Publication-1/Publication-1-2026.pdf'],
      ['IRS: Tax year 2026 inflation adjustments (standard deductions)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
      ['IRS: Tax year 2027 inflation adjustments (standard deductions)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2011.60', how: 'arithmetic: taxable 75,000 - 32,200 = 42,800 x 4.7%' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5753.20', how: 'arithmetic: taxable 117,800; 95,000 x 4.7% = 4,465 + 22,800 x 5.65% = 1,288.20' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2389.95', how: 'arithmetic: taxable 75,000 - 24,150 = 50,850 x 4.7%' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2876.60', how: 'arithmetic: taxable 58,900; 47,500 x 4.7% = 2,232.50 + 11,400 x 5.65% = 644.10' },
    ],
  },

  NC: {
    byStatus: {
      joint: { deduction: 25500 },
      head: { deduction: 19125 },
      separate: {},
    },
    // rule2027 changes only the rate (3.49%); the deductions are the same.
    byStatus2027: null,
    notes: 'North Carolina\'s flat rate applies to every status; only the standard deduction changes: $25,500 joint, $19,125 head of household and $12,750 married filing separately (zero if the other spouse itemizes). Not modeled: the child deduction for a head of household whose dependent is a qualifying child for the federal child tax credit (G.S. 105-153.5(a1): $3,000 at AGI up to $30,000 falling in $500 steps per $15,000 to nothing over $105,000; as gross tiers it would be deduction: [[30000, 22125], [45000, 21625], [60000, 21125], [75000, 20625], [90000, 20125], [105000, 19625], [null, 19125]]).',
    sources: [
      ['NC General Statutes 105-153.5 (standard deduction and child deduction by filing status)', 'https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_105/GS_105-153.5.html'],
      ['NCDOR: North Carolina standard deduction or itemized deductions', 'https://www.ncdor.gov/taxes-forms/individual-income-tax/filing-topics/north-carolina-standard-deduction-or-north-carolina-itemized-deductions'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1975.05', how: 'arithmetic: (75,000 - 25,500) x 3.99%' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '4967.55', how: 'arithmetic: (150,000 - 25,500) x 3.99%' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2229.41', how: 'arithmetic: (75,000 - 19,125) x 3.99% = 2,229.4125' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2483.78', how: 'arithmetic: (75,000 - 12,750) x 3.99% = 2,483.775' },
    ],
  },

  ND: {
    byStatus: {
      joint: {
        deduction: 32200,
        brackets: [{ upTo: 82800, pct: '0' }, { upTo: 304850, pct: '1.95' }, { upTo: null, pct: '2.5' }],
      },
      head: {
        deduction: 24150,
        brackets: [{ upTo: 66400, pct: '0' }, { upTo: 277600, pct: '1.95' }, { upTo: null, pct: '2.5' }],
      },
      separate: {
        brackets: [{ upTo: 41400, pct: '0' }, { upTo: 152425, pct: '1.95' }, { upTo: null, pct: '2.5' }],
      },
    },
    byStatus2027: null,
    notes: 'North Dakota starts from federal taxable income, so the deduction is the federal standard deduction for the status ($32,200 joint, $24,150 head of household, $16,100 separate for 2026), and each status has its own rate schedule: 0% up to $82,800 joint, $66,400 head of household and $41,400 separate, then 1.95%, and 2.5% above $304,850, $277,600 and $152,425. The 2027 schedules are not published yet.',
    sources: [
      ['North Dakota Office of State Tax Commissioner: 2026 Form ND-1ES (2026 tax rate schedules, all statuses)', 'https://www.tax.nd.gov/sites/www/files/documents/forms/individual/2025-iit/28709-form-nd-1es-2026.pdf'],
      ['IRS: Tax year 2026 inflation adjustments (standard deductions)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '0.00', how: 'arithmetic: taxable 42,800 is inside the $82,800 0% band' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '682.50', how: 'arithmetic: taxable 117,800; (117,800 - 82,800) x 1.95%' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '0.00', how: 'arithmetic: taxable 50,850 is inside the $66,400 0% band' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '341.25', how: 'arithmetic: taxable 58,900; (58,900 - 41,400) x 1.95%' },
    ],
  },

  NE: {
    byStatus: {
      joint: {
        deduction: 17700,
        credits: 352,
        brackets: [{ upTo: 8250, pct: '2.46' }, { upTo: 49530, pct: '3.51' }, { upTo: null, pct: '4.55' }],
      },
      head: {
        // $176 personal exemption credit each for the filer and the one dependent.
        deduction: 12950,
        credits: 352,
        brackets: [{ upTo: 7700, pct: '2.46' }, { upTo: 39620, pct: '3.51' }, { upTo: null, pct: '4.55' }],
      },
      separate: {},
    },
    byStatus2027: null,
    notes: 'Nebraska has a rate schedule for each status (2026: 2.46% up to $8,250 joint and $7,700 head of household, 3.51% up to $49,530 and $39,620, then 4.55%; married separate uses the single table) and a standard deduction of $17,700 joint, $12,950 head of household and $8,850 separate. The $176 personal exemption credit is taken for each spouse on a joint return and for the dependent of a head of household. Figures are from the Department of Revenue\'s 2026 drafts.',
    sources: [
      ['Nebraska Department of Revenue: 2026 Tax Calculation Schedule (draft, all statuses)', 'https://revenue.nebraska.gov/sites/default/files/doc/tax-forms/drafts/2026_tax_calculation_schedule.pdf'],
      ['Nebraska Department of Revenue: 2026 Form 1040N (draft; standard deductions, $176 per exemption)', 'https://revenue.nebraska.gov/sites/default/files/doc/tax-forms/drafts/f_1040n.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1653.42', how: 'arithmetic: taxable 57,300; 202.95 + 41,280 x 3.51% = 1,448.93 + 7,770 x 4.55% = 353.54, less 352' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5065.92', how: 'arithmetic: taxable 132,300; 202.95 + 1,448.93 + 82,770 x 4.55% = 3,766.04, less 352' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '1978.38', how: 'arithmetic: taxable 62,050; 189.42 + 31,920 x 3.51% = 1,120.39 + 22,430 x 4.55% = 1,020.57, less 352' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2532.96', how: 'arithmetic: taxable 66,150; 101.60 + 724.11 + 41,390 x 4.55% = 1,883.25, less 176' },
    ],
  },
};
Object.assign(marriedAll, married_d);
}

// Batch E
{
// ---- New York (IT-2105-I 2026 rate schedules and Tax computation worksheets 1-6 and 12-16;
// Tax Law § 601(a)(1)(vii)-(viii), (b)(1)(vii)-(viii), (d-5), (d-6)) ----
const NY_JOINT_2026 = [
  { upTo: 17150, pct: '3.9', base: 0 },
  { upTo: 23600, pct: '4.4', base: 669 },
  { upTo: 27900, pct: '5.15', base: 953 },
  { upTo: 161550, pct: '5.4', base: 1174 },
  { upTo: 323200, pct: '5.9', base: 8391 },
  { upTo: 2155350, pct: '6.85', base: 17928 },
  { upTo: 5000000, pct: '9.65', base: 143430 },
  { upTo: 25000000, pct: '10.3', base: 417939 },
  { upTo: null, pct: '10.9', base: 2477939 },
];
const NY_JOINT_2027 = [
  { upTo: 17150, pct: '3.8', base: 0 },
  { upTo: 23600, pct: '4.3', base: 652 },
  { upTo: 27900, pct: '5.05', base: 929 },
  { upTo: 161550, pct: '5.3', base: 1146 },
  { upTo: 323200, pct: '5.8', base: 8229 },
  { upTo: 2155350, pct: '6.85', base: 17605 },
  { upTo: 5000000, pct: '9.65', base: 143107 },
  { upTo: 25000000, pct: '10.3', base: 417616 },
  { upTo: null, pct: '10.9', base: 2477616 },
];
const NY_HEAD_2026 = [
  { upTo: 12800, pct: '3.9', base: 0 },
  { upTo: 17650, pct: '4.4', base: 499 },
  { upTo: 20900, pct: '5.15', base: 712 },
  { upTo: 107650, pct: '5.4', base: 879 },
  { upTo: 269300, pct: '5.9', base: 5564 },
  { upTo: 1616450, pct: '6.85', base: 15101 },
  { upTo: 5000000, pct: '9.65', base: 107381 },
  { upTo: 25000000, pct: '10.3', base: 433894 },
  { upTo: null, pct: '10.9', base: 2493894 },
];
const NY_HEAD_2027 = [
  { upTo: 12800, pct: '3.8', base: 0 },
  { upTo: 17650, pct: '4.3', base: 486 },
  { upTo: 20900, pct: '5.05', base: 695 },
  { upTo: 107650, pct: '5.3', base: 859 },
  { upTo: 269300, pct: '5.8', base: 5457 },
  { upTo: 1616450, pct: '6.85', base: 14833 },
  { upTo: 5000000, pct: '9.65', base: 107113 },
  { upTo: 25000000, pct: '10.3', base: 433626 },
  { upTo: null, pct: '10.9', base: 2493626 },
];
// Worksheet 1 (joint, taxable income $161,550 or less) and worksheet 12 (head, taxable
// income $269,300 or less) use the flat rate; worksheets 2-5 and 13-15 the tiers.
const NY_JOINT_RECAPTURE_2026 = {
  start: 107650, full: 157650, flatPct: '5.4', phase: 50000, topAgi: 25000000, topPct: '10.9',
  tiers: [
    { over: 161550, upTo: 323200, base: 333, incremental: 807 },
    { over: 323200, upTo: 2155350, base: 1140, incremental: 3071 },
    { over: 2155350, upTo: 5000000, base: 4211, incremental: 60350 },
    { over: 5000000, upTo: null, base: 64561, incremental: 32500 },
  ],
};
// § 601(d-6)(1). As with the single 2027 rule, taxable income up to $161,550 uses the flat
// 5.30% method the Department's worksheet uses (5.30% x 27,900 - 1,146 = 332.70 a year
// fully phased in, against the statute's rounded $333 incremental benefit).
const NY_JOINT_RECAPTURE_2027 = {
  start: 107650, full: 157650, flatPct: '5.3', phase: 50000, topAgi: 25000000, topPct: '10.9',
  tiers: [
    { over: 161550, upTo: 323200, base: 333, incremental: 808 },
    { over: 323200, upTo: 2155350, base: 1141, incremental: 3393 },
    { over: 2155350, upTo: 5000000, base: 4534, incremental: 60350 },
    { over: 5000000, upTo: null, base: 64884, incremental: 32500 },
  ],
};
const NY_HEAD_RECAPTURE_2026 = {
  start: 107650, full: 157650, flatPct: '5.9', phase: 50000, topAgi: 25000000, topPct: '10.9',
  tiers: [
    { over: 269300, upTo: 1616450, base: 787, incremental: 2559 },
    { over: 1616450, upTo: 5000000, base: 3346, incremental: 45260 },
    { over: 5000000, upTo: null, base: 48606, incremental: 32500 },
  ],
};
// § 601(d-6)(2).
const NY_HEAD_RECAPTURE_2027 = {
  start: 107650, full: 157650, flatPct: '5.8', phase: 50000, topAgi: 25000000, topPct: '10.9',
  tiers: [
    { over: 269300, upTo: 1616450, base: 787, incremental: 2827 },
    { over: 1616450, upTo: 5000000, base: 3614, incremental: 45260 },
    { over: 5000000, upTo: null, base: 48874, incremental: 32500 },
  ],
};

// ---- New Mexico (§ 7-2-7 NMSA 1978 as amended by HB 252 (2024), from 2025) ----
const NM_JOINT_BRACKETS = [
  { upTo: 8000, pct: '1.5' },
  { upTo: 25000, pct: '3.2' },
  { upTo: 50000, pct: '4.3' },
  { upTo: 100000, pct: '4.7' },
  { upTo: 315000, pct: '4.9' },
  { upTo: null, pct: '5.9' },
];
const NM_SEPARATE_BRACKETS = [
  { upTo: 4000, pct: '1.5' },
  { upTo: 12500, pct: '3.2' },
  { upTo: 25000, pct: '4.3' },
  { upTo: 50000, pct: '4.7' },
  { upTo: 157500, pct: '4.9' },
  { upTo: null, pct: '5.9' },
];
// Low- and middle-income exemption: ($2,500 - rate x (AGI - start)) per exemption. Joint and
// head: 2 exemptions, 10% over $30,000 each, so 20% on the $5,000 total (gone at $55,000).
// Separate: 1 exemption, 20% over $15,000 (gone at $27,500).
const NM_TWO_EXEMPTIONS = { max: 5000, tiers: [{ over: 30000, pct: '20' }] };
const NM_SEPARATE_EXEMPTION = { max: 2500, tiers: [{ over: 15000, pct: '20' }] };

// ---- New Jersey (2026 NJ-1040-ES Table B; Table A for separate) ----
const NJ_TABLE_B = [
  { upTo: 20000, pct: '1.4' },
  { upTo: 50000, pct: '1.75' },
  { upTo: 70000, pct: '2.45' },
  { upTo: 80000, pct: '3.5' },
  { upTo: 150000, pct: '5.525' },
  { upTo: 500000, pct: '6.37' },
  { upTo: 1000000, pct: '8.97' },
  { upTo: null, pct: '10.75' },
];

// ---- Oregon (2026 withholding tax formulas; Publication OR-ESTIMATE 2026; 2025 OR-40
// instructions Table 4 for the shape of the phase-out by status) ----
const OR_CHART_J = [
  { upTo: 9100, pct: '4.75' },
  { upTo: 22800, pct: '6.75' },
  { upTo: 250000, pct: '8.75' },
  { upTo: null, pct: '9.9' },
];
const OR_JOINT_FED_CAP = {
  capTiers: [[249999, 8750], [259999, 7000], [269999, 5250], [279999, 3500], [289999, 1750], [null, 0]],
};

const married_e = {
  NJ: {
    byStatus: {
      // $1,000 exemption each for both spouses; Table B. No tax when gross income is
      // $20,000 or less (filing threshold).
      joint: {
        deduction: 2000,
        brackets: NJ_TABLE_B,
        lowTable: { maxGross: 20000, rows: [[20000, 0]] },
      },
      // $1,000 for the filer plus $1,500 for one qualified dependent child; Table B.
      head: {
        deduction: 2500,
        brackets: NJ_TABLE_B,
        lowTable: { maxGross: 20000, rows: [[20000, 0]] },
      },
      // Same exemption and Table A as single; the $10,000 threshold applies to both.
      separate: {
        lowTable: { maxGross: 10000, rows: [[10000, 0]] },
      },
    },
    byStatus2027: null,
    needs: {
      joint: 'Table B prints the $70,000–$80,000 row as 3.5% of taxable income minus $1,154.50, which is $0.50 more than the bracket arithmetic (minus $1,155.00); the rows below and above agree with the arithmetic. To match the printed schedule exactly, add $0.50 to the tax when taxable income is over $70,000 and not over $80,000 (`add` only takes whole dollars). Below $100,000 of taxable income the return itself uses the NJ-1040 tax table in $50 bands, which the single rule also ignores.',
      head: 'Same $0.50 quirk as joint (Table B, $70,000–$80,000 row).',
      separate: 'The single rule has no $10,000 no-tax threshold; it should get the same `lowTable: { maxGross: 10000, rows: [[10000, 0]] }`, after which separate becomes {}.',
    },
    notes: 'Married couples must use the same filing status as on their federal return. Joint filers, heads of household and surviving spouses share one rate table (Table B) with wider lower brackets: 1.4% to $20,000, 1.75% to $50,000, 2.45% to $70,000, 3.5% to $80,000, then 5.525%, 6.37%, 8.97% and 10.75% at the single thresholds of $150,000, $500,000 and $1 million. Exemptions are $1,000 for each spouse and $1,500 for each dependent child, and no tax is due on gross income of $20,000 or less ($10,000 if single or filing separately). Married filing separately uses the single table.',
    sources: [
      ['NJ Division of Taxation: 2026 NJ-1040-ES instructions (Tables A and B, filing thresholds, exemptions)', 'https://www.nj.gov/treasury/taxation/pdf/current/1040esi.pdf'],
      ['NJ Division of Taxation: 2025 NJ-1040 instructions (filing status, exemptions, rate schedules)', 'https://www.nj.gov/treasury/taxation/pdf/current/1040i.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1400.00', how: 'Taxable 75,000 - 2,000 = 73,000. 20,000 x 1.4% = 280; 30,000 x 1.75% = 525; 20,000 x 2.45% = 490; 3,000 x 3.5% = 105. Tax 1,400.00 (the printed Table B row gives 73,000 x 3.5% - 1,154.50 = 1,400.50).' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5402.00', how: 'Taxable 148,000. Table B: 148,000 x 5.525% - 2,775 = 8,177 - 2,775 = 5,402.00 (same as the bracket arithmetic).' },
      { status: 'joint', year: '2026', gross: 20000, stateIncomeTax: '0.00', how: 'Gross income $20,000 or less: under the joint filing threshold, no tax.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '1382.50', how: 'Taxable 75,000 - 2,500 = 72,500. 280 + 525 + 490 + 2,500 x 3.5% = 87.50. Tax 1,382.50 (printed row: 1,383.00).' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2596.00', how: 'Taxable 74,000, Table A: 74,000 x 5.525% - 1,492.50 = 4,088.50 - 1,492.50 = 2,596.00.' },
    ],
  },

  NM: {
    byStatus: {
      // Federal standard deduction $32,200; two exemptions for the low/middle-income
      // exemption; deduction for certain dependents is $0 (no dependents).
      joint: { deduction: 32200, slidingDeduction: NM_TWO_EXEMPTIONS, brackets: NM_JOINT_BRACKETS },
      // $24,150; two exemptions (filer and dependent); certain-dependents deduction is
      // $4,000 x (dependents - 1) = $0 with one dependent.
      head: { deduction: 24150, slidingDeduction: NM_TWO_EXEMPTIONS, brackets: NM_JOINT_BRACKETS },
      // $16,100 as single; own brackets and exemption phase-out.
      separate: { slidingDeduction: NM_SEPARATE_EXEMPTION, brackets: NM_SEPARATE_BRACKETS },
    },
    byStatus2027: {
      joint: { deduction: 33200, slidingDeduction: NM_TWO_EXEMPTIONS, brackets: NM_JOINT_BRACKETS },
      head: { deduction: 24925, slidingDeduction: NM_TWO_EXEMPTIONS, brackets: NM_JOINT_BRACKETS },
      separate: { slidingDeduction: NM_SEPARATE_EXEMPTION, brackets: NM_SEPARATE_BRACKETS },
    },
    notes: 'New Mexico uses the federal filing status and federal standard deduction ($32,200 joint, $24,150 head of household, $16,100 separate for 2026; $33,200, $24,925 and $16,600 for 2027). Joint filers, heads of household and surviving spouses share a rate table with wider brackets (1.5% to $8,000, then 3.2%, 4.3%, 4.7%, 4.9% and 5.9% over $315,000); married filing separately has its own table with the top rate over $157,500. The low- and middle-income exemption of $2,500 per exemption phases out by 10% of income over $30,000 for joint and head of household filers (gone at $55,000) and 20% over $15,000 for separate filers (gone at $27,500).',
    sources: [
      ['New Mexico Legislature: HB 252 (2024), final version, Section 7-2-7 rates from 2025 (tables A joint/head/surviving spouse, B single, C married separate)', 'https://www.nmlegis.gov/Sessions/24%20Regular/final/HB0252.pdf'],
      ['NM Taxation and Revenue Department: 2025 PIT-1 instructions (line 13 certain dependents, line 14 low- and middle-income exemption worksheet)', 'https://realfile.tax.newmexico.gov/2025pit-1-ins.pdf'],
      ['IRS: Rev. Proc. 2025-32 (2026 standard deductions)', 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf'],
      ['IRS: Inflation adjustments for tax year 2027 (Rev. Proc. 2026-35)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1429.40', how: 'Exemption gone (75,000 > 55,000). Taxable 75,000 - 32,200 = 42,800. 8,000 x 1.5% = 120; 17,000 x 3.2% = 544; 17,800 x 4.3% = 765.40. Tax 1,429.40.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '4961.20', how: 'Taxable 117,800. 120 + 544 + 25,000 x 4.3% = 1,075 + 50,000 x 4.7% = 2,350 + 17,800 x 4.9% = 872.20. Tax 4,961.20.' },
      { status: 'joint', year: '2026', gross: 45000, stateIncomeTax: '209.60', how: 'Exemption 2 x (2,500 - 10% x 15,000) = 2,000. Taxable 45,000 - 32,200 - 2,000 = 10,800. 120 + 2,800 x 3.2% = 89.60. Tax 209.60.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '1778.95', how: 'Taxable 75,000 - 24,150 = 50,850. 120 + 544 + 1,075 + 850 x 4.7% = 39.95. Tax 1,778.95.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2480.60', how: 'Taxable 75,000 - 16,100 = 58,900. 4,000 x 1.5% = 60; 8,500 x 3.2% = 272; 12,500 x 4.3% = 537.50; 25,000 x 4.7% = 1,175; 8,900 x 4.9% = 436.10. Tax 2,480.60.' },
    ],
  },

  NY: {
    byStatus: {
      // Standard deduction $16,050 (no exemption for spouses).
      joint: { deduction: 16050, brackets: NY_JOINT_2026, recapture: NY_JOINT_RECAPTURE_2026 },
      // Standard deduction $11,200 plus a $1,000 dependent exemption.
      head: { deduction: 12200, brackets: NY_HEAD_2026, recapture: NY_HEAD_RECAPTURE_2026 },
      // Married filing separately uses the single table, $8,000 deduction and worksheets 7-11.
      separate: {},
    },
    byStatus2027: {
      joint: { deduction: 16050, brackets: NY_JOINT_2027, recapture: NY_JOINT_RECAPTURE_2027 },
      head: { deduction: 12200, brackets: NY_HEAD_2027, recapture: NY_HEAD_RECAPTURE_2027 },
      separate: {},
    },
    notes: 'Married couples generally must file jointly in New York if they file a joint federal return (separate returns are allowed when one spouse is a nonresident). Joint filers get a $16,050 standard deduction and a table running from 3.9% to 10.9% with brackets roughly double the single ones; heads of household get $11,200 plus $1,000 per dependent and their own table; married filing separately is taxed exactly like single. Above $107,650 of income the benefit of the lower brackets is recaptured using each status’s own worksheets, and 2027 rates are 0.1 point lower in the five lowest brackets.',
    sources: [
      ['NYS Tax Department: IT-2105-I (2026), standard deductions, rate schedules and tax computation worksheets 1-16', 'https://www.tax.ny.gov/pdf/current_forms/it/it2105i.pdf'],
      ['NY Tax Law § 601 ((a) and (b) rate schedules (vii) for 2026 and (viii) for 2027 to 2032; recapture (d-5) for 2026 and (d-6) for 2027 to 2032)', 'https://legislation.nysenate.gov/pdf/laws/TAX601/'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2850.70', how: 'Taxable 75,000 - 16,050 = 58,950. 1,174 + 5.4% x 31,050 = 1,676.70. Tax 2,850.70 (NYAGI under $107,650, no recapture).' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '7182.41', how: 'Taxable 133,950 (worksheet 1). Flat 5.4% x 133,950 = 7,233.30; table 1,174 + 5.4% x 106,050 = 6,900.70; difference 332.60; (150,000 - 107,650) / 50,000 = 0.8470; 332.60 x 0.8470 = 281.71. Tax 6,900.70 + 281.71 = 7,182.41.' },
      { status: 'joint', year: '2026', gross: 250000, stateIncomeTax: '13802.60', how: 'Taxable 233,950 (worksheet 2). Table 8,391 + 5.9% x 72,400 = 12,662.60; recapture base 333 + 807 x min(88,450, 50,000)/50,000 = 807. Tax 12,662.60 + 333 + 807 = 13,802.60.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '3141.60', how: 'Taxable 75,000 - 11,200 - 1,000 = 62,800. 879 + 5.4% x 41,900 = 2,262.60. Tax 3,141.60.' },
      { status: 'head', year: '2026', gross: 150000, stateIncomeTax: '8009.74', how: 'Taxable 137,800 (worksheet 12). Flat 5.9% x 137,800 = 8,130.20; table 5,564 + 5.9% x 30,150 = 7,342.85; difference 787.35 x 0.8470 = 666.89. Tax 8,009.74.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3453.40', how: 'As single: taxable 67,000. 586 + 5.4% x 53,100 = 2,867.40. Tax 3,453.40.' },
      { status: 'joint', year: '2027', gross: 150000, stateIncomeTax: '7048.45', how: 'Taxable 133,950. Flat 5.3% x 133,950 = 7,099.35; table 1,146 + 5.3% x 106,050 = 6,766.65; difference 332.70 x 0.8470 = 281.80. Tax 7,048.45 (the statute’s rounded $333 incremental benefit would give 7,048.70).' },
      { status: 'head', year: '2027', gross: 150000, stateIncomeTax: '7872.03', how: 'Taxable 137,800. Flat 5.8% x 137,800 = 7,992.40; table 5,457 + 5.8% x 30,150 = 7,205.70; difference 786.70 x 0.8470 = 666.33. Tax 7,872.03.' },
    ],
  },

  OH: {
    byStatus: {
      // Two exemptions (both spouses) at the amount set by MAGI.
      joint: { deduction: [[40000, 4800], [80000, 4300], [499999, 3800], [null, 0]] },
      // Ohio has no separate head-of-household table: the filer and one dependent each get
      // an exemption.
      head: { deduction: [[40000, 4800], [80000, 4300], [499999, 3800], [null, 0]] },
      separate: {},
    },
    byStatus2027: null,
    needs: {
      joint: 'Optional, if the site wants it despite the "no other credits" assumption: the joint filing credit (R.C. 5747.05(E)) for couples who EACH have at least $500 of qualifying income (wages count) and MAGI under $500,000. Credit = a percentage of the tax (after the other nonrefundable credits, none here) set by MAGI less exemptions (= Ohio taxable income here): 20% if $25,000 or less, 15% if $25,001-$50,000, 10% if $50,001-$75,000, 5% if $75,001-$499,999; at most $650 a return. Translated to gross with the joint exemption tiers: pctCreditTiers [[29800, 20], [54300, 15], [79300, 10], [499999, 5], [null, 0]] is exact except that the $650 cap (it binds only when the tax exceeds $13,000, roughly gross over $492,000) cannot be expressed. Not included in byStatus or the checks.',
    },
    notes: 'Ohio requires the same filing status as the federal return but uses one rate schedule for every status: nothing on the first $26,050 of taxable income, then $332 plus 2.75% of the excess. The only status difference is the number of exemptions ($2,150 each at $40,001 to $80,000 of income), so a married couple claims two and a head of household two (self and dependent). Two-earner married couples can also take a joint filing credit of 5% to 20% of tax (up to $650), which is not included here.',
    sources: [
      ['Ohio Department of Taxation: What’s new (links the draft 2026 IT 1040 / SD 100 instructions: same brackets for all statuses, exemptions per person, joint filing credit)', 'https://tax.ohio.gov/individual/who-must-file/whats-new'],
      ['Ohio Revised Code 5747.025 (personal exemption)', 'https://codes.ohio.gov/ohio-revised-code/section-5747.025'],
      ['Ohio LSC: HB 96 final tax analysis (flat rate, exemption and credit income limits)', 'https://www.lsc.ohio.gov/assets/legislation/136/hb96/en0/files/hb96-tax-bill-analysis-as-enacted-136th-general-assembly.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1559.88', how: 'Exemptions 2 x 2,150 = 4,300. Taxable 70,700. 332 + 2.75% x 44,650 = 1,227.88. Tax 1,559.88.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '3636.13', how: 'Exemptions 2 x 1,900 = 3,800. Taxable 146,200. 332 + 2.75% x 120,150 = 3,304.13. Tax 3,636.13.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '1559.88', how: 'Same as joint: two exemptions of 2,150. Tax 1,559.88.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '1619.00', how: 'As single: taxable 72,850. 332 + 2.75% x 46,800 = 1,287. Tax 1,619.00.' },
    ],
  },

  OK: {
    byStatus: {
      // Standard deduction $12,700 plus two $1,000 exemptions; joint schedule.
      joint: {
        deduction: 14700,
        brackets: [
          { upTo: 7500, pct: '0' },
          { upTo: 9800, pct: '2.5' },
          { upTo: 14400, pct: '3.5' },
          { upTo: null, pct: '4.5' },
        ],
      },
      // Standard deduction $9,350 plus two $1,000 exemptions (filer and dependent); heads of
      // household use the joint schedule.
      head: {
        deduction: 11350,
        brackets: [
          { upTo: 7500, pct: '0' },
          { upTo: 9800, pct: '2.5' },
          { upTo: 14400, pct: '3.5' },
          { upTo: null, pct: '4.5' },
        ],
      },
      // $6,350 + $1,000 and the single schedule.
      separate: {},
    },
    byStatus2027: null,
    notes: 'Married couples generally use the same filing status as on the federal return. Joint filers, surviving spouses and heads of household use a schedule with brackets twice as wide as single (0% on the first $7,500, 2.5% on the next $2,300, 3.5% on the next $4,600, 4.5% above $14,400); married filing separately uses the single schedule. The standard deduction is $12,700 joint, $9,350 head of household and $6,350 separate, plus $1,000 for each exemption.',
    sources: [
      ['Oklahoma Legislature: HB 2764 (2025), enrolled (68 O.S. § 2355(D), rates from 2026)', 'https://www.oklegislature.gov/cf_pdf/2025-26%20ENR/hB/HB2764%20ENR.PDF'],
      ['Oklahoma Tax Commission: Form 511 packet (standard deduction by filing status, $1,000 exemption)', 'https://oklahoma.gov/content/dam/ok/en/tax/documents/forms/individuals/current/511-Pkt.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2284.00', how: 'Taxable 75,000 - 14,700 = 60,300. 2,300 x 2.5% = 57.50; 4,600 x 3.5% = 161; 45,900 x 4.5% = 2,065.50. Tax 2,284.00.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5659.00', how: 'Taxable 135,300. 57.50 + 161 + 120,900 x 4.5% = 5,440.50. Tax 5,659.00.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2434.75', how: 'Taxable 75,000 - 11,350 = 63,650. 57.50 + 161 + 49,250 x 4.5% = 2,216.25. Tax 2,434.75.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2829.50', how: 'As single: taxable 67,650. 28.75 + 80.50 + 60,450 x 4.5% = 2,720.25. Tax 2,829.50.' },
    ],
  },

  OR: {
    byStatus: {
      // Standard deduction $5,820; Chart J; federal tax subtraction up to $8,750, phased out
      // from $250,000 to $290,000 of AGI; exemption credit 2 x $263 up to $200,000 of AGI.
      joint: {
        deduction: 5820,
        federalDeduction: OR_JOINT_FED_CAP,
        credits: [[200000, 526], [null, 0]],
        brackets: OR_CHART_J,
      },
      // Standard deduction $4,650 (estimate, see notes); Chart J; joint phase-out; credit for
      // the filer and one dependent up to $200,000.
      head: {
        deduction: 4650,
        federalDeduction: OR_JOINT_FED_CAP,
        credits: [[200000, 526], [null, 0]],
        brackets: OR_CHART_J,
      },
      // Single deduction, chart and credit; federal subtraction capped at half ($4,375),
      // phased out over the single AGI range.
      separate: {
        federalDeduction: { capTiers: [[124999, 4375], [129999, 3500], [134999, 2625], [139999, 1750], [144999, 875], [null, 0]] },
      },
    },
    byStatus2027: null,
    notes: 'Oregon generally follows the federal filing status. Joint filers, heads of household and surviving spouses use a rate chart with brackets twice as wide as single (4.75% to $9,100, 6.75% to $22,800, 8.75% to $250,000, 9.9% above), and can subtract federal income tax up to $8,750, phased out between $250,000 and $290,000 of AGI ($125,000 to $145,000 for single and separate filers, whose cap is halved to $4,375 when filing separately). The standard deduction is $5,820 joint, $4,650 head of household (the Department’s published estimate; its final 2026 withholding formulas do not list it) and $2,910 separate, and each exemption gives a $263 credit unless AGI exceeds $200,000 ($100,000 single or separate).',
    sources: [
      ['Oregon DOR: 2026 withholding tax formulas (married standard deduction $5,820, $8,750 cap and married phase-out, $263 credit)', 'https://www.oregon.gov/dor/forms/FormsPubs/withholding-tax-formulas_206-436_2026.pdf'],
      ['Oregon DOR: Publication OR-ESTIMATE 2026 (Chart J, estimated head-of-household standard deduction $4,650, exemption credit income limits)', 'https://www.oregon.gov/dor/forms/FormsPubs/publication-or-estimate_101-026_2026.pdf'],
      ['Oregon DOR: 2025 Form OR-40 instructions (Table 4 federal tax subtraction phase-out by filing status, Table 5 standard deduction, exemption credit worksheet)', 'https://www.oregon.gov/dor/forms/FormsPubs/form-or-40-inst_101-040-1_2025.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '4483.25', how: 'Federal tax (joint): taxable 42,800; 2,480 + 12% x 18,000 = 4,640. Taxable 75,000 - 5,820 - 4,640 = 64,540. 9,100 x 4.75% = 432.25; 13,700 x 6.75% = 924.75; 41,740 x 8.75% = 3,652.25; total 5,009.25 less credit 526. Tax 4,483.25.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '10686.13', how: 'Federal tax 11,600 + 22% x 17,000 = 15,340, capped at 8,750. Taxable 150,000 - 5,820 - 8,750 = 135,430. 432.25 + 924.75 + 112,630 x 8.75% = 9,855.13; total 11,212.13 less 526. Tax 10,686.13.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '4488.68', how: 'Federal tax (head, brackets only, no child credit): taxable 50,850; 1,770 + 12% x 33,150 = 5,748. Taxable 75,000 - 4,650 - 5,748 = 64,602. 432.25 + 924.75 + 41,802 x 8.75% = 3,657.68; total 5,014.68 less 526. Tax 4,488.68.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '5343.07', how: 'Federal tax (separate): taxable 58,900; 5,800 + 22% x 8,500 = 7,670, capped at 4,375. Taxable 75,000 - 2,910 - 4,375 = 67,715. 4,550 x 4.75% = 216.13; 6,850 x 6.75% = 462.38; 56,315 x 8.75% = 4,927.56; total 5,606.07 less 263. Tax 5,343.07.' },
    ],
  },

  PA: {
    byStatus: { joint: {}, head: {}, separate: {} },
    byStatus2027: null,
    notes: 'Pennsylvania taxes every filer at the same flat 3.07% with no deductions or exemptions, so a joint return simply adds both spouses’ income and owes the same as two separate returns. Pennsylvania has no head-of-household status (such filers file as single). Tax Forgiveness, which depends on family size, is not included for any status.',
    sources: [
      ['PA Department of Revenue: Tax rates', 'https://www.pa.gov/agencies/revenue/resources/tax-rates'],
      ['PA Department of Revenue: Personal Income Tax Guide, brief overview and filing requirements (filing statuses single, joint, separate)', 'https://www.pa.gov/agencies/revenue/forms-and-publications/pa-personal-income-tax-guide/brief-overview-and-filing-requirements'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2302.50', how: '75,000 x 3.07% = 2,302.50.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '4605.00', how: '150,000 x 3.07% = 4,605.00.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2302.50', how: '75,000 x 3.07% = 2,302.50.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2302.50', how: '75,000 x 3.07% = 2,302.50.' },
    ],
  },
};
Object.assign(marriedAll, married_e);
}

// Batch F
{
const married_f = {
  RI: {
    byStatus: {
      // $22,400 standard deduction + 2 x $5,250 exemptions = $32,900, cut in the same
      // four 20% steps of $7,450 between $261,000 and $290,800 as single.
      joint: { deduction: [[261000, 32900], [268450, 26320], [275900, 19740], [283350, 13160], [290800, 6580], [null, 0]] },
      // $16,800 standard deduction + 2 x $5,250 (filer and one dependent) = $27,300.
      head: { deduction: [[261000, 27300], [268450, 21840], [275900, 16380], [283350, 10920], [290800, 5460], [null, 0]] },
      // $11,200 + one $5,250 exemption: same as single.
      separate: {},
    },
    byStatus2027: null,
    notes: 'Rhode Island uses one rate schedule for every filing status and the same $261,000 to $290,800 phase-out range for the standard deduction and exemptions; only the standard deduction differs ($22,400 joint, $16,800 head of household, $11,200 single or separate for 2026), plus $5,250 for each person claimed. Married couples generally use the same filing status as on their federal return.',
    sources: [
      ['RI Division of Taxation: ADV 2025-22, inflation-adjusted amounts for Tax Year 2026 (standard deduction by filing status, exemption, phase-out range, uniform rate schedule)', 'https://tax.ri.gov/sites/g/files/xkgbur541/files/2025-11/ADV_2025_22_Inflation_Adjustments.pdf'],
      ['RI Division of Taxation: 2025 tax rate schedule and worksheets (same phase-out worksheet for all filing statuses)', 'https://tax.ri.gov/sites/g/files/xkgbur541/files/2026-01/2025%20Tax%20Rate%20and%20Worksheets.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1578.75', how: 'Deduction 22,400 + 2 x 5,250 = 32,900. Taxable 42,100 x 3.75% = 1,578.75.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '4741.76', how: 'Taxable 150,000 - 32,900 = 117,100. 82,050 x 3.75% = 3,076.88; 35,050 x 4.75% = 1,664.875 = 1,664.88. Tax 4,741.76 (schedule: 3,076.88 + 1,664.875 = 4,741.755).' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '1788.75', how: 'Deduction 16,800 + 2 x 5,250 = 27,300. Taxable 47,700 x 3.75% = 1,788.75.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2195.63', how: 'Same as single: deduction 11,200 + 5,250 = 16,450. Taxable 58,550 x 3.75% = 2,195.625 = 2,195.63.' },
    ],
  },

  SC: {
    byStatus: {
      // SCIAD $30,000 less $30,000 x (AGI - 80,000) / 110,000, reduction rounded down to $10.
      joint: { phaseOutDeduction: { max: 30000, start: 80000, end: 190000, roundDownTo: 10 } },
      // SCIAD $22,500 less $22,500 x (AGI - 60,000) / 82,500, plus the SC dependent
      // exemption for the one dependent ($4,930, the 2025 amount; 2026 not yet published).
      head: { deduction: 4930, phaseOutDeduction: { max: 22500, start: 60000, end: 142500, roundDownTo: 10 } },
      // Married filing separately gets the single SCIAD ($15,000, $40,000 to $95,000).
      separate: {},
    },
    byStatus2027: null,
    notes: 'South Carolina uses the same two brackets for every filing status, and you file with the same status as on your federal return; under Act 110 only the new income adjusted deduction differs: $30,000 for joint filers (phased out between $80,000 and $190,000), $22,500 for head of household ($60,000 to $142,500) and $15,000 for single or separate filers ($40,000 to $95,000). Head of household filers also deduct the South Carolina dependent exemption for their dependent; this uses the 2025 amount of $4,930 because the indexed 2026 amount is not published yet, and it leaves out the extra deduction for a dependent under age 6.',
    sources: [
      ['SC Department of Revenue: Information Letter #26-20 (Act 110 of 2026: SCIAD by filing status, brackets)', 'https://dor.sc.gov/sites/dor/files/policies/IL26-20.pdf'],
      ['SC General Assembly: H. 4216 (Act 110 of 2026), new Section 12-6-1140(15), dependent exemption left unchanged', 'https://www.scstatehouse.gov/sess126_2025-2026/bills/4216.htm'],
      ['SC Department of Revenue: 2025 SC1040 instructions (dependent exemption $4,930; same filing status as federal)', 'https://dor.sc.gov/sites/dor/files/forms/SC1040Instr_2025.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1378.50', how: 'AGI under 80,000: SCIAD 30,000. Taxable 45,000. 30,000 x 1.99% = 597.00; 15,000 x 5.21% = 781.50. Tax 1,378.50 (= 45,000 x 5.21% - 966).' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '6280.59', how: 'Reduction 30,000 x 70,000 / 110,000 = 19,090.91, rounded down to 19,090; SCIAD 10,910. Taxable 139,090. 597.00 + 109,090 x 5.21% = 5,683.589 = 5,683.59. Tax 6,280.59.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '1725.49', how: 'Reduction 22,500 x 15,000 / 82,500 = 4,090.91, rounded down to 4,090; SCIAD 18,410. Dependent exemption 4,930. Taxable 75,000 - 23,340 = 51,660. 597.00 + 21,660 x 5.21% = 1,128.486 = 1,128.49. Tax 1,725.49.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2657.03', how: 'Same as single: reduction 15,000 x 35,000 / 55,000 = 9,545.45, rounded down to 9,540; SCIAD 5,460. Taxable 69,540. 597.00 + 39,540 x 5.21% = 2,060.034 = 2,060.03. Tax 2,657.03.' },
    ],
  },

  UT: {
    byStatus: {
      // 6% of the $32,200 federal joint standard deduction = $1,932; base phase-out amount
      // for joint filers is twice the single amount ($36,426 for 2025).
      joint: { phaseCredit: { amount: 1932, over: 36426, pct: '1.3' } },
      // 6% x ($24,150 federal head-of-household standard deduction + $2,111 Utah personal
      // exemption for the one dependent) = 1,449.00 + 126.66 = 1,575.66; base $27,320.
      // NOTE: amount has cents; the engine needs the change described in `needs.head`.
      head: { phaseCredit: { amount: '1575.66', over: 27320, pct: '1.3' } },
      // Separate filers have Utah's "single filing status": 6% of $16,100 = $966, base $18,213.
      separate: {},
    },
    needs: {
      head: "phaseCredit.amount must accept dollars and cents ('1575.66'). In stateTax, change `dollars(p.amount)` to `moneyCents(p.amount)` in the phaseCredit block (moneyCents already handles whole numbers such as 966, so other states are unaffected). Algorithm: credit = 0.06 x (24,150 + 2,111) = 1,575.66, less 1.3% of (gross - 27,320) when positive, never below zero; tax = 4.45% x gross - credit, never below zero.",
    },
    byStatus2027: null,
    notes: 'Utah taxes every filing status at the same flat 4.45%; the taxpayer credit is 6% of the federal standard deduction for your status ($1,932 joint, $1,449 head of household, $966 single or separate for 2026) plus 6% of the Utah personal exemption for each dependent, reduced by 1.3% of income over a base amount ($36,426 joint, $27,320 head of household, $18,213 single or separate). The 2026 base amounts and the 2026 personal exemption ($2,111 per dependent for 2025) are not published yet, so the 2025 amounts are used; a married person filing separately uses the single amounts.',
    sources: [
      ['Utah Code 59-10-1018 (taxpayer tax credit: filing statuses, 6% of federal standard deduction and Utah personal exemption, 1.3% phase-out, joint base = 2 x single)', 'https://le.utah.gov/xcode/Title59/Chapter10/C59-10-S1018_2026050620260506.pdf'],
      ['Utah State Tax Commission: 2025 TC-40 instructions (base phase-out amounts by filing status, Utah personal exemption $2,111 per dependent)', 'https://files.tax.utah.gov/tax/forms/2025/tc-40inst.pdf'],
      ['Utah Legislature: SB 60 (2026), Income Tax Rate Amendments, enrolled (4.45%)', 'https://le.utah.gov/Session/2026/bills/enrolled/SB0060.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1906.96', how: 'Tax 75,000 x 4.45% = 3,337.50. Credit 1,932.00 - 1.3% x (75,000 - 36,426 = 38,574) = 1,932.00 - 501.46 = 1,430.54. Tax 1,906.96.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '6219.46', how: 'Tax 150,000 x 4.45% = 6,675.00. Credit 1,932.00 - 1.3% x 113,574 = 1,932.00 - 1,476.46 = 455.54. Tax 6,219.46.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2381.68', how: 'Tax 3,337.50. Credit 6% x (24,150 + 2,111) = 1,575.66, less 1.3% x (75,000 - 27,320 = 47,680) = 619.84, leaves 955.82. Tax 2,381.68. (Needs the phaseCredit cents change.)' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3109.73', how: 'Same as single: tax 3,337.50; credit 966.00 - 1.3% x 56,787 = 227.77. Tax 3,109.73.' },
    ],
  },

  VA: {
    byStatus: {
      // $17,500 married standard deduction + 2 x $930 exemptions.
      joint: { deduction: 19360 },
      // Virginia has no head-of-household status: filing status 1 (single), $8,750, plus
      // 2 x $930 (filer and one dependent).
      head: { deduction: 10610 },
      // One-half of the married standard deduction ($8,750) + one $930 exemption: same as single.
      separate: {},
    },
    needs: {
      joint: "Spouse Tax Adjustment (Form 760 line 17), a credit of up to $259 for joint filers when both spouses have income; it needs each spouse's own income, which a combined-wages calculator does not have. Exact algorithm (2025 STA worksheet): for each spouse, separate VAGI minus $930 (plus $800 per age/blind exemption); if either is 0 or less, no STA. Let T = joint taxable income, S = the smaller of the two amounts. If S > 17,000 and T > 34,000, STA = 259. Otherwise STA = tax(T) - [tax(min(S, T/2)) + tax(max(T - S, T/2))], capped at 259, where tax() is the rate schedule. Without the split, the override above assumes no STA (one earner, or the most conservative case).",
    },
    byStatus2027: {
      // 2027: $18,400 married standard deduction + 2 x $930.
      joint: { deduction: 20260 },
      // 2027: $9,200 single standard deduction + 2 x $930.
      head: { deduction: 11060 },
      // 2027: one-half of $18,400 = $9,200 + $930 = $10,130, same as the single rule2027.
      separate: {},
    },
    notes: 'Virginia uses one rate schedule for everyone. Joint filers get a $17,500 standard deduction for 2026 ($18,400 for 2027), separate filers half that, and head-of-household filers file as single with the $8,750 deduction ($9,200 for 2027); each person claimed adds a $930 exemption. Joint filers with two incomes can also claim the Spouse Tax Adjustment of up to $259, which is left out because it depends on how income is split between the spouses; married couples may also file separately on one combined return.',
    sources: [
      ['Code of Virginia § 58.1-322.03 (standard deduction for single and married filers, one-half for married filing separately)', 'https://law.lis.virginia.gov/vacode/title58.1/chapter3/section58.1-322.03/'],
      ['Virginia Tax: 2025 Form 760 instructions (filing statuses, head of household files as single, $930 per exemption, Spouse Tax Adjustment)', 'https://www.tax.virginia.gov/sites/default/files/vatax-pdf/2025-760-instructions.pdf'],
      ['Virginia Tax: Legislative summary 26-82 (standard deduction for 2027 to 2029)', 'https://www.tax.virginia.gov/laws-rules-decisions/legislative-summaries/26-82'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2941.80', how: 'Deduction 17,500 + 2 x 930 = 19,360. Taxable 55,640. 60 + 60 + 600 + 38,640 x 5.75% = 2,221.80. Tax 2,941.80 (no Spouse Tax Adjustment).' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '7254.30', how: 'Taxable 150,000 - 19,360 = 130,640. 720 + 113,640 x 5.75% = 6,534.30. Tax 7,254.30 (no Spouse Tax Adjustment).' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '3444.93', how: 'Files as single: 8,750 + 2 x 930 = 10,610. Taxable 64,390. 720 + 47,390 x 5.75% = 2,724.925 = 2,724.93. Tax 3,444.93.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3498.40', how: 'Same as single: 8,750 + 930 = 9,680. Taxable 65,320. 720 + 48,320 x 5.75% = 2,778.40. Tax 3,498.40.' },
    ],
  },

  VT: {
    byStatus: {
      // $15,700 standard deduction + 2 x $5,400 exemptions; 2026 joint brackets from the
      // 2026 married withholding table (annual) less its $11,775 offset.
      joint: {
        deduction: 26500,
        brackets: [{ upTo: 84700, pct: '3.35' }, { upTo: 204750, pct: '6.6' }, { upTo: 312050, pct: '7.6' }, { upTo: null, pct: '8.75' }],
      },
      // $11,800 standard deduction + 2 x $5,400 (filer and one dependent); Schedule Z
      // brackets are the 2025 ones (2026 not published).
      head: {
        deduction: 22600,
        brackets: [{ upTo: 66200, pct: '3.35' }, { upTo: 171000, pct: '6.6' }, { upTo: 276850, pct: '7.6' }, { upTo: null, pct: '8.75' }],
      },
      // $7,850 + one $5,400 exemption (same as single); Schedule Y-2 brackets are the 2025
      // ones (2026 not published).
      separate: {
        brackets: [{ upTo: 41250, pct: '3.35' }, { upTo: 99725, pct: '6.6' }, { upTo: 152000, pct: '7.6' }, { upTo: null, pct: '8.75' }],
      },
    },
    byStatus2027: null,
    notes: 'Vermont has a separate rate schedule for each filing status and a standard deduction of $15,700 for joint filers, $11,800 for head of household and $7,850 for single or separate filers in 2026, plus a $5,400 exemption for each person claimed. The 2026 return rate schedules are not published yet: the joint brackets come from the 2026 married withholding table (which matched the 2025 joint schedule exactly once its offset is removed), and the head-of-household and married-separate brackets are the 2025 schedules, which will rise by about 2.7% for 2026. The rule that tax is at least 3% of income above $150,000 never applies to a wage earner taking the standard deduction.',
    sources: [
      ['Vermont Department of Taxes: 2026 Fall Symposium slides (2026 standard deduction by filing status, $5,400 exemption)', 'https://tax.vermont.gov/sites/tax/files/documents/2026%20Fall%20Symposium%20-%20All%20Slides%20w%20alt%20text.pdf'],
      ['Vermont Department of Taxes: GB-1210, 2026 withholding tables (annual married percentage table: brackets over $11,775 offset)', 'https://tax.vermont.gov/sites/tax/files/documents/GB-1210-2026.pdf'],
      ['Vermont Department of Taxes: GB-1210, 2025 withholding tables (married table matches the 2025 joint schedule)', 'https://tax.vermont.gov/sites/tax/files/documents/GB-1210-2025.pdf'],
      ['Vermont Department of Taxes: 2025 Form IN-111 instructions (2025 rate schedules X, Y-1, Y-2, Z; personal exemptions)', 'https://tax.vermont.gov/sites/tax/files/documents/IN-111-Instr-2025.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '1624.75', how: 'Deduction 15,700 + 2 x 5,400 = 26,500. Taxable 48,500 x 3.35% = 1,624.75.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5398.25', how: 'Taxable 150,000 - 26,500 = 123,500. 84,700 x 3.35% = 2,837.45; 38,800 x 6.6% = 2,560.80. Tax 5,398.25 (above 3% of AGI = 4,500).' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '1755.40', how: 'Deduction 11,800 + 2 x 5,400 = 22,600. Taxable 52,400 x 3.35% = 1,755.40 (2025 Schedule Z bracket).' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2734.88', how: 'Deduction 7,850 + 5,400 = 13,250. Taxable 61,750. 41,250 x 3.35% = 1,381.875 = 1,381.88; 20,500 x 6.6% = 1,353.00. Tax 2,734.88 (2025 Schedule Y-2 brackets).' },
    ],
  },

  WI: {
    byStatus: {
      // $25,840 less 19.778% of income over $29,040 (gone at $159,690), plus 2 x $700.
      joint: {
        deduction: 1400,
        slidingDeduction: { max: 25840, tiers: [{ over: 29040, pct: '19.778' }] },
        brackets: [{ upTo: 20150, pct: '3.5' }, { upTo: 69260, pct: '4.4' }, { upTo: 443630, pct: '5.3' }, { upTo: null, pct: '7.65' }],
      },
      // $18,030 less 22.515% of income over $20,120 up to $58,827; above that the single
      // formula ($13,960 less 12% of income over $20,120). Plus 2 x $700 (filer and dependent).
      // Single brackets (Schedule A). See needs.head: above $58,827 this is $0.04 low.
      head: {
        deduction: 1400,
        slidingDeduction: { max: 18030, tiers: [{ over: 20120, pct: '22.515' }, { over: 58827, pct: '12' }] },
      },
      // $12,280 less 19.778% of income over $13,780 (gone at $75,869), plus $700.
      separate: {
        slidingDeduction: { max: 12280, tiers: [{ over: 13780, pct: '19.778' }] },
        brackets: [{ upTo: 10080, pct: '3.5' }, { upTo: 34630, pct: '4.4' }, { upTo: 221820, pct: '5.3' }, { upTo: null, pct: '7.65' }],
      },
    },
    needs: {
      head: "Exact 2026 head-of-household standard deduction (Form 1-ES schedule): income up to 20,119: 18,030; over 20,119 up to 58,827: 18,030 - 22.515% x (income - 20,120); over 58,827 up to 136,453: 13,960 - 12% x (income - 20,120); over 136,453: 0 (equivalently max(18,030 - 22.515% x excess, 13,960 - 12% x excess, 0) apart from the cents at the 58,827 seam). The two-tier slidingDeduction override reproduces this exactly up to 58,827 and gives a deduction $0.04 lower above it (9,315.12 instead of 9,315.16 at the seam, the gap held constant), so the tax can differ by at most 1 cent. Exact form: a slidingDeduction tier option that restarts from another full amount, e.g. { max: 13960, tiers: [{ over: 20120, pct: '12' }] } taken as the larger of the two deductions.",
    },
    byStatus2027: null,
    notes: 'Wisconsin has separate brackets for joint filers and for married people filing separately (head-of-household filers use the single brackets), and a sliding standard deduction for each status: $25,840 joint, $18,030 head of household and $12,280 separate for 2026, each shrinking as income rises; each person claimed adds a $700 exemption. Joint filers who both work may also claim the married couple credit (up to $480), which is left out here.',
    sources: [
      ['Wisconsin DOR: 2026 Form 1-ES instructions (2026 standard deduction schedules and tax rate schedules A, B and C; $700 exemptions)', 'https://www.revenue.wi.gov/TaxForms2026/2026-Form1-ES-Inst.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2320.05', how: 'Std deduction 25,840 - 19.778% x 45,960 (9,089.97) = 16,750.03; + 1,400 = 18,150.03. Taxable 56,849.97. 20,150 x 3.5% = 705.25; 36,699.97 x 4.4% = 1,614.80. Tax 2,320.05.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '6969.53', how: 'Std deduction 25,840 - 19.778% x 120,960 (23,923.47) = 1,916.53; + 1,400 = 3,316.53. Taxable 146,683.47. 705.25 + 49,110 x 4.4% (2,160.84) + 77,423.47 x 5.3% (4,103.44) = 6,969.53.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2906.42', how: 'Income over 58,827: std deduction 13,960 - 12% x 54,880 = 7,374.40; + 1,400 = 8,774.40. Taxable 66,225.60. 528.85 + 36,840 x 4.4% (1,620.96) + 14,275.60 x 5.3% (756.61) = 2,906.42. (Engine tiers give 7,374.36 and the same 2,906.42.)' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '3526.40', how: 'Std deduction 12,280 - 19.778% x 61,220 (12,108.09) = 171.91; + 700 = 871.91. Taxable 74,128.09. 10,080 x 3.5% = 352.80; 24,550 x 4.4% = 1,080.20; 39,498.09 x 5.3% = 2,093.40. Tax 3,526.40.' },
    ],
  },

  WV: {
    byStatus: {
      // Two $2,000 exemptions; same Rate Schedule I as single.
      joint: { deduction: 4000 },
      // Filer + one dependent: two $2,000 exemptions; Rate Schedule I.
      head: { deduction: 4000 },
      // One $2,000 exemption; Rate Schedule II (half-width brackets).
      separate: {
        brackets: [{ upTo: 5000, pct: '2.11' }, { upTo: 12500, pct: '2.81' }, { upTo: 20000, pct: '3.16' }, { upTo: 30000, pct: '4.22' }, { upTo: null, pct: '4.58' }],
      },
    },
    byStatus2027: null,
    notes: 'West Virginia taxes single, head-of-household and joint filers on the same rate schedule and married people filing separately on a schedule with brackets half as wide; there is no standard deduction, only $2,000 for each person claimed. Couples who file separate federal returns must file separately in West Virginia, and couples who file jointly federally may still choose to file separately for the state.',
    sources: [
      ['WV Tax Division: Personal income tax reduction (SB 392), 2026 rate schedules I and II', 'https://tax.wv.gov/Individuals/Pages/PersonalIncomeTaxReductionBill.aspx'],
      ['WV Tax Division: 2025 IT-140 instructions (filing status rules, $2,000 per exemption for you, spouse and dependents)', 'https://tax.wv.gov/Documents/PIT/2025/it140.PersonalIncomeTaxFormsAndInstructions.2025.pdf'],
    ],
    check: [
      { status: 'joint', year: '2026', gross: 75000, stateIncomeTax: '2454.30', how: 'Taxable 75,000 - 4,000 = 71,000. 1,950.50 + 11,000 x 4.58% (503.80) = 2,454.30.' },
      { status: 'joint', year: '2026', gross: 150000, stateIncomeTax: '5889.30', how: 'Taxable 146,000. 1,950.50 + 86,000 x 4.58% (3,938.80) = 5,889.30.' },
      { status: 'head', year: '2026', gross: 75000, stateIncomeTax: '2454.30', how: 'Taxable 75,000 - 4,000 = 71,000 on Schedule I: 2,454.30.' },
      { status: 'separate', year: '2026', gross: 75000, stateIncomeTax: '2944.65', how: 'Taxable 73,000 on Schedule II: 975.25 + 43,000 x 4.58% (1,969.40) = 2,944.65.' },
    ],
  },
};
Object.assign(marriedAll, married_f);
}

export const married = marriedAll;
