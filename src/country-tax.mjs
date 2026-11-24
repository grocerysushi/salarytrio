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
function pounds(value) { return BigInt(value) * 100n; }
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

const COUNTRY_TAX = { UK: ukTax, IE: ieTax, MT: mtTax, NZ: nzTax, SG: sgTax, ZA: zaTax };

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
