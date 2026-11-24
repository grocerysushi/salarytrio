// Federal income tax brackets and related figures for the /2027-tax-brackets page, copied
// from IRS Rev. Proc. 2026-35 (tax year 2027, released 5 November 2026) and Rev. Proc.
// 2025-32 (tax year 2026). `bases` are the "plus" amounts printed in the IRS tables; test.mjs
// checks that they equal the bracket arithmetic (so a mistyped threshold fails) and that the
// single tables equal what the Wasm engine charges (regime 8 = 2027, regime 1 = 2026).

export const RATES = ['10', '12', '22', '24', '32', '35', '37'];

export const STATUSES = [
  ['single', 'Single'],
  ['joint', 'Married filing jointly'],
  ['head', 'Head of household'],
  ['separate', 'Married filing separately'],
];

export const FEDERAL_YEARS = {
  2027: {
    source: ['IRS Rev. Proc. 2026-35 (tax year 2027)', 'https://www.irs.gov/pub/irs-drop/rp-26-35.pdf'],
    release: ['IRS: Tax inflation adjustments for tax year 2027', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
    // Upper limit of each bracket from 10% to 35%; 37% applies above the last.
    brackets: {
      single: [12800, 52025, 109125, 208325, 264550, 661375],
      joint: [25600, 104050, 218250, 416650, 529100, 793650],
      head: [18250, 69650, 109100, 208300, 264550, 661350],
      separate: [12800, 52025, 109125, 208325, 264550, 396825],
    },
    bases: {
      single: ['1280.00', '5987.00', '18549.00', '42357.00', '60349.00', '199237.75'],
      joint: ['2560.00', '11974.00', '37098.00', '84714.00', '120698.00', '213290.50'],
      head: ['1825.00', '7993.00', '16672.00', '40480.00', '58480.00', '197360.00'],
      separate: ['1280.00', '5987.00', '18549.00', '42357.00', '60349.00', '106645.25'],
    },
    standard: { single: 16600, joint: 33200, head: 24925, separate: 16600 },
    aged: { married: 1700, unmarried: 2100 },
    capitalGains: {
      single: [51050, 563200], joint: [102100, 633600], head: [68350, 598400], separate: [51050, 316800],
    },
    childCredit: 2300,
    childRefundable: 1800,
    ssBase: 192300,
  },
  2026: {
    source: ['IRS Rev. Proc. 2025-32 (tax year 2026)', 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf'],
    release: ['IRS: Tax inflation adjustments for tax year 2026', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
    brackets: {
      single: [12400, 50400, 105700, 201775, 256225, 640600],
      joint: [24800, 100800, 211400, 403550, 512450, 768700],
      head: [17700, 67450, 105700, 201750, 256200, 640600],
      separate: [12400, 50400, 105700, 201775, 256225, 384350],
    },
    bases: {
      single: ['1240.00', '5800.00', '17966.00', '41024.00', '58448.00', '192979.25'],
      joint: ['2480.00', '11600.00', '35932.00', '82048.00', '116896.00', '206583.50'],
      head: ['1770.00', '7740.00', '16155.00', '39207.00', '56631.00', '191171.00'],
      separate: ['1240.00', '5800.00', '17966.00', '41024.00', '58448.00', '103291.75'],
    },
    standard: { single: 16100, joint: 32200, head: 24150, separate: 16100 },
    aged: { married: 1650, unmarried: 2050 },
    capitalGains: {
      single: [49450, 545500], joint: [98900, 613700], head: [66200, 579600], separate: [49450, 306850],
    },
    childCredit: 2200,
    childRefundable: 1700,
    ssBase: 184500,
  },
};

// Tax on a taxable income (whole dollars or cents as a number), bracket by bracket, in cents.
export function bracketTax(taxableCents, limits) {
  let tax = 0;
  let lower = 0;
  for (let i = 0; i < RATES.length; i += 1) {
    const upper = i < limits.length ? limits[i] * 100 : Infinity;
    if (taxableCents > lower) tax += Math.round((Math.min(taxableCents, upper) - lower) * Number(RATES[i]) / 100);
    if (taxableCents <= upper) break;
    lower = upper;
  }
  return tax;
}
