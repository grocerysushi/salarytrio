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

const COUNTRY_TAX = { UK: ukTax };

// The same figures the engine's calc_tax gives, from a country function: net per year,
// month, bi-weekly and hour (rounded half up as the engine does), effective rate on taxes
// and loan repayments (not pension) and the marginal rate of those on the next 100 of pay.
export function countryTakeHome(code, gross, opts, hours100, weeks) {
  const fn = COUNTRY_TAX[code];
  const r = fn(gross, opts);
  const deductions = r.income + r.social + r.extras.reduce((sum, e) => sum + e.cents, 0n);
  const taxes = (x) => x.income + x.social + x.extras.filter((e) => !e.pension).reduce((sum, e) => sum + e.cents, 0n);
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
