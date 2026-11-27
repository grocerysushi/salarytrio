// Take-home pay for country pages computed in JS rather than by the Wasm engine, because
// they take options the engine has no slot for (UK: Scottish bands, student loans,
// pensions). Integer pence/cents with BigInt, rounding each band and deduction half up,
// the same way the engine rounds. build.mjs inlines this file (without `export`) into those
// pages and imports it for the prerendered figures; test.mjs checks the rest-of-UK result
// against engine regime 2 for many salaries, so the two cannot drift apart.

function rd(n, d) { return (n * 2n + d) / (2n * d); }
function units(pct) {
  const [whole, frac = ''] = String(pct).split('.');
  return BigInt(whole) * 1000000n + BigInt(frac.padEnd(6, '0').slice(0, 6));
}
function pctOf(amount, pct) { return rd(amount * units(pct), 100000000n); }
function pounds(value) {
  const [whole, frac = ''] = String(value).split('.');
  return BigInt(whole) * 100n + BigInt((frac + '00').slice(0, 2));
}
function pos(n) { return n > 0n ? n : 0n; }
function bands(taxable, list) {
  let tax = 0n;
  let lower = 0n;
  for (const band of list) {
    const cap = band.upTo === null ? null : pounds(band.upTo);
    if (taxable > lower) tax += pctOf((cap === null || taxable < cap ? taxable : cap) - lower, band.pct);
    if (cap === null || taxable <= cap) break;
    lower = cap;
  }
  return tax;
}

// UK 2026/27 (6 April 2026 to 5 April 2027). HMRC "Rates and thresholds for employers
// 2026 to 2027"; Scottish bands on taxable income; student loan thresholds from the same page.
export const UK_2026 = {
  allowance: 12570,
  taperFrom: 100000,
  bands: {
    ruk: [{ upTo: 37700, pct: '20' }, { upTo: 125140, pct: '40' }, { upTo: null, pct: '45' }],
    scotland: [
      { upTo: 3967, pct: '19' },
      { upTo: 16956, pct: '20' },
      { upTo: 31092, pct: '21' },
      { upTo: 62430, pct: '42' },
      { upTo: 125140, pct: '45' },
      { upTo: null, pct: '48' },
    ],
  },
  ni: { from: 12570, upper: 50270, main: '8', above: '2' },
  loans: {
    1: { label: 'Student loan (Plan 1)', from: 26900, pct: '9' },
    2: { label: 'Student loan (Plan 2)', from: 29385, pct: '9' },
    4: { label: 'Student loan (Plan 4)', from: 33795, pct: '9' },
    5: { label: 'Student loan (Plan 5)', from: 25000, pct: '9' },
  },
  postgrad: { label: 'Postgraduate loan', from: 21000, pct: '6' },
};

// opts: { region: 'ruk' | 'scotland', loan: '' | '1' | '2' | '4' | '5', postgrad: bool,
//   pensionPct: '5', pensionType: 'sacrifice' | 'netpay' | 'ras' }
export function ukTax(gross, opts = {}) {
  const r = UK_2026;
  const pension = opts.pensionPct ? pctOf(gross, opts.pensionPct) : 0n;
  const type = opts.pensionType || 'sacrifice';
  const taxPay = type === 'ras' ? gross : pos(gross - pension);
  const niPay = type === 'sacrifice' ? pos(gross - pension) : gross;
  const allowance = pos(pounds(r.allowance) - pos(taxPay - pounds(r.taperFrom)) / 2n);
  const income = bands(pos(taxPay - allowance), r.bands[opts.region === 'scotland' ? 'scotland' : 'ruk']);
  const ni = pctOf(pos((niPay < pounds(r.ni.upper) ? niPay : pounds(r.ni.upper)) - pounds(r.ni.from)), r.ni.main)
    + pctOf(pos(niPay - pounds(r.ni.upper)), r.ni.above);
  const extras = [];
  const loan = r.loans[opts.loan];
  if (loan) extras.push({ label: loan.label, cents: pctOf(pos(niPay - pounds(loan.from)), loan.pct) });
  if (opts.postgrad) extras.push({ label: r.postgrad.label, cents: pctOf(pos(niPay - pounds(r.postgrad.from)), r.postgrad.pct) });
  if (pension > 0n) {
    const labels = { sacrifice: 'Pension (salary sacrifice)', netpay: 'Pension (net pay)', ras: 'Pension (relief at source, after 20% top-up)' };
    extras.push({ label: labels[type], cents: type === 'ras' ? pension - pctOf(pension, '20') : pension, pension: true });
  }
  return { income, social: ni, extras };
}

function min(a, b) { return a < b ? a : b; }

// Ireland. Revenue tax relief charts and USC rates (2026); DSP SW14 and the October 2026
// notice for PRSI (4.2% to 30 September, 4.35% from 1 October: 9 and 3 months of equal pay).
// 2027 is Budget 2027 as announced on 6 October 2026 (Finance (No.2) Bill 2026), with PRSI
// rising a further 0.15 points on 1 October 2027 under the PRSI roadmap.
export const IE = {
  2026: {
    band: 44000, credits: 4000,
    usc: [{ upTo: 12012, pct: '0.5' }, { upTo: 28700, pct: '2' }, { upTo: 70044, pct: '3' }, { upTo: null, pct: '8' }],
    prsi: [[9n, '4.2'], [3n, '4.35']],
  },
  2027: {
    band: 46500, credits: 4250,
    usc: [{ upTo: 12012, pct: '0.5' }, { upTo: 30300, pct: '2' }, { upTo: 70044, pct: '3' }, { upTo: null, pct: '8' }],
    prsi: [[9n, '4.35'], [3n, '4.5']],
  },
  uscExemptUpTo: 13000,
};
export function ieTax(gross, opts = {}) {
  const y = IE[opts.year === '2027' ? 2027 : 2026];
  const band = pounds(y.band);
  const income = pos(pctOf(min(gross, band), '20') + pctOf(pos(gross - band), '40') - pounds(y.credits));
  const usc = gross <= pounds(IE.uscExemptUpTo) ? 0n : bands(gross, y.usc);
  // PRSI on all pay once weekly pay is over €352, less a tapered credit up to €424 a week.
  const weekly = rd(gross, 52n);
  let prsi = 0n;
  if (weekly > 35200n) {
    prsi = y.prsi.reduce((sum, [months, pct]) => sum + pctOf(rd(gross * months, 12n), pct), 0n);
    if (weekly <= 42400n) prsi = pos(prsi - pos(1200n - rd(weekly - 35201n, 6n)) * 52n);
  }
  return { income, social: prsi, extras: [{ label: 'Universal Social Charge (USC)', cents: usc }] };
}

// Malta, single rates (MTCA tax rates 2026 and 2027, unchanged) and Class 1 social security
// for employees born from 1962 (MTCA tables): 10% of the basic weekly wage between the
// category limits, a flat amount below, a weekly maximum above; 52 weeks.
export const MT = {
  bands: [{ upTo: 12000, pct: '0' }, { upTo: 16000, pct: '15' }, { upTo: 60000, pct: '25' }, { upTo: null, pct: '35' }],
  ssc: {
    2026: { flatUpTo: 22944n, flat: 2294n, max: 5593n },
    2027: { flatUpTo: 23985n, flat: 2399n, max: 5743n },
  },
};
export function mtTax(gross, opts = {}) {
  const s = MT.ssc[opts.year === '2026' ? 2026 : 2027];
  const weekly = rd(gross, 52n);
  const week = gross === 0n ? 0n : weekly <= s.flatUpTo ? s.flat : min(pctOf(weekly, '10'), s.max);
  return { income: bands(gross, MT.bands), social: week * 52n, extras: [] };
}

// New Zealand 2026/27: IRD tax rates, ACC earners' levy 1.75% to $156,641, independent
// earner tax credit ($520, abating 13c per $1 from $66,000), KiwiSaver (default 3.5% from
// 1 April 2026) and student loan (12% over $24,128) as chosen.
export const NZ = {
  bands: [{ upTo: 15600, pct: '10.5' }, { upTo: 53500, pct: '17.5' }, { upTo: 78100, pct: '30' }, { upTo: 180000, pct: '33' }, { upTo: null, pct: '39' }],
  acc: { pct: '1.75', upTo: 156641 },
  ietc: { from: 24000, full: 66000, amount: 520, abate: '13' },
  loan: { from: 24128, pct: '12' },
};
export function nzTax(gross, opts = {}) {
  let ietc = 0n;
  if (gross >= pounds(NZ.ietc.from)) ietc = pos(pounds(NZ.ietc.amount) - pctOf(pos(gross - pounds(NZ.ietc.full)), NZ.ietc.abate));
  const income = pos(bands(gross, NZ.bands) - ietc);
  const acc = pctOf(min(gross, pounds(NZ.acc.upTo)), NZ.acc.pct);
  const extras = [];
  const ks = opts.kiwisaver ?? '3.5';
  if (ks && ks !== '0') extras.push({ label: `KiwiSaver (${ks}%)`, cents: pctOf(gross, ks), pension: true });
  if (opts.studentLoan) extras.push({ label: 'Student loan', cents: pctOf(pos(gross - pounds(NZ.loan.from)), NZ.loan.pct) });
  return { income, social: acc, extras };
}

// Singapore, year of assessment 2027 (2026 income): resident rates, earned income relief
// $1,000, and for citizens and permanent residents 20% employee CPF on ordinary wages up to
// $8,000 a month, which is deductible. CPF is savings, not tax, so it is left out of the
// effective tax rate.
export const SG = {
  bands: [
    { upTo: 20000, pct: '0' }, { upTo: 30000, pct: '2' }, { upTo: 40000, pct: '3.5' }, { upTo: 80000, pct: '7' },
    { upTo: 120000, pct: '11.5' }, { upTo: 160000, pct: '15' }, { upTo: 200000, pct: '18' }, { upTo: 240000, pct: '19' },
    { upTo: 280000, pct: '19.5' }, { upTo: 320000, pct: '20' }, { upTo: 500000, pct: '22' }, { upTo: 1000000, pct: '23' },
    { upTo: null, pct: '24' },
  ],
  earnedRelief: 1000,
  cpf: { pct: '20', yearlyWageCap: 96000 },
};
export function sgTax(gross, opts = {}) {
  const cpf = opts.cpf === 'no' ? 0n : pctOf(min(gross, pounds(SG.cpf.yearlyWageCap)), SG.cpf.pct);
  const chargeable = pos(gross - min(gross, pounds(SG.earnedRelief)) - cpf);
  return { income: bands(chargeable, SG.bands), social: cpf, socialSaving: true, extras: [] };
}

// South Africa, 1 March 2026 to 28 February 2027: SARS rates of tax, primary rebate R17,820
// (under 65), UIF 1% of pay up to R17,712 a month.
export const ZA = {
  bands: [
    { upTo: 245100, pct: '18' }, { upTo: 383100, pct: '26' }, { upTo: 530200, pct: '31' }, { upTo: 695800, pct: '36' },
    { upTo: 887000, pct: '39' }, { upTo: 1878600, pct: '41' }, { upTo: null, pct: '45' },
  ],
  rebate: 17820,
  uif: { pct: '1', yearlyCap: 212544 },
};
export function zaTax(gross) {
  return {
    income: pos(bands(gross, ZA.bands) - pounds(ZA.rebate)),
    social: pctOf(min(gross, pounds(ZA.uif.yearlyCap)), ZA.uif.pct),
    extras: [],
  };
}

// Canada, by province and territory: the CRA's payroll formulas (T4127) worked over a full
// year, so the figures are what comes off an employee's pay, not the year-end return
// (low-income tax reductions such as Ontario's LIFT credit come back at tax time).
// Federal: brackets, basic personal amount (phased out across the 29% bracket), Canada
// employment amount, base CPP and EI as credits at the lowest rate; enhanced CPP and CPP2
// are deductions. Outside Quebec this equals engine regime 3 to the cent (test.mjs).
// Provinces: brackets on the same taxable income, minus credits at the province's lowest
// rate (basic amount, base CPP, EI; Yukon also the employment amount), then Ontario's
// surtax, tax reduction and Health Premium, BC's tax reduction, Alberta's supplemental
// credit. NWT and Nunavut also take a 2% payroll tax from employees' pay.
// 2026 values: T4127 122nd edition (January 2026, rev. May 2026); BC, Newfoundland and
// Labrador and PEI changed mid-year, retroactive to January, and use the full-year values
// in the 123rd edition (July 2026), chapter 5.
export const CA = {
  // 2027: T4127 124th edition (January 2027). The base CPP rate falls to 4.75%; BC's
  // amounts stay at their 2026 values (indexing paused 2027-2030); Manitoba and PEI are not
  // indexed. Quebec's 2027 formulas are not out yet, so Quebec uses 2026 (CA_LATEST_QC).
  2027: {
    fed: {
      bands: [{ upTo: 60044, pct: '14' }, { upTo: 120088, pct: '20.5' }, { upTo: 186157, pct: '26' }, { upTo: 265203, pct: '29' }, { upTo: null, pct: '33' }],
      bpa: { max: 16879, min: 15214, from: 186157, to: 265203 },
      cea: 1540,
    },
    cpp: { exemption: 3500, ympe: 76700, yampe: 87400, base: '4.75', enhanced: '1', second: '4' },
    ei: { max: 70800, pct: '1.64' },
    prov: {
      NL: { bands: [{ upTo: 46152, pct: '8.7' }, { upTo: 92303, pct: '14.5' }, { upTo: 164792, pct: '15.8' }, { upTo: 230710, pct: '17.8' }, { upTo: 294734, pct: '19.8' }, { upTo: 589469, pct: '20.8' }, { upTo: 1178938, pct: '21.3' }, { upTo: null, pct: '21.8' }], bpa: 15495 },
      PE: { bands: [{ upTo: 33928, pct: '9.5' }, { upTo: 65820, pct: '13.47' }, { upTo: 106890, pct: '16.6' }, { upTo: 142520, pct: '17.62' }, { upTo: 200000, pct: '19' }, { upTo: null, pct: '20' }], bpa: 15000 },
      NS: { bands: [{ upTo: 32080, pct: '8.79' }, { upTo: 64160, pct: '14.95' }, { upTo: 100827, pct: '16.67' }, { upTo: 162624, pct: '17.5' }, { upTo: null, pct: '21' }], bpa: 12350 },
      NB: { bands: [{ upTo: 53693, pct: '9.4' }, { upTo: 107388, pct: '14' }, { upTo: 198902, pct: '16' }, { upTo: null, pct: '19.5' }], bpa: 14019 },
      ON: {
        bands: [{ upTo: 55023, pct: '5.05' }, { upTo: 110049, pct: '9.15' }, { upTo: 150000, pct: '11.16' }, { upTo: 220000, pct: '12.16' }, { upTo: null, pct: '13.16' }],
        bpa: 13261,
        surtax: [{ over: 5940, pct: '20' }, { over: 7603, pct: '36' }],
        reduction: 306,
      },
      MB: { bands: [{ upTo: 47000, pct: '10.8' }, { upTo: 100000, pct: '12.75' }, { upTo: null, pct: '17.4' }], bpa: 15780, bpaMb: { from: 200000, to: 400000 } },
      SK: { bands: [{ upTo: 55950, pct: '10.5' }, { upTo: 159856, pct: '12.5' }, { upTo: null, pct: '14.5' }], bpa: 21411 },
      AB: { bands: [{ upTo: 62424, pct: '8' }, { upTo: 157344, pct: '10' }, { upTo: 188813, pct: '12' }, { upTo: 251750, pct: '13' }, { upTo: 377625, pct: '14' }, { upTo: null, pct: '15' }], bpa: 23225, supplemental: { over: '4993.92', pct: '25' } },
      BC: { bands: [{ upTo: 50363, pct: '5.6' }, { upTo: 100728, pct: '7.7' }, { upTo: 115648, pct: '10.5' }, { upTo: 140430, pct: '12.29' }, { upTo: 190405, pct: '14.7' }, { upTo: 265545, pct: '16.8' }, { upTo: null, pct: '20.5' }], bpa: 13216, reduction: { max: 690, from: 25570, pct: '3.56' } },
      YT: { bands: [{ upTo: 60044, pct: '6.4' }, { upTo: 120088, pct: '9' }, { upTo: 186157, pct: '10.9' }, { upTo: 500000, pct: '12.8' }, { upTo: null, pct: '15' }], bpaFederal: true, cea: true },
      NT: { bands: [{ upTo: 54381, pct: '5.9' }, { upTo: 108765, pct: '8.6' }, { upTo: 176827, pct: '12.2' }, { upTo: null, pct: '14.05' }], bpa: 18672, payrollTax: '2' },
      NU: { bands: [{ upTo: 57252, pct: '4' }, { upTo: 114503, pct: '7' }, { upTo: 186156, pct: '9' }, { upTo: null, pct: '11.5' }], bpa: 20170, payrollTax: '2' },
    },
  },
  2026: {
    fed: {
      bands: [{ upTo: 58523, pct: '14' }, { upTo: 117045, pct: '20.5' }, { upTo: 181440, pct: '26' }, { upTo: 258482, pct: '29' }, { upTo: null, pct: '33' }],
      bpa: { max: 16452, min: 14829, from: 181440, to: 258482 },
      cea: 1501,
    },
    cpp: { exemption: 3500, ympe: 74600, yampe: 85000, base: '4.95', enhanced: '1', second: '4' },
    ei: { max: 68900, pct: '1.63' },
    prov: {
      NL: { bands: [{ upTo: 44678, pct: '8.7' }, { upTo: 89354, pct: '14.5' }, { upTo: 159528, pct: '15.8' }, { upTo: 223340, pct: '17.8' }, { upTo: 285319, pct: '19.8' }, { upTo: 570638, pct: '20.8' }, { upTo: 1141275, pct: '21.3' }, { upTo: null, pct: '21.8' }], bpa: 13094 },
      PE: { bands: [{ upTo: 33928, pct: '9.5' }, { upTo: 65820, pct: '13.47' }, { upTo: 106890, pct: '16.6' }, { upTo: 142520, pct: '17.62' }, { upTo: 200000, pct: '19' }, { upTo: null, pct: '20' }], bpa: 15000 },
      NS: { bands: [{ upTo: 30995, pct: '8.79' }, { upTo: 61991, pct: '14.95' }, { upTo: 97417, pct: '16.67' }, { upTo: 157124, pct: '17.5' }, { upTo: null, pct: '21' }], bpa: 11932 },
      NB: { bands: [{ upTo: 52333, pct: '9.4' }, { upTo: 104666, pct: '14' }, { upTo: 193861, pct: '16' }, { upTo: null, pct: '19.5' }], bpa: 13664 },
      ON: {
        bands: [{ upTo: 53891, pct: '5.05' }, { upTo: 107785, pct: '9.15' }, { upTo: 150000, pct: '11.16' }, { upTo: 220000, pct: '12.16' }, { upTo: null, pct: '13.16' }],
        bpa: 12989,
        surtax: [{ over: 5818, pct: '20' }, { over: 7446, pct: '36' }],
        reduction: 300,
      },
      MB: { bands: [{ upTo: 47000, pct: '10.8' }, { upTo: 100000, pct: '12.75' }, { upTo: null, pct: '17.4' }], bpa: 15780, bpaMb: { from: 200000, to: 400000 } },
      SK: { bands: [{ upTo: 54532, pct: '10.5' }, { upTo: 155805, pct: '12.5' }, { upTo: null, pct: '14.5' }], bpa: 20381 },
      AB: { bands: [{ upTo: 61200, pct: '8' }, { upTo: 154259, pct: '10' }, { upTo: 185111, pct: '12' }, { upTo: 246813, pct: '13' }, { upTo: 370220, pct: '14' }, { upTo: null, pct: '15' }], bpa: 22769, supplemental: { over: '4896', pct: '25' } },
      BC: { bands: [{ upTo: 50363, pct: '5.6' }, { upTo: 100728, pct: '7.7' }, { upTo: 115648, pct: '10.5' }, { upTo: 140430, pct: '12.29' }, { upTo: 190405, pct: '14.7' }, { upTo: 265545, pct: '16.8' }, { upTo: null, pct: '20.5' }], bpa: 13216, reduction: { max: 690, from: 25570, pct: '3.56' } },
      YT: { bands: [{ upTo: 58523, pct: '6.4' }, { upTo: 117045, pct: '9' }, { upTo: 181440, pct: '10.9' }, { upTo: 500000, pct: '12.8' }, { upTo: null, pct: '15' }], bpaFederal: true, cea: true },
      NT: { bands: [{ upTo: 53003, pct: '5.9' }, { upTo: 106009, pct: '8.6' }, { upTo: 172346, pct: '12.2' }, { upTo: null, pct: '14.05' }], bpa: 18198, payrollTax: '2' },
      NU: { bands: [{ upTo: 55801, pct: '4' }, { upTo: 111602, pct: '7' }, { upTo: 181439, pct: '9' }, { upTo: null, pct: '11.5' }], bpa: 19659, payrollTax: '2' },
      // Quebec: Revenu Québec TP-1015.F-V (2026-01) and Principal Changes for 2026; federal
      // side from T4127 (K2Q, F5Q, the 16.5% abatement). QPP replaces CPP, QPIP is added and
      // EI is charged at Quebec's lower rate.
      QC: {
        bands: [{ upTo: 54345, pct: '14' }, { upTo: 108680, pct: '19' }, { upTo: 132245, pct: '24' }, { upTo: null, pct: '25.75' }],
        bpa: 18952,
        quebec: {
          worker: { pct: '6', max: 1450 },
          qpp: { base: '5.3', additional: '1', second: '4' },
          qpip: { pct: '0.43', max: 103000 },
          ei: '1.3',
          abatement: '16.5',
        },
      },
    },
  },
};

export const CA_PROVINCES = {
  NL: 'Newfoundland and Labrador', PE: 'Prince Edward Island', NS: 'Nova Scotia', NB: 'New Brunswick',
  QC: 'Quebec', ON: 'Ontario', MB: 'Manitoba', SK: 'Saskatchewan', AB: 'Alberta', BC: 'British Columbia',
  YT: 'Yukon', NT: 'Northwest Territories', NU: 'Nunavut',
};

export const CA_YEARS = Object.keys(CA).sort().reverse();
export const CA_LATEST_QC = CA_YEARS.find((year) => CA[year].prov.QC);

function caFederalBpa(taxable, b) {
  const max = pounds(b.max); const lo = pounds(b.min); const from = pounds(b.from); const to = pounds(b.to);
  if (taxable <= from) return max;
  if (taxable >= to) return lo;
  return max - rd((taxable - from) * (max - lo), to - from);
}

// Ontario Health Premium on taxable income: [over, base, cap] for each step, 6% then 25%.
const OHP = [[200000, 750, 900, '25'], [72000, 600, 750, '25'], [48000, 450, 600, '25'], [36000, 300, 450, '6'], [20000, 0, 300, '6']];
function caOhp(taxable) {
  for (const [over, base, cap, pct] of OHP) {
    if (taxable > pounds(over)) return min(pounds(cap), pounds(base) + pctOf(taxable - pounds(over), pct));
  }
  return 0n;
}

// Quebec: QPP (base 5.3% plus 1% first additional, 4% second additional), QPIP and EI at
// Quebec's rate. Federal: the additional QPP is deducted; base QPP, EI and QPIP are credits;
// tax is then cut by the 16.5% Quebec abatement. Quebec: the 6% deduction for workers and
// the additional QPP come off income; the basic personal amount is the only credit.
function caQuebec(gross, y, p) {
  const q = p.quebec;
  const c = y.cpp;
  const pensionable = pos(min(gross, pounds(c.ympe)) - pounds(c.exemption));
  const qppBase = pctOf(pensionable, q.qpp.base);
  const qppAdditional = pctOf(pensionable, q.qpp.additional);
  const qpp2 = pctOf(pos(min(gross, pounds(c.yampe)) - pounds(c.ympe)), q.qpp.second);
  const ei = pctOf(min(gross, pounds(y.ei.max)), q.ei);
  const qpip = pctOf(min(gross, pounds(q.qpip.max)), q.qpip.pct);
  const fedTaxable = pos(gross - qppAdditional - qpp2);
  const fedBpa = caFederalBpa(fedTaxable, y.fed.bpa);
  const fedCredits = pctOf(fedBpa + qppBase + ei + qpip + min(fedTaxable, pounds(y.fed.cea)), y.fed.bands[0].pct);
  const fedBasic = pos(bands(fedTaxable, y.fed.bands) - fedCredits);
  const federal = fedBasic - pctOf(fedBasic, q.abatement);
  const worker = min(pctOf(gross, q.worker.pct), pounds(q.worker.max));
  const qcTaxable = pos(gross - worker - qppAdditional - qpp2);
  const quebec = pos(bands(qcTaxable, p.bands) - pctOf(pounds(p.bpa), p.bands[0].pct));
  return {
    income: federal,
    social: qppBase + qppAdditional + qpp2 + ei,
    extras: [{ label: 'Quebec income tax', cents: quebec }, { label: 'QPIP', cents: qpip }],
  };
}

// opts: { province: 'ON' (default), year: '2026' }
export function caTax(gross, opts = {}) {
  const code = opts.province && CA_PROVINCES[opts.province] ? opts.province : 'ON';
  const year = opts.year && CA[opts.year] ? opts.year : CA_YEARS[0];
  const y = CA[code === 'QC' && !CA[year].prov.QC ? CA_LATEST_QC : year];
  const p = y.prov[code];
  if (p.quebec) return caQuebec(gross, y, p);
  const c = y.cpp;
  const pensionable = pos(min(gross, pounds(c.ympe)) - pounds(c.exemption));
  const cppBase = pctOf(pensionable, c.base);
  const cppEnhanced = pctOf(pensionable, c.enhanced);
  const cpp2 = pctOf(pos(min(gross, pounds(c.yampe)) - pounds(c.ympe)), c.second);
  const ei = pctOf(min(gross, pounds(y.ei.max)), y.ei.pct);
  const taxable = pos(gross - cppEnhanced - cpp2);

  const fedBpa = caFederalBpa(taxable, y.fed.bpa);
  const fedCredits = pctOf(fedBpa + cppBase + ei + min(taxable, pounds(y.fed.cea)), y.fed.bands[0].pct);
  const federal = pos(bands(taxable, y.fed.bands) - fedCredits);

  let bpa = p.bpaFederal ? fedBpa : pounds(p.bpa);
  if (p.bpaMb) {
    const from = pounds(p.bpaMb.from); const to = pounds(p.bpaMb.to);
    if (taxable >= to) bpa = 0n;
    else if (taxable > from) bpa -= rd((taxable - from) * pounds(p.bpa), to - from);
  }
  const lowest = p.bands[0].pct;
  const credits = pctOf(bpa + cppBase + ei, lowest) + (p.cea ? pctOf(min(gross, pounds(y.fed.cea)), lowest) : 0n);
  const supplemental = p.supplemental ? pctOf(pos(credits - pounds(p.supplemental.over)), p.supplemental.pct) : 0n;
  const basic = pos(bands(taxable, p.bands) - credits - supplemental);
  const name = CA_PROVINCES[code];
  const extras = [];
  if (code === 'ON') {
    const surtax = p.surtax.reduce((sum, s) => sum + pctOf(pos(basic - pounds(s.over)), s.pct), 0n);
    const before = basic + surtax;
    const reduction = pos(min(before, pounds(p.reduction) * 2n - before));
    extras.push({ label: 'Ontario income tax', cents: before - reduction });
    extras.push({ label: 'Ontario Health Premium', cents: caOhp(taxable) });
  } else if (p.reduction) {
    const r = p.reduction;
    const cut = taxable <= pounds(r.from) ? pounds(r.max) : pos(pounds(r.max) - pctOf(taxable - pounds(r.from), r.pct));
    extras.push({ label: `${name} income tax`, cents: pos(basic - cut) });
  } else {
    extras.push({ label: `${name} income tax`, cents: basic });
  }
  if (p.payrollTax) extras.push({ label: `${code === 'NT' ? 'NWT' : 'Nunavut'} payroll tax`, cents: pctOf(gross, p.payrollTax) });
  return { income: federal, social: cppBase + cppEnhanced + cpp2 + ei, extras };
}

const COUNTRY_TAX = { UK: ukTax, IE: ieTax, MT: mtTax, NZ: nzTax, SG: sgTax, ZA: zaTax, CA: caTax };

// The same figures the engine's calc_tax gives, from a country function: net per year,
// month, bi-weekly and hour (rounded half up as the engine does), effective rate on taxes
// and loan repayments (not pension) and the marginal rate of those on the next 100 of pay.
export function countryTakeHome(code, gross, opts, hours100, weeks) {
  const fn = COUNTRY_TAX[code];
  const r = fn(gross, opts);
  const deductions = r.income + r.social + r.extras.reduce((sum, e) => sum + e.cents, 0n);
  const taxes = (x) => x.income + (x.socialSaving ? 0n : x.social) + x.extras.filter((e) => !e.pension).reduce((sum, e) => sum + e.cents, 0n);
  const net = gross - deductions;
  const next = fn(gross + 10000n, opts);
  const bp = (v) => `${v / 100n}.${(v % 100n).toString().padStart(2, '0')}`;
  const text = (v) => {
    const neg = v < 0n; const a = neg ? -v : v;
    return `${neg ? '-' : ''}${(a / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${(a % 100n).toString().padStart(2, '0')}`;
  };
  return {
    gross: text(gross),
    tax: text(r.income),
    social: text(r.social),
    payroll: r.extras.map((e) => ({ label: e.label, amount: text(e.cents) })),
    year: text(net),
    month: text(rd(net, 12n)),
    biweekly: text(rd(net * 2n, BigInt(weeks))),
    hourly: text(rd(net * 100n, BigInt(hours100) * BigInt(weeks))),
    effective: gross > 0n ? bp(rd(taxes(r) * 10000n, gross)) : '0.00',
    marginal: bp(taxes(next) - taxes(r)),
  };
}
