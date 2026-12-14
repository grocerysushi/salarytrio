import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const siteUrl = 'https://salarytrio.com';
const { currencies } = JSON.parse(readFileSync(join(root, 'src', 'currencies.json'), 'utf8'));

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const codes = new Set();
const options = currencies.map(([code, rawName, precision]) => {
  const name = typeof rawName === 'string' ? rawName.trim() : '';
  if (!/^[A-Z]{3}$/.test(code) || !name || codes.has(code) || !Number.isInteger(precision) || precision < 0 || precision > 4) {
    throw new Error(`Invalid entry in the currency catalog for ${code}.`);
  }
  codes.add(code);
  const selected = code === 'USD' ? ' selected' : '';
  return `<option value="${code}" data-precision="${precision}"${selected}>${code} · ${escapeHtml(name)}</option>`;
});
if (!codes.has('USD')) throw new Error('The currency catalog must include USD.');
const currencyOptionsHtml = options.join('\n        ');

function hasWasmTarget(rustcBin) {
  const res = spawnSync(rustcBin, ['--print', 'target-libdir', '--target', 'wasm32-unknown-unknown'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  if (res.status !== 0) return false;
  const dir = (res.stdout || '').trim();
  return Boolean(dir) && existsSync(dir);
}

function resolveRustc() {
  const candidates = [];
  if (process.env.RUSTC) candidates.push(process.env.RUSTC);
  const bin = process.platform === 'win32' ? 'rustc.exe' : 'rustc';
  const cargoRustc = join(homedir(), '.cargo', 'bin', bin);
  if (existsSync(cargoRustc)) candidates.push(cargoRustc);
  candidates.push('rustc');
  for (const candidate of candidates) {
    if (hasWasmTarget(candidate)) return candidate;
  }
  return null;
}

const wasmPath = join(root, 'src', 'converter.wasm');
const rustc = resolveRustc();
if (rustc) {
  try {
    execFileSync(rustc, [
      '--target', 'wasm32-unknown-unknown',
      '--crate-type', 'cdylib',
      '--edition', '2021',
      '-C', 'opt-level=z',
      '-C', 'panic=abort',
      '-C', 'lto=fat',
      '-C', 'strip=symbols',
      '-C', 'link-arg=-zstack-size=16384',
      join(root, 'src', 'converter.rs'),
      '-o', wasmPath,
    ], { stdio: 'inherit' });
  } catch (error) {
    // The compile can fail for reasons outside the code (a Windows Application Control policy
    // blocking the rust-lld linker, for one). The committed converter.wasm is safe to use only
    // if converter.rs is unchanged since that commit; otherwise the engine would be stale.
    for (const f of readdirSync(join(root, 'src')).filter((name) => name.endsWith('.rcgu.o'))) unlinkSync(join(root, 'src', f));
    const unchanged = spawnSync('git', ['diff', '--quiet', 'HEAD', '--', 'src/converter.rs', 'src/converter.wasm'], { cwd: root }).status === 0;
    if (!unchanged || !existsSync(wasmPath)) throw error;
    console.warn('rustc could not build converter.wasm; converter.rs is unchanged since the last commit, so using the committed src/converter.wasm.');
  }
} else if (!existsSync(wasmPath)) {
  throw new Error('rustc not found and precompiled src/converter.wasm is missing.');
} else {
  // Say so loudly: this binary is only as current as the last local build that was committed.
  console.warn('rustc with the wasm32-unknown-unknown target was not found; using the committed src/converter.wasm as-is.');
}

const wasm = readFileSync(wasmPath);
new WebAssembly.Module(wasm);
const wasmBase64 = wasm.toString('base64');

const inputHelpers = readFileSync(join(root, 'src', 'input-helpers.js'), 'utf8').trimEnd();

const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const wasmPages = [
  'index.html',
  'compare-job-offers.html',
  'pay-raise-calculator.html',
  'overtime-calculator.html',
  'freelance-rate-calculator.html',
  'embed.html',
];

// Google Analytics 4 on every page except the embed (which runs on other people's sites).
// Visitors in the EEA, UK and Switzerland start with every storage type denied, so GA sets
// no cookies for them until a consent tool grants it. The page and referrer addresses are
// sent with every query parameter except campaign tags (utm_*, gclid) removed, so amounts in
// a shared link (?yearly=80000) never reach Analytics. This must use gtag('set'): a
// page_location passed to gtag('config') is ignored by the automatic page_view.
// Keep src/privacy.html in step with this.
const GA_MEASUREMENT_ID = 'G-2LV38W3MPB';
// Google's consent tool (AdSense Privacy & messaging, a Google-certified TCF CMP) shows the
// "European regulations" message set up in AdSense to visitors in the EEA, UK and Switzerland
// and, with consent mode turned on there, updates the gtag consent states below. It must be
// the same publisher as src/ads.txt.
const ADSENSE_PUBLISHER_ID = readFileSync(join(root, 'src', 'ads.txt'), 'utf8').match(/pub-\d+/)[0];
const consentRegions = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT',
  'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO',
  'GB', 'CH',
];
const analyticsSnippet = `  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('consent', 'default', {
      ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied',
      region: ${JSON.stringify(consentRegions).replaceAll('"', "'")}
    });
    function gaUrl(href) {
      try {
        const url = new URL(href);
        const kept = new URLSearchParams();
        for (const [name, value] of url.searchParams) if (/^(utm_|gclid$|gbraid$|wbraid$)/.test(name)) kept.append(name, value);
        url.search = kept.toString();
        url.hash = '';
        return url.href;
      } catch { return ''; }
    }
    gtag('set', { page_location: gaUrl(location.href), page_referrer: gaUrl(document.referrer) });
    gtag('js', new Date());
    gtag('config', '${GA_MEASUREMENT_ID}');
  </script>
  <script async src="https://fundingchoicesmessages.google.com/i/${ADSENSE_PUBLISHER_ID}?ers=1"></script>
  <script>(function() {function signalGooglefcPresent() {if (!window.frames['googlefcPresent']) {if (document.body) {const iframe = document.createElement('iframe'); iframe.style = 'width: 0; height: 0; border: none; z-index: -1000; left: -1000px; top: -1000px;'; iframe.style.display = 'none'; iframe.name = 'googlefcPresent'; document.body.appendChild(iframe);} else {setTimeout(signalGooglefcPresent, 0);}}}signalGooglefcPresent();})();</script>
`;
function withAnalytics(file, html) {
  if (!file.endsWith('.html') || file === 'embed.html') return html;
  html = withSiteChrome(file, html);
  // A design preview must not send test visits to the production analytics property.
  if (process.env.VERCEL_ENV === 'preview') return html;
  if (html.split('</head>').length !== 2) throw new Error(`Expected one </head> in ${file}`);
  return html.replace('</head>', `${analyticsSnippet}</head>`);
}

// Shared site chrome: one header (with menus for the country pages and tools) and one
// footer on every page except the embed, plus src/site.css after each page's own styles.
// Pages keep their own <header class="masthead"> and <footer class="page-footer"> in
// source; the build swaps them, keeping any currency picker and the footer's note.
const { countries, TAX_CHECKED } = await import(pathToFileURL(join(root, 'src', 'take-home-countries.mjs')).href);
const siteCss = readFileSync(join(root, 'src', 'site.css'), 'utf8');
const toolCss = readFileSync(join(root, 'src', 'tool.css'), 'utf8');
const { states, STATES_CHECKED } = await import(pathToFileURL(join(root, 'src', 'us-states.mjs')).href);
const STATES_HUB = '/state-paycheck-calculators';
// "all 50 states and DC" once every jurisdiction is in; "24 states" before that.
const ALL_STATES = states.length === 51 && states.some((s) => s.abbr === 'DC');
const statesPhrase = ALL_STATES ? 'all 50 states and DC' : `${states.length} states`;
const statesHere = ALL_STATES ? 'the 50 states and DC' : `the ${states.length} states here`;
const US_EXAMPLES = ['30000', '40000', '50000', '60000', '75000', '100000', '125000', '150000', '200000', '250000'];
const HOURLY_PAGES = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];
const YEARLY_PAGES = [20000, 25000, 30000, 35000, 40000, 45000, 50000, 55000, 60000, 65000, 70000, 75000, 80000, 85000, 90000, 95000, 100000, 105000, 110000, 115000, 120000, 125000, 130000, 135000, 140000, 145000, 150000, 160000, 175000, 180000, 200000, 250000, 300000];
const YEARLY_PAGE_SET = new Set(YEARLY_PAGES);
const usSources = [
  ['IRS: Tax inflation adjustments for tax year 2027', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
  ['IRS: Tax inflation adjustments for tax year 2026', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
  ['SSA: Contribution and benefit base', 'https://www.ssa.gov/oact/cola/cbb.html'],
];
// "Florida, Nevada and Texas"; a long tie is cut to "Florida, Nevada and five other states".
function listText(names) {
  return new Intl.ListFormat('en-GB', { style: 'long', type: 'conjunction' }).format(names);
}
function tiedText(names) {
  const words = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  return names.length <= 3 ? listText(names) : `${names[0]}, ${names[1]} and ${words[names.length - 2] ?? names.length - 2} other states`;
}
function usd(dollarsValue) {
  return `$${Number(dollarsValue).toLocaleString('en-US')}`;
}
function bandRows(brackets) {
  let lower = 0;
  return brackets.map((band) => {
    const range = band.upTo === null ? `Over ${usd(lower)}` : lower === 0 ? `Up to ${usd(band.upTo)}` : `${usd(lower)} to ${usd(band.upTo)}`;
    const rate = band.add ? `${usd(band.add)} + ${band.pct}%` : `${band.pct}%`;
    lower = band.upTo;
    return `<tr><td>${range}</td><td>${rate}</td></tr>`;
  }).join('\n          ');
}
function payrollText(item) {
  if (item.flat) return `a flat $${item.flat} a year`;
  if (item.max) return `${item.pct}% of pay, at most $${item.max} a year`;
  if (item.cap) return `${item.pct}% of pay up to ${usd(item.cap)}`;
  return `${item.pct}% of all pay`;
}
// Federal figures quoted in page copy, by tax year. The engine holds the same numbers
// (regime 1 = 2026, regime 8 = 2027; test.mjs checks). Pages open on US_YEAR, and the
// US and state calculators can switch back to 2026.
const US_YEAR = '2027';
const FEDERAL = {
  2027: {
    regime: 8, std: 16600, ssBase: 192300,
    irs: ['IRS: Tax inflation adjustments for tax year 2027', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts'],
  },
  2026: {
    regime: 1, std: 16100, ssBase: 184500,
    irs: ['IRS: Tax inflation adjustments for tax year 2026', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
  },
};
// The years a state page offers: 2027 (with the state's 2027 rule where published, its
// 2026 rule otherwise) and 2026.
function stateYears(st) {
  const hasStateItems = !st.noIncomeTax || (st.rule.payroll ?? []).length > 0;
  const pending = st.rule2027
    ? (st.pending2027 ?? '')
    : hasStateItems ? `${st.name} has not published its 2027 figures yet, so the state part uses its 2026 rules until it does.` : '';
  return [
    { year: '2027', regime: 8, state: { ...(st.rule2027 ?? st.rule), short: st.abbr }, stateYear: st.rule2027 ? '2027' : '2026', note: pending },
    { year: '2026', regime: 1, state: { ...st.rule, short: st.abbr }, stateYear: '2026', note: '' },
  ];
}
// A state page reuses the take-home template: federal tax and FICA from the engine,
// state tax from src/state-tax.mjs. The guide is assembled from the state's own rules
// and notes; the worked example is filled in once the figures are computed.
function statePage(st) {
  const years = stateYears(st);
  const [current] = years;
  const Y = current.year;
  const payroll = current.state.payroll ?? [];
  const stateBits = st.noIncomeTax
    ? (payroll.length ? `${st.name}'s payroll deductions` : 'no state income tax')
    : `${st.name} income tax${payroll.length ? ' and payroll deductions' : ''}`;
  // "salary calculator [state]" is the query these pages already rank for. Lead with it
  // and name both tax years. The template adds " | SalaryTrio"; test.mjs caps the full
  // title at 66 characters, so the phrase here stays within 53. The short form is only
  // for a name that cannot fit "After Tax" (District of Columbia).
  const title = [
    `${st.name} Salary Calculator: 2026–2027 After Tax`,
    `${st.name} Salary Calculator: 2026–2027`,
  ].find((t) => t.length <= 53);
  if (!title) throw new Error(`No search title fits ${st.name}`);
  const yearsLabel = '2026 and 2027';
  // No-income-tax states that still withhold a payroll tax (Alaska, Washington) cannot
  // fit Social Security, Medicare and that payroll line in 170 characters. "Federal tax"
  // covers the federal lines; the sentence still says there is no state income tax.
  const afterTax = st.noIncomeTax
    ? (payroll.length
      ? `federal tax and ${st.name} payroll deductions. No state income tax`
      : 'federal tax, Social Security and Medicare. No state income tax')
    : `federal tax, FICA and ${stateBits}`;
  const shortAfter = st.noIncomeTax
    ? (payroll.length ? `federal tax and ${st.name} payroll. No state income tax` : 'federal tax. No state income tax')
    : `federal tax and ${stateBits}`;
  const description = [
    `${st.name} salary calculator for ${yearsLabel}: convert a salary or hourly wage to take-home pay after ${afterTax}.`,
    `${st.name} salary calculator for ${yearsLabel}: salary or hourly pay to take-home after ${afterTax}.`,
    `${st.name} salary calculator, ${yearsLabel}: salary or hourly wage to take-home after ${shortAfter}.`,
  ].find((d) => d.length <= 170);
  if (!description) throw new Error(`No meta description fits ${st.name}`);
  // North Carolina and Minnesota are the other state pages already on page 1–2.
  // One opening sentence each, in the same voice as the shared intro.
  const opening = {
    NC: 'This North Carolina salary calculator turns a salary or an hourly wage into an NC paycheck after tax for 2027 and 2026: federal income tax, Social Security, Medicare and North Carolina income tax. Switch the tax year to 2026 for this year’s paychecks.',
    MN: 'This Minnesota salary calculator turns a salary or an hourly wage into take-home pay for 2027 and 2026, after federal income tax, Social Security, Medicare, Minnesota income tax and Paid Leave. Switch the tax year to 2026 for this year’s paychecks.',
  };
  return {
    slug: st.slug,
    name: st.name,
    short: st.name,
    isState: true,
    stateData: st,
    regime: current.regime,
    usPaycheck: true,
    flatLocalLabel: st.local && !st.rule.localOnTaxable && !st.rule.localOnTax ? st.local.label.replace(/ \(.*\)$/, '') : null,
    years,
    currency: { code: 'USD', symbol: '$', precision: 2 },
    taxYear: Y,
    title,
    h1: `${st.name} salary calculator`,
    description,
    intro: opening[st.abbr] ?? `Enter your salary to see ${Y} federal income tax, Social Security and Medicare, ${stateBits}, and your paycheck after tax. Switch the tax year to 2026 for this year’s paychecks.`,
    taxLabel: 'Federal income tax',
    taxLabelWithExtra: `Income tax (federal + ${st.local ? st.local.before.replace(/^before /, '').replace(/ tax$/, '') : 'local'})`,
    socialLabel: 'Social Security and Medicare',
    hours: '40',
    defaultAmount: '75000',
    biweeklyLabel: 'Bi-weekly',
    extra: st.local ?? null,
    examples: US_EXAMPLES,
    leavesOut: [...st.leavesOut, ...(st.allStatuses ? [] : [`Married and head-of-household returns: ${st.name} tax here is for a single filer; the US paycheck calculator has every federal filing status.`]), 'Credits such as the child tax credit, dependents beyond the filer (and one for head of household), and 401(k) catch-up contributions at 50 and over.'],
    sources: [...st.sources, ...(st.sources2027 ?? []), ...(st.marriedSources ?? []), ...(st.pretaxSources ?? []), ...usSources],
    state: current.state,
    guide: '',
  };
}
function stateGuide(page, example) {
  const st = page.stateData;
  const [current] = page.years;
  const rule = current.state;
  const payroll = rule.payroll ?? [];
  const parts = [`<h2>How ${st.name} take-home pay is worked out</h2>`, `<p>${st.notes}</p>`];
  if (st.notes2027) parts.push(`<p>${st.notes2027}</p>`);
  parts.push(`<h3>${st.name} income tax, ${current.stateYear}</h3>`);
  if (current.note) parts.push(`<p>${escapeHtml(current.note)}</p>`);
  const deductionText = st.rule2027 ? (st.deductionText2027 ?? st.deductionText) : st.deductionText;
  if (st.noIncomeTax) {
    parts.push(`<p>${st.name} does not tax wages, so there is no state income tax line on your paycheck.</p>`);
  } else {
    parts.push(`<table class="band-table">
        <thead><tr><th scope="col">Taxable income (single)</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          ${bandRows(rule.brackets)}
        </tbody>
      </table>`);
    parts.push(`<p>Taxable income is your pay minus ${deductionText}.</p>`);
  }
  if (payroll.length) {
    parts.push('<h3>State payroll deductions</h3>');
    parts.push(`<ul>${payroll.map((item) => `<li>${item.label}: ${payrollText(item)}.</li>`).join('')}</ul>`);
  }
  if (st.marriedNote && !st.noIncomeTax) {
    parts.push('<h3>Married and head of household</h3>');
    parts.push(`<p>${escapeHtml(st.marriedNote)} Choose your filing status above; the brackets shown here are for a single filer.</p>`);
  }
  // How the state treats 401(k), health and HSA deductions (src/us-states-pretax.mjs).
  if (!st.noIncomeTax) {
    const inc = rule.pretax?.income ?? { k401: true, sec125: true, hsa: true };
    const lowers = [inc.k401 && 'traditional 401(k) contributions', inc.sec125 && 'pre-tax health premiums', inc.hsa && 'payroll HSA contributions'].filter(Boolean);
    const taxed = [!inc.k401 && '401(k) contributions', !inc.sec125 && 'health premiums', !inc.hsa && 'HSA contributions'].filter(Boolean);
    parts.push('<h3>401(k), health insurance and HSA</h3>');
    parts.push(`<p>${lowers.length ? `In ${st.name}, ${listText(lowers)} lower your taxable pay, as they do for federal tax.` : ''}${taxed.length ? ` ${st.name} taxes ${listText(taxed)}, so they do not lower its income tax.` : ''}${st.pretaxNote ? ` ${escapeHtml(st.pretaxNote)}` : ''}</p>`);
  }
  parts.push('<h3>Federal tax</h3>');
  parts.push(`<p>Federal income tax, Social Security and Medicare are the same in every state. This page uses the ${current.year} single-filer <a href="/2027-tax-brackets">brackets</a>, the ${usd(FEDERAL[current.year].std)} standard deduction and the ${usd(FEDERAL[current.year].ssBase)} Social Security wage base; choose 2026 in the tax year box for this year’s figures. The <a href="/us-take-home-pay-calculator">US take-home pay calculator</a> explains them.</p>`);
  const stateLine = st.noIncomeTax
    ? ''
    : ` ${st.name} taxable income is $${example.stateTaxable} after ${deductionText.split(':')[0].replace(/ \(.*\)$/, '')}, so ${st.name} income tax is $${example.stateIncome}.`;
  const payrollLine = example.payroll.length
    ? ` State payroll deductions take ${example.payroll.map((p) => `$${p.amount} for ${p.label.replace(/^(CA|NY|NJ|MA|CO|PA) /, '').replace(/ \([^)]*\)$/, '')}`).join(' and ')}.`
    : '';
  parts.push('<h3>Worked example</h3>');
  parts.push(`<p>On $75,000, federal income tax is $${example.tax} and Social Security and Medicare $${example.social}.${stateLine}${payrollLine} That leaves $${example.year} a year${st.local ? ` before ${st.local.before.replace(/^before /, '')}` : ''}, or $${example.biweekly} every two weeks.</p>`);
  const col = COL_RANK.get(st.abbr);
  parts.push(`<h3>${st.name} take-home after the cost of living</h3>`);
  parts.push(`<p>Prices in ${st.name} are ${colPriceText(col.parity)} (BEA Regional Price Parities, ${PRICE_PARITIES.year}), so ${colDollars(col.take, true)} of take-home on $75,000 buys what ${colDollars(col.adj, false)} would in an average-priced state. That puts ${st.name} at #${col.rank} of ${states.length} once living costs count, against #${col.rawRank} on taxes alone. <a href="/cost-of-living-adjusted-take-home-pay">See every state ranked by cost of living</a>.</p>`);
  parts.push(`<h3>More tools for ${st.name} workers</h3>`);
  parts.push(`<ul><li><a href="/w4-calculator">W-4 calculator</a>: set your ${US_YEAR} withholding so you neither owe nor overpay.</li><li><a href="/tax-refund-calculator">Tax refund calculator</a>: estimate your 2026 refund before you file.</li><li><a href="/bonus-tax-calculator">Bonus tax calculator</a>: what a bonus pays after the 22% federal withholding${st.noIncomeTax ? '' : ` and ${st.name} tax`}.</li><li><a href="/1099-vs-w2-calculator">1099 vs W-2 calculator</a>: the contract rate that matches a salary.</li><li><a href="/self-employment-tax-calculator">Self-employment tax calculator</a>: SE tax and quarterly payments on 1099 income.</li></ul>`);
  const salaryLinks = [40000, 50000, 60000, 75000, 100000, 150000, 200000]
    .map((amount) => `<a href="/${amount}-a-year">$${amount.toLocaleString('en-US')} a year</a>`)
    .join(', ');
  parts.push(`<h3>Common salaries in ${st.name}</h3>`);
  parts.push(`<p>Take-home on common salaries, with ${st.name} in the state table: ${salaryLinks}. The full list is the <a href="/hourly-to-salary">hourly to salary</a> index.</p>`);
  return `\n      ${parts.join('\n      ')}`;
}
const stateLinks = states.map((s) => [`/${s.slug}`, s.name, `Paycheck calculator, ${US_YEAR}`]);
const { usTools } = await import(pathToFileURL(join(root, 'src', 'us-tools.mjs')).href);
const toolLinks = [
  ['/hourly-to-salary', 'Hourly to salary', '84 wages and salaries, with take-home'],
  ['/2027-paycheck-changes', '2027 paycheck changes', 'What changes in January'],
  ['/2027-tax-brackets', '2027 tax brackets', 'IRS brackets and standard deduction'],
  ['/cost-of-living-adjusted-take-home-pay', 'Take-home by cost of living', 'States ranked by what pay buys'],
  ['/work-visas-by-country', 'Work visas by country', 'Salary rules for moving abroad'],
  ...usTools.map((tool) => [`/${tool.slug}`, tool.name, tool.menuNote]),
  ['/compare-job-offers', 'Compare job offers', 'Total pay and effective hourly rate'],
  ['/pay-raise-calculator', 'Pay raise calculator', 'Percentage or flat increase'],
  ['/overtime-calculator', 'Overtime calculator', 'Time-and-a-half and double time'],
  ['/freelance-rate-calculator', 'Freelance rate calculator', 'Salary to contractor rate'],
  ['/work-hours-by-country', 'Work hours by country', 'Full-time schedules and leave'],
];
const countryLinks = countries.map((c) => [
  `/${c.slug}`,
  c.slug === 'us-take-home-pay-calculator' ? 'Take-home pay calculator' : c.name,
  c.slug === 'us-take-home-pay-calculator' ? `United States, ${c.taxYear}` : `Take-home pay, ${c.taxYear}`,
])
  .concat([[STATES_HUB, 'US states', `Paycheck calculators for ${statesPhrase}`]]);
// Keep destinations in one catalogue for both navigation and the footer.
const guidePaths = new Set(['/hourly-to-salary', '/2027-paycheck-changes', '/2027-tax-brackets',
  '/cost-of-living-adjusted-take-home-pay', '/work-visas-by-country', '/work-hours-by-country']);
const taxPaths = new Set(['/w4-calculator', '/tax-refund-calculator', '/bonus-tax-calculator', '/self-employment-tax-calculator']);
const payLinks = toolLinks.filter(([url]) => !guidePaths.has(url) && !taxPaths.has(url));
const taxLinks = toolLinks.filter(([url]) => taxPaths.has(url));
const guideLinks = toolLinks.filter(([url]) => guidePaths.has(url));
const navScript = `<script>
    (() => {
      const header = document.querySelector('.site-header');
      const mobileButton = header.querySelector('.mobile-menu');
      const nav = header.querySelector('.site-nav');
      const menus = [...nav.querySelectorAll('details')];
      const mobile = matchMedia('(max-width: 63rem)');
      function close(except) {
        for (const menu of menus) if (menu !== except) menu.open = false;
      }
      function expand(open) {
        mobileButton.setAttribute('aria-expanded', String(open));
        nav.classList.toggle('expanded', open);
        if (!open) close();
      }
      for (const menu of menus) {
        menu.addEventListener('toggle', () => {
          if (menu.open) close(menu);
        });
      }
      mobileButton.addEventListener('click', () => expand(!nav.classList.contains('expanded')));
      mobile.addEventListener('change', () => expand(false));
      document.addEventListener('click', e => {
        if (!nav.contains(e.target) && !mobileButton.contains(e.target)) expand(false);
      });
      header.addEventListener('focusout', e => {
        if (e.relatedTarget && !header.contains(e.relatedTarget)) expand(false);
      });
      document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        const menu = menus.find(item => item.open);
        if (menu) {
          menu.open = false;
          menu.querySelector('summary').focus();
        } else if (nav.classList.contains('expanded')) {
          expand(false);
          mobileButton.focus();
        }
      });
      const picker = header.querySelector('select');
      if (picker) {
        const sync = () => header.querySelector('.currency').dataset.code = picker.value;
        picker.addEventListener('change', sync);
        document.addEventListener('reset', () => requestAnimationFrame(sync));
        document.getElementById('reset')?.addEventListener('click', () => requestAnimationFrame(sync));
        window.addEventListener('pageshow', sync);
        sync();
      }
    })();
  </script>`;
function pagePath(file) {
  const slug = file.replace(/\.html$/, '');
  return slug === 'index' ? '/' : `/${slug}`;
}
function menu(label, links, path) {
  const current = links.some(([href]) => href === path);
  const items = links.map(([href, title, sub]) => `<a href="${href}"${href === path ? ' aria-current="page"' : ''}><strong>${escapeHtml(title)}</strong><span>${escapeHtml(sub)}</span></a>`).join('');
  return `<details class="nav-menu${current ? ' current' : ''}"><summary>${label}</summary><div class="nav-panel">${items}</div></details>`;
}
function withSiteChrome(file, html) {
  if (file === 'embed.html') return html;
  const path = pagePath(file);
  const header = html.match(/<header class="masthead shell">([\s\S]*?)<\/header>/);
  if (!header) throw new Error(`No masthead in ${file}`);
  const actions = (header[1].match(/<label class="currency">[\s\S]*?<\/label>/)?.[0] ?? '')
    .replace('<label class="currency">', '<label class="currency" data-code="USD">');
  const siteHeader = `<header class="site-header">
    <div class="site-header-inner shell">
      <a class="wordmark" href="/"><span class="mark" aria-hidden="true"></span>SalaryTrio</a>
      <button class="mobile-menu" type="button" aria-controls="main-navigation" aria-label="Navigation menu" aria-expanded="false"><span></span></button>
      <nav class="site-nav" aria-label="Main" id="main-navigation">
        <a href="/"${path === '/' ? ' aria-current="page"' : ''}>Salary calculator</a>
        ${menu('Take-home pay', [countryLinks.at(-1), ...countryLinks.slice(0, -1)], path)}
        ${menu('Pay tools', payLinks, path)}
        ${menu('Tax tools', taxLinks, path)}
        ${menu('Guides', guideLinks, path)}
      </nav>
      ${actions || '<a class="nav-compare" href="/compare-job-offers">Compare offers <span aria-hidden="true">↗</span></a>'}
    </div>
  </header>`;
  const note = html.match(/<footer class="page-footer shell">[\s\S]*?<p>([\s\S]*?)<\/p>/)?.[1] ?? 'All calculations run in your browser.';
  const list = (links) => links.map(([href, title]) => `<li><a href="${href}">${escapeHtml(title)}</a></li>`).join('');
  const siteFooter = `<footer class="site-footer">
    <div class="shell site-footer-grid">
      <div class="footer-brand">
        <a class="wordmark" href="/"><span class="mark" aria-hidden="true"></span>SalaryTrio</a>
        <p>${note.replace(/ via Rust WebAssembly/, '')} Tax figures checked ${new Date(`${TAX_CHECKED}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}.</p>
      </div>
      <nav aria-label="Take-home pay by country"><h2>Take-home pay</h2><ul>${list(countryLinks)}</ul></nav>
      <nav aria-label="Calculators"><h2>Calculators</h2><ul><li><a href="/">Salary converter</a></li>${list(toolLinks)}</ul></nav>
      <nav aria-label="SalaryTrio"><h2>SalaryTrio</h2><ul><li><a href="/about">About</a></li><li><a href="/contact">Contact</a></li><li><a href="/privacy">Privacy</a></li><li><a href="/salary-calculator-widget">Embed widget</a></li><li><a href="https://github.com/grocerysushi/salarytrio">GitHub</a></li></ul></nav>
    </div>
    <div class="shell footer-base"><span>© ${new Date().getUTCFullYear()} SalaryTrio</span><span>Estimates for planning, not tax or financial advice.</span></div>
  </footer>
  ${navScript}`;
  let out = html.replace(header[0], siteHeader);
  out = out.replace(/\s*<nav class="nav-strip"[\s\S]*?<\/nav>/, '');
  out = /<footer class="page-footer shell">[\s\S]*?<\/footer>/.test(out)
    ? out.replace(/<footer class="page-footer shell">[\s\S]*?<\/footer>/, siteFooter)
    : out.replace('</body>', `  ${siteFooter}\n</body>`);
  if (out.split('</head>').length !== 2) throw new Error(`Expected one </head> in ${file}`);
  const twitter = out.includes('name="twitter:card"') ? '' : '  <meta name="twitter:card" content="summary_large_image">\n';
  // The font stylesheet loads without blocking the first paint (system font until Inter arrives).
  const fontCss = 'https://fonts.googleapis.com/css2?family=Inter:wght@400..750&display=swap';
  const fonts = `  <link rel="preconnect" href="https://fonts.googleapis.com">\n  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n  <link rel="preload" as="style" href="${fontCss}">\n  <link rel="stylesheet" href="${fontCss}" media="print" onload="this.media='all'">\n  <noscript><link rel="stylesheet" href="${fontCss}"></noscript>\n`;
  const styles = out.includes('class="stage tool-stage"') ? siteCss + toolCss : siteCss;
  return out.replace('</head>', `${twitter}${fonts}  <style>\n${styles}  </style>\n</head>`);
}

// Every byte that ends up in dist/ feeds the service-worker cache name, so any
// page change (not only an engine change) refreshes offline copies.
const contentHash = createHash('sha256').update(wasm);
const homeCss = readFileSync(join(root, 'src', 'home.css'), 'utf8');
const payBreakdownScript = readFileSync(join(root, 'src', 'pay-breakdown.mjs'), 'utf8')
  .replace('export function payBreakdown(', 'function payBreakdown(');

for (const file of wasmPages) {
  const tpl = readFileSync(join(root, 'src', file), 'utf8');
  const html = withAnalytics(file, tpl
    .replace('__SALARYTRIO_HOME_CSS__', () => homeCss)
    .replace('__SALARYTRIO_PAY_BREAKDOWN__', () => payBreakdownScript)
    .replaceAll('__SALARYTRIO_INPUT_HELPERS__', () => inputHelpers)
    .replaceAll('__SALARYTRIO_WASM_BASE64__', () => wasmBase64)
    .replaceAll('__SALARYTRIO_CURRENCY_OPTIONS__', () => currencyOptionsHtml));
  if (/__SALARYTRIO_[A-Z0-9_]+__/.test(html)) {
    throw new Error(`Unreplaced placeholder in ${file}`);
  }
  writeFileSync(join(dist, file), html);
  contentHash.update(file).update(html);
}

// Country take-home pages: one template (src/take-home.html), each country's own guide
// (src/take-home-countries.mjs). The default result and the example rows are computed
// here with the same Wasm engine the page runs, so the static HTML matches the calculator.
const takeHomeTemplate = readFileSync(join(root, 'src', 'take-home.html'), 'utf8');
// State pages add state tax on top of the engine's federal figures (src/state-tax.mjs);
// the same file is inlined into each page so the calculator and the static figures agree.
const { withStateTax } = await import(pathToFileURL(join(root, 'src', 'state-tax.mjs')).href);
const { countryTakeHome } = await import(pathToFileURL(join(root, 'src', 'country-tax.mjs')).href);
const { usTakeHome, usRows } = await import(pathToFileURL(join(root, 'src', 'us-federal.mjs')).href);
const { STATUSES: FILING_STATUSES } = await import(pathToFileURL(join(root, 'src', 'federal-brackets.mjs')).href);
// The US and state pages inline the federal brackets, the state code and the paycheck code.
const usPaycheckJs = ['federal-brackets.mjs', 'state-tax.mjs', 'us-federal.mjs']
  .map((f) => readFileSync(join(root, 'src', f), 'utf8').replace(/^import .*\r?\n/gm, '').replace(/^export /gm, ''))
  .join('\n');
// Fields for the US and state paycheck pages. Filing status only where every tax on the page
// follows it (the federal-only US page); state rules are for a single filer.
function usOptions(withStatus) {
  const input = (id, opt, label, hint = '') => `          <label class="field">${label}
            <input id="${id}" data-opt="${opt}" type="text" inputmode="decimal" value="0" autocomplete="off">${hint ? `\n            <small>${hint}</small>` : ''}
          </label>`;
  return [
    withStatus ? `          <label class="field">Filing status
            <select id="th-filing" data-opt="status" autocomplete="off">
${FILING_STATUSES.map(([key, label]) => `              <option value="${key}"${key === 'single' ? ' selected' : ''}>${label}</option>`).join('\n')}
            </select>
          </label>` : '',
    `          <label class="field">Pay frequency
            <select id="th-frequency" data-opt="frequency" autocomplete="off">
              <option value="weekly">Weekly</option>
              <option value="biweekly" selected>Every two weeks</option>
              <option value="semimonthly">Twice a month</option>
              <option value="monthly">Monthly</option>
            </select>
          </label>`,
    input('th-k401', 'k401Pct', '401(k) or 403(b) (% of pay)', 'Traditional (pre-tax), capped at the yearly limit: $25,500 in 2027, $24,500 in 2026.'),
    input('th-health', 'health', 'Health insurance per paycheck ($)', 'Pre-tax medical, dental and vision premiums.'),
    input('th-hsa', 'hsa', 'HSA per paycheck ($)', 'Pre-tax through payroll. 2027 limit $4,500 self-only, $9,000 family.'),
  ].filter(Boolean).join('\n');
}
const FREQUENCY_LABEL = { weekly: 'weekly', biweekly: 'every two weeks', semimonthly: 'twice a month', monthly: 'monthly' };
const countryTaxJs = readFileSync(join(root, 'src', 'country-tax.mjs'), 'utf8').replace(/^export /gm, '');
const stateTaxJs = readFileSync(join(root, 'src', 'state-tax.mjs'), 'utf8').replace(/^export /gm, '');
const { instance: buildEngineInstance } = await WebAssembly.instantiate(wasm);
const buildEngine = buildEngineInstance.exports;

function engineSlot(slot) {
  return new TextDecoder().decode(new Uint8Array(buildEngine.memory.buffer, buildEngine.result_ptr(slot), buildEngine.result_len(slot)));
}
function engineInput(text) {
  const bytes = new TextEncoder().encode(text);
  new Uint8Array(buildEngine.memory.buffer, buildEngine.input_ptr(), bytes.length).set(bytes);
  return bytes.length;
}
function takeHome(country, amount, hours100, extraBp = 0) {
  const { precision } = country.currency;
  // A county tax on state taxable income (Indiana, Maryland) is applied by the state code,
  // not by the engine's flat percentage of gross pay.
  const onTaxable = Boolean(country.state?.localOnTaxable || country.state?.localOnTax);
  const engineExtra = onTaxable ? 0 : extraBp;
  if (buildEngine.convert(engineInput(amount), 2, precision, hours100, 52) !== 1) {
    throw new Error(`${country.slug}: engine rejected ${amount}`);
  }
  const gross = engineSlot(2);
  // US and state pages: src/us-federal.mjs, single filer, no deductions, paid every two weeks.
  if (country.usPaycheck) {
    const [whole, frac = ''] = gross.replaceAll(',', '').split('.');
    const cents = BigInt(whole) * 100n + BigInt((frac + '00').slice(0, 2));
    const year = country.years?.[0].year ?? '2027';
    return usTakeHome(cents, { year, status: 'single', frequency: 'biweekly' }, country.state ?? null, extraBp ? String(extraBp / 100) : undefined, hours100, 52);
  }
  // Countries computed in JS (src/country-tax.mjs) with their default options.
  if (country.jsCountry) {
    const [whole, frac = ''] = gross.replaceAll(',', '').split('.');
    const cents = BigInt(whole) * 100n + BigInt((frac + '00').slice(0, 2));
    return countryTakeHome(country.jsCountry, cents, country.optionDefaults ?? {}, hours100, 52);
  }
  if (buildEngine.calc_tax(engineInput(amount), 2, precision, hours100, 52, country.regime, engineExtra) !== 1) {
    throw new Error(`${country.slug}: calc_tax rejected ${amount}`);
  }
  const federal = {
    gross,
    hourly: engineSlot(0),
    month: engineSlot(1),
    year: engineSlot(2),
    biweekly: engineSlot(3),
    tax: engineSlot(4),
    social: engineSlot(5),
    effective: engineSlot(7),
    marginal: engineSlot(8),
  };
  if (!country.state) return federal;
  const localPct = onTaxable ? String(extraBp / 100) : undefined;
  return { ...federal, ...withStateTax({ ...federal, extraBp: engineExtra }, country.state, hours100, 52, localPct) };
}
// Indian digit grouping (12,34,567.00) for rupee amounts; keep in step with the page script.
function groupForCurrency(code, text) {
  if (code !== 'INR') return text;
  const [whole, frac] = text.replaceAll(',', '').split('.');
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = head ? `${head},${whole.slice(-3)}` : whole;
  return frac === undefined ? grouped : `${grouped}.${frac}`;
}

const checkedLabel = new Date(`${TAX_CHECKED}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
// Cost-of-living figures (BEA Regional Price Parities): computed before the state pages,
// which each show their own rank, and reused by the ranking page.
const { PRICE_PARITIES } = await import(pathToFileURL(join(root, 'src', 'price-parities.mjs')).href);
const { colRanking, colRowsHtml, colDollars, colParity } = await import(pathToFileURL(join(root, 'src', 'cost-of-living.mjs')).href);
const COL_SALARIES = ['40000', '50000', '60000', '75000', '100000', '150000', '200000'];
const COL_MAIN = COL_SALARIES.indexOf('75000');
const COL_STATES = states.map((st) => {
  const parity = PRICE_PARITIES.states[st.abbr];
  if (!parity) throw new Error(`No price parity for ${st.abbr}`);
  const page = statePage(st);
  const cents = (text) => Number(text.replaceAll(',', '').replace('.', ''));
  return { abbr: st.abbr, name: st.name, slug: st.slug, parity: Math.round(parity.all * 1000), net: COL_SALARIES.map((s) => cents(takeHome(page, s, 4000, 0).year)) };
});
const COL_RANK = new Map(colRanking(COL_STATES, COL_MAIN).map((r) => [r.abbr, r]));
const colPriceText = (parity) => {
  const d = Math.round(Math.abs(parity - 100000) / 100) / 10;
  return d === 0 ? 'in line with the US average' : `${d}% ${parity < 100000 ? 'below' : 'above'} the US average`;
};
// Work visas by country (src/work-visas.mjs): each salary threshold a year, in US dollars
// (src/fx-rates.mjs) and, where SalaryTrio has the country, its take-home pay.
const WORK_VISAS_SLUG = 'work-visas-by-country';
const { VISA_COUNTRIES, VISAS_CHECKED } = await import(pathToFileURL(join(root, 'src', 'work-visas.mjs')).href);
const { FX, toUsd } = await import(pathToFileURL(join(root, 'src', 'fx-rates.mjs')).href);
const VISA_CURRENCY = { USD: ['US$', ''], GBP: ['£', ''], CAD: ['C$', ''], AUD: ['A$', ''], NZD: ['NZ$', ''], EUR: ['€', ''], SGD: ['S$', ''], INR: ['₹', ''], ZAR: ['R', ''], AED: ['AED ', ''], JPY: ['¥', ''] };
const visaMoney = (amount, currency, cents = false) => {
  const [pre] = VISA_CURRENCY[currency];
  return `${pre}${Number(amount).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;
};
const visaYearly = (salary) => salary.amount * (salary.per === 'month' ? 12 : salary.per === 'hour' ? 2080 : 1);
for (const vc of VISA_COUNTRIES) {
  const calc = vc.calculator && countries.find((c) => c.slug === vc.calculator.slug);
  if (vc.calculator && !calc) throw new Error(`No calculator ${vc.calculator.slug}`);
  vc.page = calc ?? null;
  for (const v of vc.visas) {
    if (!v.salary) continue;
    const currency = v.salary.currency ?? vc.currency;
    v.yearly = visaYearly(v.salary);
    v.usd = currency === 'USD' ? v.yearly : toUsd(v.yearly, currency);
    // Take-home on the threshold, in the country's own money, for salaries paid there.
    if (calc && currency === calc.currency.code && v.kind !== 'Remote work') {
      const hours100 = Math.round(Number(calc.hours) * 100);
      const r = calc.jsCountry
        ? countryTakeHome(calc.jsCountry, BigInt(v.yearly) * 100n, { ...(calc.optionDefaults ?? {}), ...(vc.calculator.options ?? {}) }, hours100, 52)
        : takeHome(calc, String(v.yearly), hours100, 0);
      v.takeHome = r.year;
    }
  }
}
const visaMain = (vc) => vc.visas[vc.main.visa];
const { pageFaq, amountFaq } = await import(pathToFileURL(join(root, 'src', 'page-faq.mjs')).href);
const { provincePages, caSlug, CA_ORDER } = await import(pathToFileURL(join(root, 'src', 'ca-provinces.mjs')).href);
const takeHomePages = [...countries, ...provincePages, ...states.map(statePage)];
for (const country of takeHomePages) {
  const { code, symbol } = country.currency;
  const money = (text) => `${symbol}${groupForCurrency(code, text)}`;
  const salaryLabel = (amount) => `${symbol}${new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en-GB', { maximumFractionDigits: 0 }).format(Number(amount))}`;
  const hours100 = Math.round(Number(country.hours) * 100);
  const extraDefault = country.extra ? Math.round(Number(country.extra.default) * 100) : 0;
  const result = takeHome(country, country.defaultAmount, hours100, extraDefault);
  if (country.isState) country.guide = stateGuide(country, takeHome(country, country.defaultAmount, hours100, 0));
  const visaCountry = !country.isState && VISA_COUNTRIES.find((vc) => vc.calculator?.slug === country.slug);
  if (visaCountry && !country.guideVisa) {
    const m = visaMain(visaCountry);
    const takeHomeText = m.takeHome ? ` On that salary, take-home pay is ${visaMoney(Number(m.takeHome.replaceAll(',', '')), visaCountry.currency, true)} a year after tax.` : '';
    country.guide = `${country.guide.trimEnd()}\n      <h3>Moving to ${visaCountry.name === 'United States' || visaCountry.name === 'United Kingdom' ? 'the ' : ''}${visaCountry.name} for work</h3>\n      <p>The main work route for people from abroad is the ${m.name}: ${(m.salary ? m.salary.text : m.salaryNote.replace(/\.$/, '')).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}.${takeHomeText} See every route, salary rule and official link in <a href="/${WORK_VISAS_SLUG}#${visaCountry.id}">work visas by country</a>.</p>\n`;
    country.guideVisa = true;
  }
  // Common questions (src/page-faq.mjs): visible section here, FAQPage data in the JSON-LD below.
  if (!country.faqDone) {
    country.faq = pageFaq(country, takeHome);
    if (country.faq.length) {
      country.guide = `${country.guide.trimEnd()}\n      <h2>${escapeHtml(country.name)} take-home pay: common questions</h2>\n${country.faq.map(([q, a]) => `      <h3>${escapeHtml(q)}</h3>\n      <p>${escapeHtml(a)}</p>`).join('\n')}\n`;
    }
    country.faqDone = true;
  }
  const netLabelWhenZero = country.extra ? `Take-home ${country.extra.before}` : null;
  const netLabel = country.extra && extraDefault === 0 ? netLabelWhenZero : 'Take-home pay';
  const pageUrl = `${siteUrl}/${country.slug}`;

  // Countries computed in JS show their other default deductions (USC, KiwiSaver) as columns.
  const extraCols = country.jsCountry ? result.payroll.map((p) => p.label) : [];
  const exampleHead = [
    '<th scope="col">Salary</th>',
    `<th scope="col">${escapeHtml(country.taxLabel)}</th>`,
    country.socialLabel ? `<th scope="col">${escapeHtml(country.socialLabel)}</th>` : '',
    ...extraCols.map((label) => `<th scope="col">${escapeHtml(label)}</th>`),
    country.state ? `<th scope="col">${escapeHtml(country.state.short)} state taxes</th>` : '',
    `<th scope="col">${escapeHtml(netLabel)} per year</th>`,
    '<th scope="col">Per month</th>',
    '<th scope="col">Effective rate</th>',
  ].join('');
  const exampleRows = country.examples.map((amount) => {
    const row = takeHome(country, amount, hours100, 0);
    const salaryText = salaryLabel(amount);
    const salaryCell = country.slug === 'us-take-home-pay-calculator' && YEARLY_PAGE_SET.has(Number(amount))
      ? `<a href="/${amount}-a-year">${salaryText}</a>`
      : salaryText;
    return `            <tr data-amount="${amount}"><th scope="row">${salaryCell}</th><td>${money(row.tax)}</td>${country.socialLabel ? `<td>${money(row.social)}</td>` : ''}${extraCols.map((label) => `<td>${money(row.payroll.find((p) => p.label === label).amount)}</td>`).join('')}${country.state ? `<td>${money(row.stateTotal)}</td>` : ''}<td>${money(row.year)}</td><td>${money(row.month)}</td><td>${row.effective}%</td></tr>`;
  }).join('\n');
  const examplesHtml = `          <thead><tr>${exampleHead}</tr></thead>\n          <tbody>\n${exampleRows}\n          </tbody>`;

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'SalaryTrio', item: `${siteUrl}/` },
          ...(country.isProvince
            ? [{ '@type': 'ListItem', position: 2, name: 'Canada take-home pay calculator', item: `${siteUrl}/canada-take-home-pay-calculator` }, { '@type': 'ListItem', position: 3, name: `${country.name} take-home pay calculator`, item: pageUrl }]
            : [{ '@type': 'ListItem', position: 2, name: country.isState ? `${country.short} salary calculator` : `${country.short} take-home pay calculator`, item: pageUrl }]),
        ],
      },
      {
        '@type': 'WebApplication',
        name: country.isState ? `${country.short} Salary Calculator` : `${country.short} Take-Home Pay Calculator`,
        url: pageUrl,
        description: country.description,
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        dateModified: country.checked ?? TAX_CHECKED,
        offers: { '@type': 'Offer', price: '0', priceCurrency: code },
      },
      ...(country.faq?.length ? [{
        '@type': 'FAQPage',
        mainEntity: country.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      }] : []),
    ],
  }, null, 2).replace(/^/gm, '    ');

  const extraField = country.extra
    ? `          <label class="field wide">${escapeHtml(country.extra.label)}
            <input id="th-extra" type="text" inputmode="decimal" value="${escapeHtml(country.extra.default)}" autocomplete="off">
            <small>${escapeHtml(country.extra.hint)}</small>
          </label>`
    : '';
  const socialRow = country.socialLabel
    ? `            <tr><th scope="row">${escapeHtml(country.socialLabel)}</th><td id="th-social">${money(result.social)}</td></tr>`
    : '';
  const stateRows = country.usPaycheck
    ? usRows(result, country.state ?? null, country.usPaycheck && !country.state ? (country.extra ? 'State and local tax' : null) : country.flatLocalLabel).map((item, i) => `            <tr class="state-row"><th scope="row">${escapeHtml(item.label)}</th><td id="th-state-payroll-${i}">${money(item.amount)}</td></tr>`).join('\n')
    : country.jsCountry
    ? result.payroll.map((item, i) => `            <tr class="state-row"><th scope="row">${escapeHtml(item.label)}</th><td id="th-state-payroll-${i}">${money(item.amount)}</td></tr>`).join('\n')
    : country.state
    ? [
        `            <tr class="state-row"><th scope="row">${escapeHtml(country.state.incomeLabel)}</th><td id="th-state-income">${money(result.stateIncome)}</td></tr>`,
        ...(country.state.localOnTaxable || country.state.localOnTax ? [`            <tr class="state-row"><th scope="row">${escapeHtml(country.state.localLabel)}</th><td id="th-state-local">${money(result.stateLocal)}</td></tr>`] : []),
        ...result.payroll.map((item, i) => `            <tr class="state-row"><th scope="row">${escapeHtml(item.label)}</th><td id="th-state-payroll-${i}">${money(item.amount)}</td></tr>`),
      ].join('\n')
    : '';
  const periodic = [country.biweeklyLabel ? `${country.biweeklyLabel} ${money(result.biweekly)}` : null, `Per hour ${money(result.hourly)}`].filter(Boolean).join(' · ');
  const others = country.isState
    ? states.filter((s) => s.slug !== country.slug)
      .map((s) => `            <li><a href="/${s.slug}">${escapeHtml(s.name)} salary calculator</a></li>`)
      .concat(`            <li><a href="${STATES_HUB}">All state paycheck calculators</a></li>`, '            <li><a href="/us-take-home-pay-calculator">US federal only</a></li>')
      .join('\n')
    : country.isProvince
    ? provincePages.filter((p) => p !== country)
      .map((p) => `            <li><a href="/${p.slug}">${escapeHtml(p.name)} take-home pay</a></li>`)
      .concat('            <li><a href="/canada-take-home-pay-calculator">Canada: every province in one calculator</a></li>')
      .join('\n')
    : countries.filter((c) => c !== country)
    .map((c) => `            <li><a href="/${c.slug}">${escapeHtml(c.name)} take-home pay</a></li>`)
    .concat(`            <li><a href="${STATES_HUB}">US state paycheck calculators</a></li>`, '            <li><a href="/">Any other country</a>, with a flat tax rate in the salary converter</li>')
    .join('\n');
  const config = JSON.stringify({
    regime: country.regime,
    currency: country.currency,
    defaultAmount: country.defaultAmount,
    taxLabel: country.taxLabel,
    taxLabelWithExtra: country.taxLabelWithExtra ?? country.taxLabel,
    netLabelWhenZero,
    extraError: country.extra?.error ?? null,
    biweeklyLabel: country.biweeklyLabel,
    state: country.state ?? null,
    jsCountry: country.jsCountry ?? null,
    us: Boolean(country.usPaycheck),
    flatLocalLabel: country.usPaycheck ? (country.state ? country.flatLocalLabel : (country.extra ? 'State and local tax' : null)) : null,
    years: country.years ? country.years.map(({ year, regime, state, note }) => ({ year, regime, state: state ?? null, note: note ?? '' })) : null,
  });
  const yearField = country.years
    ? `          <label class="field">Tax year
            <select id="th-year" autocomplete="off">
${country.years.map((y, i) => `              <option value="${i}"${i === 0 ? ' selected' : ''}>${y.year}</option>`).join('\n')}
            </select>
          </label>`
    : '';
  const yearNote = country.years?.[0].note ?? '';
  const examplesTitle = country.extra
    ? `${country.short} take-home pay on common salaries, ${country.extra.before}`
    : `${country.short} take-home pay on common salaries`;
  const examplesLede = `Yearly gross salaries in ${code}, worked out with the ${country.taxYear} rates above${country.extra ? `, ${country.extra.before}` : ''}. ${country.examplesNote ?? ''}`.trim();

  const replacements = {
    TITLE: escapeHtml(country.title),
    DESCRIPTION: escapeHtml(country.description),
    SLUG: country.slug,
    JSONLD: jsonLd,
    H1: escapeHtml(country.h1),
    INTRO: escapeHtml(country.intro),
    TAX_YEAR: escapeHtml(country.taxYear),
    CHECKED_ISO: country.checked ?? TAX_CHECKED,
    CHECKED: country.checked ? new Date(`${country.checked}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : checkedLabel,
    CURRENCY_CODE: code,
    DEFAULT_AMOUNT: country.defaultAmount,
    HOURS: country.hours,
    YEAR_FIELD: yearField + (country.options ? `\n${country.options}` : '') + (country.usPaycheck ? `\n${usOptions(!country.state || country.stateData?.allStatuses)}` : ''),
    YEAR_NOTE: escapeHtml(yearNote),
    YEAR_NOTE_HIDDEN: yearNote ? '' : ' hidden',
    EXTRA_FIELD: extraField,
    NET_LABEL: escapeHtml(netLabel),
    NET_YEAR: money(result.year),
    NET_MONTH: money(result.month),
    HERO_LABEL: escapeHtml(country.usPaycheck ? `${netLabel} per paycheck` : `${netLabel} per month`),
    HERO_SUB: escapeHtml(country.usPaycheck ? `Paid ${FREQUENCY_LABEL.biweekly} · ${money(result.month)} a month · ${money(result.year)} a year` : `${money(result.year)} a year`),
    HERO_VALUE: country.usPaycheck ? money(result.paycheck) : money(result.month),
    GROSS: money(result.gross),
    TAX_LABEL: escapeHtml(country.taxLabel),
    TAX: money(result.tax),
    SOCIAL_ROW: socialRow,
    STATE_ROWS: stateRows,
    PERIODIC: escapeHtml(periodic),
    EFF: result.effective,
    MARG: result.marginal,
    GUIDE: country.guide.trim() + (country.isState ? '\n      ' + stateRaiseExample(country) : ''),
    LEAVES_OUT: country.leavesOut.map((item) => `            <li>${escapeHtml(item)}</li>`).join('\n'),
    SOURCES: country.sources.map(([label, href]) => `            <li><a href="${escapeHtml(href)}" rel="noopener">${escapeHtml(label)}</a></li>`).join('\n'),
    OTHER_COUNTRIES: others,
    OTHER_TITLE: country.isState ? 'Other states' : country.isProvince ? 'Other provinces and territories' : 'Other countries',
    EXAMPLES_TITLE: escapeHtml(examplesTitle),
    EXAMPLES_LEDE: escapeHtml(examplesLede),
    REGIME: String(country.regime),
    EXAMPLES: examplesHtml,
    CONFIG: config,
  };
  let html = takeHomeTemplate;
  for (const [key, value] of Object.entries(replacements)) {
    html = html.replaceAll(`__SALARYTRIO_TH_${key}__`, () => value);
  }
  html = withAnalytics(`${country.slug}.html`, html
    .replaceAll('__SALARYTRIO_INPUT_HELPERS__', () => inputHelpers)
    .replaceAll('__SALARYTRIO_STATE_TAX_JS__', () => (country.usPaycheck ? usPaycheckJs : country.jsCountry ? countryTaxJs : ''))
    .replaceAll('__SALARYTRIO_WASM_BASE64__', () => wasmBase64));
  if (/__SALARYTRIO_[A-Z0-9_]+__/.test(html)) {
    throw new Error(`Unreplaced placeholder in ${country.slug}.html`);
  }
  writeFileSync(join(dist, `${country.slug}.html`), html);
  contentHash.update(country.slug).update(html);
}

// Use the same state model and filing assumptions as the examples table.
function stateRaiseExample(page) {
  const before = takeHome(page, '75000', 4000);
  const after = takeHome(page, '80000', 4000);
  const cents = text => Math.round(Number(text.replaceAll(',', '')) * 100);
  const gain = cents(after.year) - cents(before.year);
  const stateChange = cents(after.stateTotal) - cents(before.stateTotal);
  const dollars = n => (n / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const stateDetail = stateChange === 0
    ? 'Estimated state deductions stay the same.'
    : 'Estimated annual state deductions ' + (stateChange > 0 ? 'rise' : 'fall') + ' by ' + dollars(Math.abs(stateChange)) + '.';
  return `<h3>What a $5,000 raise means in ${escapeHtml(page.stateData.name)}</h3>
      <p>For a single filer in ${page.years[0].year} using the default settings, going from $75,000 to $80,000 raises estimated annual take-home pay from $${before.year} to $${after.year}. That leaves ${dollars(gain)} more per year, or about ${dollars(gain / 12)} more per month. ${stateDetail}</p>`;
}

// States hub: every state page, ranked by take-home on $75,000, computed with the same
// engine and state rules as the state pages themselves.
{
  const hubRows = states.map((st) => {
    const page = statePage(st);
    const r = takeHome(page, '75000', 4000, 0);
    const rule = page.state;
    const rates = rule.brackets.map((b) => Number(b.pct)).filter((p) => p > 0);
    const zeroBand = rule.brackets.find((b) => Number(b.pct) === 0 && b.upTo !== null);
    const incomeTax = st.noIncomeTax || !rates.length
      ? 'None'
      : rates.length === 1 || Math.min(...rates) === Math.max(...rates)
        ? (zeroBand ? `${rates[0]}% above ${usd(zeroBand.upTo)}` : `${rates[0]}% flat`)
        : `${Math.min(...rates)}% to ${Math.max(...rates)}%`;
    const payroll = (rule.payroll ?? []).map((p) => p.label.replace(/ \(0\.58%\)$/, '')).join('; ') || 'None';
    return { st, r, incomeTax, payroll, net: Number(r.year.replaceAll(',', '')) };
  }).sort((a, b) => b.net - a.net || a.st.name.localeCompare(b.st.name));
  const rowsHtml = hubRows.map(({ st, r, incomeTax, payroll }, i) => `            <tr data-state="${st.abbr}"><td class="rank">${i + 1}</td><th scope="row"><a href="/${st.slug}">${escapeHtml(st.name)}</a></th><td>${escapeHtml(incomeTax)}</td><td>${escapeHtml(payroll)}</td><td class="num">$${r.stateTotal}</td><td class="num">$${r.year}</td><td class="num">$${r.month}</td></tr>`).join('\n');
  const best = hubRows[0];
  const worst = hubRows[hubRows.length - 1];
  const bestNames = hubRows.filter((h) => h.net === best.net).map((h) => h.st.name).sort();
  const gap = Number(best.r.year.replaceAll(',', '')) - Number(worst.r.year.replaceAll(',', ''));
  const noTax = hubRows.filter((h) => h.st.noIncomeTax).map((h) => h.st.name).sort();
  const findings = [
    [`$${gap.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, `a year separates the highest take-home (${tiedText(bestNames)}) from the lowest (${worst.st.name}) on the same $75,000 salary.`],
    [`$${best.r.year}`, `take-home in ${listText(bestNames)}, the highest here${best.st.noIncomeTax ? ', with no state income tax' : ''}.`],
    [`${noTax.length}`, `states have no income tax on wages: ${listText(noTax)}.`],
  ].map(([value, text]) => `      <div class="finding"><strong>${value}</strong><span>${escapeHtml(text)}</span></div>`).join('\n');
  const hubDescription = `Compare ${US_YEAR} take-home pay in ${statesPhrase}: state income tax, payroll deductions and a $75,000 salary ranked by state, with a paycheck calculator for each.`;
  const statesCheckedLabel = new Date(`${STATES_CHECKED}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const hubJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'SalaryTrio', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'State paycheck calculators', item: `${siteUrl}${STATES_HUB}` },
        ],
      },
      {
        '@type': 'ItemList',
        name: `State paycheck calculators, ${US_YEAR}`,
        itemListElement: hubRows.map(({ st }, i) => ({ '@type': 'ListItem', position: i + 1, name: `${st.name} paycheck calculator`, url: `${siteUrl}/${st.slug}` })),
      },
    ],
  }, null, 2).replace(/^/gm, '    ');
  let hub = readFileSync(join(root, 'src', 'states-hub.html'), 'utf8')
    .replaceAll('__SALARYTRIO_HUB_DESCRIPTION__', () => escapeHtml(hubDescription))
    .replaceAll('__SALARYTRIO_HUB_JSONLD__', () => hubJsonLd)
    .replaceAll('__SALARYTRIO_HUB_FINDINGS__', () => findings)
    .replaceAll('__SALARYTRIO_HUB_ROWS__', () => rowsHtml)
    .replaceAll('__SALARYTRIO_HUB_CHECKED_ISO__', () => STATES_CHECKED)
    .replaceAll('__SALARYTRIO_HUB_CHECKED__', () => statesCheckedLabel)
    .replaceAll('__SALARYTRIO_HUB_YEAR__', () => US_YEAR)
    .replaceAll('__SALARYTRIO_HUB_STD__', () => usd(FEDERAL[US_YEAR].std))
    .replaceAll('__SALARYTRIO_HUB_SS_BASE__', () => usd(FEDERAL[US_YEAR].ssBase))
    .replaceAll('__SALARYTRIO_HUB_PENDING__', () => String(states.filter((s) => stateYears(s)[0].note).length));
  hub = withAnalytics('state-paycheck-calculators.html', hub);
  if (/__SALARYTRIO_[A-Z0-9_]+__/.test(hub)) throw new Error('Unreplaced placeholder in state-paycheck-calculators.html');
  writeFileSync(join(dist, 'state-paycheck-calculators.html'), hub);
  contentHash.update('state-paycheck-calculators').update(hub);
}

// Cost-of-living ranking: the hub's take-home figures at several salaries, divided by
// BEA's Regional Price Parities (src/price-parities.mjs) through src/cost-of-living.mjs,
// which the page also runs for its salary picker.
const COL_SLUG = 'cost-of-living-adjusted-take-home-pay';
{
  const salaries = COL_SALARIES;
  const main = COL_MAIN;
  const colStates = COL_STATES;
  const noTax = new Set(states.filter((s) => s.noIncomeTax).map((s) => s.abbr));
  const ranked = colRanking(colStates, main);
  const top = ranked[0];
  const bottom = ranked[ranked.length - 1];
  const whole = (c) => colDollars(c, false);
  const exact = (c) => colDollars(c, true);
  const pctFromAverage = (r) => colPriceText(r.parity);
  const rawGap = Math.max(...ranked.map((r) => r.take)) - Math.min(...ranked.map((r) => r.take));
  const adjGap = top.adj - bottom.adj;
  const rawTop = ranked.filter((r) => r.rawRank === 1);
  const climbers = [...ranked].sort((a, b) => (b.rawRank - b.rank) - (a.rawRank - a.rank) || a.name.localeCompare(b.name)).slice(0, 3);
  const fallers = [...ranked].sort((a, b) => (a.rawRank - a.rank) - (b.rawRank - b.rank) || a.name.localeCompare(b.name)).slice(0, 3);
  const noTaxRanked = ranked.filter((r) => noTax.has(r.abbr));
  const noTaxTop10 = noTaxRanked.filter((r) => r.rank <= 10);
  const noTaxLow = noTaxRanked.filter((r) => r.rank > 10);
  const move = (r) => `from #${r.rawRank} to #${r.rank}`;
  const atSalary = (i) => colRanking(colStates, i)[0];
  const tops = salaries.map((s, i) => ({ salary: `$${Number(s).toLocaleString('en-US')}`, name: atSalary(i).name }));
  const everyTop = tops.every((x) => x.name === top.name)
    ? `It comes first at every salary here, from ${tops[0].salary} to ${tops[tops.length - 1].salary}.`
    : `At other salaries the top state changes: ${listText(tops.filter((x) => x.name !== top.name).map((x) => `${x.name} at ${x.salary}`))}.`;
  const findings = [
    [whole(top.adj), `${top.name}: what $75,000 takes home there buys at US-average prices, the most of any state.`],
    [whole(adjGap), `separates the most and least valuable take-home on $75,000 once prices count, against ${whole(rawGap)} on state taxes alone.`],
    [whole(bottom.adj), `${bottom.name}, the least: $75,000 takes home ${exact(bottom.take)} there, but prices are ${pctFromAverage(bottom)}.`],
  ].map(([value, text]) => `      <div class="finding"><strong>${value}</strong><span>${escapeHtml(text)}</span></div>`).join('\n');
  const takeaways = [
    `Prices matter more than state taxes. On $75,000, take-home pay differs by ${whole(rawGap)} a year between states; once each state’s price level is counted, what that pay buys differs by ${whole(adjGap)}.`,
    `${top.name} comes out on top: $75,000 takes home ${exact(top.take)} there, and with prices ${pctFromAverage(top)} that buys what ${whole(top.adj)} would in an average-priced state.${rawTop.length > 1 ? ` The ${rawTop.length} states tied for the highest take-home before prices end up anywhere from #${rawTop[0].rank} to #${rawTop[rawTop.length - 1].rank}: ${listText(rawTop.map((r) => `${r.name} #${r.rank}`))}.` : ` ${rawTop[0].name}, with the highest take-home before prices, ranks #${rawTop[0].rank} after.`}`,
    `The biggest climbers are ${listText(climbers.map((r) => `${r.name} (${move(r)})`))}: low prices more than make up for their state income tax.`,
    `The biggest fallers are ${listText(fallers.map((r) => `${r.name} (${move(r)})`))}, where high prices, mostly housing, outweigh the paycheck.`,
    `Of the ${noTaxRanked.length} states with no income tax on wages, ${noTaxTop10.length ? `${noTaxTop10.length} ${noTaxTop10.length === 1 ? 'stays' : 'stay'} in the top 10 once prices count (${listText(noTaxTop10.map((r) => r.name))})` : 'none stays in the top 10 once prices count'}${noTaxLow.length ? `; ${listText(noTaxLow.map((r) => `${r.name} ranks #${r.rank}`))}` : ''}.`,
  ].map((text) => `      <p>${escapeHtml(text)}</p>`).join('\n');
  const faq = [
    ['Which state has the highest take-home pay after cost of living?', `${top.name}. A single filer earning $75,000 takes home ${exact(top.take)} there in ${US_YEAR}, and with prices ${pctFromAverage(top)} that is worth ${whole(top.adj)} at US-average prices. ${everyTop}`],
    ['Which state has the lowest take-home pay after cost of living?', `${bottom.name}. $75,000 takes home ${exact(bottom.take)} there, but prices are ${pctFromAverage(bottom)}, so it is worth ${whole(bottom.adj)} at US-average prices.`],
    ['Do states with no income tax come out ahead?', `Not always. ${noTaxTop10.length ? `${listText(noTaxTop10.map((r) => r.name))} ${noTaxTop10.length === 1 ? 'is' : 'are'} in the top 10 once prices count, but ` : ''}${listText(noTaxLow.map((r) => r.name))} ${noTaxLow.length === 1 ? 'ranks' : 'rank'} lower, because higher prices there use up more than the tax saved.`],
    ['What does “worth at US-average prices” mean?', 'It is take-home pay divided by the state’s price level, so every state is measured in the same dollars. A state with prices 10% below average turns $50,000 of take-home into about $55,556 of US-average spending power.'],
    ['Where do the price levels come from?', `From the U.S. Bureau of Economic Analysis, which publishes Regional Price Parities for every state each year. These are the ${PRICE_PARITIES.year} figures, the latest available; housing is the biggest reason prices differ between states.`],
  ].map(([q, a]) => `      <h3>${escapeHtml(q)}</h3>\n      <p>${escapeHtml(a)}</p>`).join('\n');
  const lede = `A paycheck goes further where prices are lower. This ranks ${US_YEAR} take-home pay in ${statesPhrase} after federal and state taxes, then adjusts it for each state’s price level from the Bureau of Economic Analysis. Pick a salary to see where it is worth the most.`;
  const description = `${US_YEAR} take-home pay in ${statesPhrase}, adjusted for cost of living with BEA price levels: see what your salary is really worth in each state.`;
  const title = `Cost of Living Adjusted Take-Home Pay by State ${US_YEAR} | SalaryTrio`;
  const dateText = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'SalaryTrio', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'State paycheck calculators', item: `${siteUrl}${STATES_HUB}` },
          { '@type': 'ListItem', position: 3, name: 'Cost of living adjusted take-home pay', item: `${siteUrl}/${COL_SLUG}` },
        ],
      },
      {
        '@type': 'Dataset',
        name: `Cost of living adjusted take-home pay by state, ${US_YEAR}`,
        description: `Take-home pay after federal and state taxes for a single filer in each of the 50 states and DC at salaries from $40,000 to $200,000 under ${US_YEAR} tax rules, and the same pay divided by the BEA Regional Price Parity for all items (${PRICE_PARITIES.year}).`,
        url: `${siteUrl}/${COL_SLUG}`,
        creator: { '@type': 'Organization', name: 'SalaryTrio', url: `${siteUrl}/` },
        license: 'https://creativecommons.org/licenses/by/4.0/',
        isBasedOn: PRICE_PARITIES.release,
        spatialCoverage: 'United States',
        temporalCoverage: US_YEAR,
        variableMeasured: ['Take-home pay', 'Regional Price Parity', 'Take-home pay at US-average prices'],
      },
    ],
  }, null, 2).replace(/^/gm, '    ');
  const options = salaries.map((s, i) => `          <option value="${i}"${i === main ? ' selected' : ''}>$${Number(s).toLocaleString('en-US')}</option>`).join('\n');
  const colJs = readFileSync(join(root, 'src', 'cost-of-living.mjs'), 'utf8').replace(/^import .*\r?\n/gm, '').replace(/^export /gm, '');
  let html = readFileSync(join(root, 'src', 'cost-of-living.html'), 'utf8');
  const values = {
    TITLE: escapeHtml(title),
    OG_TITLE: escapeHtml(title.replace(' | SalaryTrio', '')),
    DESCRIPTION: escapeHtml(description),
    SLUG: COL_SLUG,
    JSONLD: jsonLd,
    LEDE: escapeHtml(lede),
    FINDINGS: findings,
    OPTIONS: options,
    ROWS: colRowsHtml(colStates, main),
    TAKEAWAYS: takeaways,
    FAQ: faq,
    YEAR: US_YEAR,
    STD: usd(FEDERAL[US_YEAR].std),
    SS_BASE: usd(FEDERAL[US_YEAR].ssBase),
    RPP_YEAR: String(PRICE_PARITIES.year),
    RPP_RELEASED_ISO: PRICE_PARITIES.released,
    RPP_RELEASED: dateText(PRICE_PARITIES.released),
    RPP_NEXT_YEAR: String(PRICE_PARITIES.year + 1),
    RPP_NEXT_ISO: PRICE_PARITIES.nextRelease,
    RPP_NEXT: dateText(PRICE_PARITIES.nextRelease),
    RPP_SOURCE: PRICE_PARITIES.source,
    RPP_RELEASE: PRICE_PARITIES.release,
    JS: colJs,
    DATA: JSON.stringify({ salaries, states: colStates }),
  };
  for (const [key, value] of Object.entries(values)) html = html.replaceAll(`__SALARYTRIO_COL_${key}__`, () => value);
  html = withAnalytics(`${COL_SLUG}.html`, html);
  if (/__SALARYTRIO_[A-Z0-9_]+__/.test(html)) throw new Error(`Unreplaced placeholder in ${COL_SLUG}.html`);
  writeFileSync(join(dist, `${COL_SLUG}.html`), html);
  contentHash.update(COL_SLUG).update(html);
  // Unused in the page itself but handy in the build log: the headline figures.
  console.log(`Cost of living: top ${top.name} ${whole(top.adj)}, bottom ${bottom.name} ${whole(bottom.adj)}, parity ${colParity(top.parity)}/${colParity(bottom.parity)}`);
}

// Work visas by country: every route from src/work-visas.mjs, with salaries in US dollars
// and take-home pay from the country calculators (worked out before the country pages).
{
  const { VISA_ORDER } = await import(pathToFileURL(join(root, 'src', 'work-visas.mjs')).href);
  const list = VISA_ORDER.map((id) => {
    const vc = VISA_COUNTRIES.find((c) => c.id === id);
    if (!vc) throw new Error(`No visa country ${id}`);
    return vc;
  });
  if (list.length !== VISA_COUNTRIES.length) throw new Error('VISA_ORDER must list every country');
  const the = (vc) => (['United States', 'United Kingdom', 'Netherlands', 'United Arab Emirates'].includes(vc.name) ? `the ${vc.name}` : vc.name);
  const usdText = (n) => `$${n.toLocaleString('en-US')}`;
  const dateText = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const allVisas = list.flatMap((vc) => vc.visas.map((v) => ({ ...v, country: vc })));
  const remote = allVisas.filter((v) => v.kind === 'Remote work');
  const noOffer = allVisas.filter((v) => !v.jobOffer && v.kind !== 'Remote work');
  const remoteText = (vc) => {
    const r = vc.visas.find((v) => v.kind === 'Remote work');
    return r ? `${escapeHtml(r.name.replace(/ \(.*\)$/, ''))}: ${escapeHtml(r.salary.short)}` : 'None';
  };
  const rowsHtml = list.map((vc) => {
    const m = visaMain(vc);
    const calc = vc.page;
    const takeHome = m.takeHome && calc
      ? `<a href="/${calc.slug}">${visaMoney(Number(m.takeHome.replaceAll(',', '')), vc.currency, false)}</a>`
      : '–';
    return `            <tr data-country="${vc.id}"><th scope="row"><a href="#${vc.id}">${escapeHtml(vc.name)}</a></th><td>${escapeHtml(m.name)}</td><td>${escapeHtml(vc.main.short)}</td><td class="num">${m.usd ? usdText(m.usd) : '–'}</td><td class="num">${takeHome}</td><td>${remoteText(vc)}</td></tr>`;
  }).join('\n');
  const card = (vc, v) => {
    const cur = v.salary?.currency ?? vc.currency;
    const rows = [
      ['Minimum salary', v.salary ? `${escapeHtml(v.salary.text)}${cur !== 'USD' ? ` (about ${usdText(v.usd)} a year)` : ''}` : escapeHtml(v.salaryNote), 'salary'],
      v.takeHome && vc.page ? ['Take-home at that salary', `${visaMoney(Number(v.takeHome.replaceAll(',', '')), vc.currency, true)} a year after tax (<a href="/${vc.page.slug}">${escapeHtml(vc.name)} calculator</a>)`] : null,
      ['Job offer needed', v.jobOffer ? 'Yes' : 'No'],
      ['First stay', escapeHtml(v.stay)],
      ['Path to residence', escapeHtml(v.residence)],
      v.costs ? ['Costs', escapeHtml(v.costs)] : null,
      v.salaryFrom ? ['In force from', `<time datetime="${v.salaryFrom}">${dateText(v.salaryFrom)}</time>`] : null,
      v.change ? ['Coming up', escapeHtml(v.change)] : null,
    ].filter(Boolean);
    return `        <article class="visa">
          <h3>${escapeHtml(v.name)}</h3>
          <span class="kind${v.kind === 'Remote work' ? ' nomad' : ''}">${escapeHtml(v.kind)}</span>
          <p>${escapeHtml(v.who)}${v.notes ? ` ${escapeHtml(v.notes)}` : ''}</p>
          <dl>
${rows.map(([dt, dd, cls]) => `            <dt>${dt}</dt><dd${cls ? ` class="${cls}"` : ''}>${dd}</dd>`).join('\n')}
          </dl>
          <a class="official" href="${escapeHtml(v.url)}" rel="noopener">Official page</a>
        </article>`;
  };
  const sections = list.map((vc) => {
    const m = visaMain(vc);
    const calcLine = vc.page
      ? `<p>Planning the move? The <a href="/${vc.page.slug}">${escapeHtml(vc.name)} take-home pay calculator</a> shows what any salary leaves after ${escapeHtml(vc.page.taxLabel.toLowerCase())} and deductions${m.takeHome ? `: on the ${escapeHtml(m.name)} minimum it is ${visaMoney(Number(m.takeHome.replaceAll(',', '')), vc.currency, true)} a year` : ''}.</p>`
      : '';
    return `    <section class="country" id="${vc.id}" aria-labelledby="${vc.id}-title">
      <h2 id="${vc.id}-title">Work visas in ${escapeHtml(the(vc))}</h2>
      <p>${escapeHtml(vc.intro)}</p>
      ${calcLine}
      <div class="visas">
${vc.visas.map((v) => card(vc, v)).join('\n')}
      </div>
    </section>`;
  }).join('\n\n');
  const jump = list.map((vc) => `      <li><a href="#${vc.id}">${escapeHtml(vc.name)}</a></li>`).join('\n');
  const byCountry = (visas) => {
    const groups = [];
    for (const v of visas) {
      const g = groups.find((x) => x.vc === v.country);
      const name = v.name.replace(/ \([^)]*\)$/, '');
      if (g) g.names.push(name); else groups.push({ vc: v.country, names: [name] });
    }
    return listText(groups.map((g) => `${the(g.vc)} (${listText(g.names)})`));
  };
  // A fixed salary floor: not a remote work visa, and not a salary that only earns points.
  const salaried = allVisas.filter((v) => v.usd && v.kind !== 'Remote work' && !v.salary.points).sort((a, b) => a.usd - b.usd);
  const lowest = salaried[0];
  const sortedRemote = [...remote].sort((a, b) => a.usd - b.usd);
  const faq = [
    ['Which countries offer work visas without a job offer?', `Several routes let you move or settle without a job offer: ${byCountry(noOffer)}. Most need a points score, a recognised qualification, a top university degree or an endorsement instead.`],
    ['Which countries have a digital nomad or remote work visa?', `Of the ${list.length} countries here, ${remote.length} do: ${listText(sortedRemote.map((v) => `${the(v.country)} (${v.salary.short}, about ${usdText(v.usd)} a year)`))}. They are for people paid by employers or clients abroad and do not let you take a local job.`],
    ['Which work visa has the lowest salary requirement?', `Among the routes here with a fixed salary floor, the lowest is ${the(lowest.country)}’s ${lowest.name} at ${lowest.salary.short}${lowest.salary.currency === 'USD' ? '' : `, about ${usdText(lowest.usd)}`}. Others tie pay to the market rate or the national average instead of a fixed figure, including the main routes in ${listText(list.filter((vc) => !visaMain(vc).salary).map((vc) => the(vc)))}.`],
    ['Which work visas lead to permanent residence?', `Some give permanent residence straight away: ${byCountry(allVisas.filter((v) => v.kind === 'Permanent residence' && /^Permanent/.test(v.stay)))}. Most employer visas can lead there after 2 to 5 years; the UAE and India have no standard route to permanent residence for workers.`],
    ['Will I pay tax in the country I move to?', 'Usually, yes: most countries tax you as a resident once you live there for more than 183 days in a year, and your salary is taxed where you do the work. SalaryTrio’s take-home calculators for the countries above show income tax and social security on any salary.'],
  ].map(([q, a]) => `      <h3>${escapeHtml(q)}</h3>\n      <p>${escapeHtml(a)}</p>`).join('\n');
  const findings = [
    [String(allVisas.length), `work and expat visas in ${list.length} countries, each with its salary rule and a link to the official page.`],
    [String(noOffer.length), `routes need no job offer, from Canada’s Express Entry to Germany’s Opportunity Card.`],
    [String(remote.length), `countries offer a remote work visa: ${listText(sortedRemote.map((v) => the(v.country)))}.`],
  ].map(([value, text]) => `      <div class="finding"><strong>${value}</strong><span>${escapeHtml(text)}</span></div>`).join('\n');
  const lede = `Moving abroad for work? These are the main visas that let people from other countries work in ${list.length} popular destinations: who each is for, the minimum salary in local money and US dollars, what that salary takes home after tax, and whether it leads to permanent residence.`;
  const title = `Work Visas by Country ${US_YEAR}: Salary Requirements | SalaryTrio`;
  const description = `Work and expat visas in ${list.length} countries for people moving abroad: minimum salaries in local money and US dollars, take-home pay, remote work visas and residence.`;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'SalaryTrio', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Work visas by country', item: `${siteUrl}/${WORK_VISAS_SLUG}` },
        ],
      },
      {
        '@type': 'Article',
        headline: `Work visas by country, ${US_YEAR}: salary requirements`,
        description,
        url: `${siteUrl}/${WORK_VISAS_SLUG}`,
        dateModified: VISAS_CHECKED,
        author: { '@type': 'Organization', name: 'SalaryTrio', url: `${siteUrl}/` },
        publisher: { '@type': 'Organization', name: 'SalaryTrio', url: `${siteUrl}/` },
        about: list.map((vc) => ({ '@type': 'Country', name: vc.name })),
      },
    ],
  }, null, 2).replace(/^/gm, '    ');
  let html = readFileSync(join(root, 'src', 'work-visas.html'), 'utf8');
  const values = {
    TITLE: escapeHtml(title),
    OG_TITLE: escapeHtml(title.replace(' | SalaryTrio', '')),
    DESCRIPTION: escapeHtml(description),
    SLUG: WORK_VISAS_SLUG,
    JSONLD: jsonLd,
    LEDE: escapeHtml(lede),
    CHECKED_ISO: VISAS_CHECKED,
    CHECKED: dateText(VISAS_CHECKED),
    FX_ISO: FX.date,
    FX: dateText(FX.date),
    FINDINGS: findings,
    JUMP: jump,
    ROWS: rowsHtml,
    COUNTRIES: sections,
    FAQ: faq,
  };
  for (const [key, value] of Object.entries(values)) html = html.replaceAll(`__SALARYTRIO_WV_${key}__`, () => value);
  html = withAnalytics(`${WORK_VISAS_SLUG}.html`, html);
  if (/__SALARYTRIO_[A-Z0-9_]+__/.test(html)) throw new Error(`Unreplaced placeholder in ${WORK_VISAS_SLUG}.html`);
  writeFileSync(join(dist, `${WORK_VISAS_SLUG}.html`), html);
  contentHash.update(WORK_VISAS_SLUG).update(html);
}

// Amount pages: "$25 an hour" and "$50,000 a year". Each one is data, not filler: the
// conversions at several weekly hours, and take-home in every state page, all from
// the same engine and state rules as the calculators. They live at the URLs Google
// already knew from the old amount pages.
function engineConvert(amount, source, hours100) {
  if (buildEngine.convert(engineInput(amount), source, 2, hours100, 52) !== 1) throw new Error(`convert rejected ${amount}`);
  return { hourly: engineSlot(0), monthly: engineSlot(1), yearly: engineSlot(2), biweekly: engineSlot(3), weekly: engineSlot(4), daily: engineSlot(5) };
}
const amountSlugs = [...HOURLY_PAGES.map((h) => `${h}-an-hour`), ...YEARLY_PAGES.map((y) => `${y}-a-year`)];
// Only the rates people actually search for are indexable. Every other rate stays a real,
// linked, accurate page, but carries noindex so sixty near-identical pages do not dilute
// the site. Add a rate here once Search Console shows it earning impressions.
const INDEXED_HOURLY = [15, 18, 20, 25, 30, 35, 40, 45, 50, 60, 75, 100];
const INDEXED_YEARLY = [30000, 40000, 50000, 60000, 70000, 75000, 80000, 100000, 120000, 150000, 200000];
const indexedAmountSlugs = new Set([
  ...INDEXED_HOURLY.map((h) => `${h}-an-hour`),
  ...INDEXED_YEARLY.map((y) => `${y}-a-year`),
]);
for (const slug of indexedAmountSlugs) {
  if (!amountSlugs.includes(slug)) throw new Error(`Indexed amount page ${slug} is not built`);
}
const noindexAmountSlugs = new Set(amountSlugs.filter((slug) => !indexedAmountSlugs.has(slug)));
{
  const { parseCents, formatCents } = await import(pathToFileURL(join(root, 'src', 'state-tax.mjs')).href);
  const template = readFileSync(join(root, 'src', 'amount.html'), 'utf8');
  const whole = (text) => text.replace(/\.00$/, '');
  const stateRowsFor = (yearlyPlain) => states.map((st) => {
    const r = takeHome(statePage(st), yearlyPlain, 4000, 0);
    const federal = formatCents(parseCents(r.tax) + parseCents(r.social));
    return { st, r, federal, net: parseCents(r.year) };
  }).sort((a, b) => (b.net > a.net ? 1 : b.net < a.net ? -1 : a.st.name.localeCompare(b.st.name)));
  const stateRowsHtml = (rows) => rows.map(({ st, r, federal }) => `            <tr data-state="${st.abbr}"><th scope="row"><a href="/${st.slug}">${escapeHtml(st.name)}</a></th><td class="num">$${federal}</td><td class="num">$${r.stateTotal}</td><td class="num">$${r.year}</td><td class="num">$${r.month}</td><td class="num">$${r.biweekly}</td></tr>`).join('\n');
  const parityOf = new Map(COL_STATES.map((s) => [s.abbr, s.parity]));
  const colLine = (rows, label) => {
    const adj = rows.map(({ st, net }) => ({ name: st.name, adj: Math.round((Number(net) * 100000) / parityOf.get(st.abbr)) }))
      .sort((x, y) => y.adj - x.adj || x.name.localeCompare(y.name));
    const [a, b, c] = adj;
    const z = adj[adj.length - 1];
    return `Once living costs count, ${label} goes furthest in ${a.name}, ${b.name} and ${c.name}, where take-home is worth ${colDollars(c.adj, false)} to ${colDollars(a.adj, false)} at US-average prices, and least far in ${z.name} (${colDollars(z.adj, false)}). See every state in the <a href="/cost-of-living-adjusted-take-home-pay">cost-of-living ranking</a>, or set your withholding on this pay with the <a href="/w4-calculator">W-4 calculator</a>.`;
  };
  const tile = (label, value, main = false) => `      <div class="tile${main ? ' main' : ''}"><span>${label}</span><strong>$${value}</strong></div>`;
  const method = [
    'Gross pay = hourly rate × hours per week × 52 weeks. Monthly is yearly ÷ 12; bi-weekly is weekly × 2; a day is 8 hours.',
    `Take-home is for a single filer with this as their only job, using ${US_YEAR} federal brackets, the ${usd(FEDERAL[US_YEAR].std)} standard deduction, Social Security (6.2% up to ${usd(FEDERAL[US_YEAR].ssBase)}) and Medicare (1.45%).`,
    `State figures add each state’s ${US_YEAR} income tax and employee payroll contributions (its 2026 rules where ${US_YEAR} figures are not yet published); see the <a href="${STATES_HUB}">state paycheck calculators</a> for the rules and sources. City taxes, 401(k) and health deductions are not included.`,
  ].map((item) => `          <li>${item}</li>`).join('\n');
  const statesCount = states.length;

  function writePage(slug, fields) {
    let html = template;
    for (const [key, value] of Object.entries(fields)) html = html.replaceAll(`__SALARYTRIO_AM_${key}__`, () => value);
    if (noindexAmountSlugs.has(slug)) {
      const viewport = '<meta name="viewport" content="width=device-width, initial-scale=1">';
      if (!html.includes(viewport)) throw new Error(`No viewport meta to anchor noindex in ${slug}.html`);
      // follow, so the links to the state pages and the hub still count.
      html = html.replace(viewport, `${viewport}\n  <meta name="robots" content="noindex, follow">`);
    }
    html = withAnalytics(`${slug}.html`, html);
    if (/__SALARYTRIO_[A-Z0-9_]+__/.test(html)) throw new Error(`Unreplaced placeholder in ${slug}.html`);
    writeFileSync(join(dist, `${slug}.html`), html);
    contentHash.update(slug).update(html);
  }
  function jsonLd(slug, name, description, faq, headline = name) {
    return JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'SalaryTrio', item: `${siteUrl}/` },
            { '@type': 'ListItem', position: 2, name: 'Hourly to salary', item: `${siteUrl}/hourly-to-salary` },
            { '@type': 'ListItem', position: 3, name, item: `${siteUrl}/${slug}` },
          ],
        },
        { '@type': 'Article', headline, description, dateModified: STATES_CHECKED, author: { '@type': 'Organization', name: 'SalaryTrio', url: `${siteUrl}/` }, mainEntityOfPage: `${siteUrl}/${slug}` },
        {
          '@type': 'FAQPage',
          mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        },
      ],
    }, null, 2).replace(/^/gm, '    ');
  }
  // Six either side, so the $1 grid and the $5 grid meet: $40 and $50 both link to $45.
  function nearby(list, index, slugOf, labelOf) {
    const from = Math.max(0, index - 6);
    return list.slice(from, from + 13).filter((_, i) => from + i !== index)
      .map((v) => `          <li><a href="/${slugOf(v)}">${labelOf(v)}</a></li>`).join('\n');
  }
  function nearest(list, value) {
    return list.reduce((best, item) => (Math.abs(item - value) < Math.abs(best - value) ? item : best));
  }
  function fitTitle(options, what) {
    const title = options.find((t) => t.length <= 53);
    if (!title) throw new Error(`No title fits ${what}: ${options.map((t) => `${t.length} ${t}`).join(' | ')}`);
    return title;
  }
  function fitMeta(options, what) {
    const description = options.find((d) => d.length <= 170);
    if (!description) throw new Error(`No meta fits ${what}: ${options.map((d) => d.length).join(', ')}`);
    return description;
  }
  const faqHtml = (faq) => faq.map(([q, a]) => `      <h3>${escapeHtml(q)}</h3>\n      <p>${escapeHtml(a)}</p>`).join('\n');
  const hoursLede = 'Gross pay before tax for 52 paid weeks. Full-time is usually 35 to 40 hours. Working fewer hours? The <a href="/pro-rata-salary-calculator">pro-rata salary calculator</a> turns a full-time salary into part-time or term-time pay.';
  const hourlyHub = [];
  const yearlyHub = [];

  HOURLY_PAGES.forEach((h, index) => {
    const slug = `${h}-an-hour`;
    const base = engineConvert(String(h), 0, 4000);
    const rows = stateRowsFor(base.yearly.replaceAll(',', ''));
    const best = rows[0];
    const worst = rows[rows.length - 1];
    const bestNames = rows.filter((x) => x.net === best.net).map((x) => x.st.name).sort();
    const bestText = tiedText(bestNames);
    const hoursRows = ['20', '25', '30', '35', '37.5', '40', '45', '50'].map((hours) => {
      const c = engineConvert(String(h), 0, Math.round(Number(hours) * 100));
      return `            <tr${hours === '40' ? ' class="current"' : ''}><th scope="row">${hours} hours</th><td class="num">$${c.weekly}</td><td class="num">$${c.monthly}</td><td class="num">$${c.yearly}</td></tr>`;
    }).join('\n');
    const yearlyGross = whole(base.yearly);
    const after = whole(best.r.year);
    const yearlyMatch = nearest(YEARLY_PAGES, h * 2080);
    const title = fitTitle([
      `Up to $${after} After Tax: $${h} an Hour Is $${yearlyGross}`,
      `Up to $${after} After Tax: $${h} an Hour`,
    ], slug);
    const description = fitMeta([
      `$${h} an hour is $${yearlyGross} before tax and up to $${after} after ${US_YEAR} federal tax, in ${bestText}. A month is $${base.monthly} before tax. Most states leave less.`,
      `$${h} an hour is $${yearlyGross} a year before tax and up to $${after} after ${US_YEAR} federal tax. Most states leave less.`,
    ], slug);
    const headline = `Up to $${after} after tax on $${h} an hour`;
    const faq = amountFaq({
      kind: 'hour', hourly: String(h), yearly: yearlyGross, monthly: base.monthly, biweekly: base.biweekly, weekly: base.weekly,
      afterTax: best.r.year, afterMonth: best.r.month, bestText, worstName: worst.st.name, worstYear: worst.r.year,
      place: statesHere, noIncomeTax: best.st.noIncomeTax,
    });
    hourlyHub.push({ label: `$${h} an hour`, href: `/${slug}`, weekly: base.weekly, monthly: base.monthly, yearly: base.yearly, after: best.r.year });
    writePage(slug, {
      SLUG: slug,
      TITLE: escapeHtml(title),
      DESCRIPTION: escapeHtml(description),
      JSONLD: jsonLd(slug, headline, description, faq),
      KICKER: 'Hourly to salary · 40 hours a week, 52 weeks a year',
      H1: `<em>Up to $${best.r.year} after tax</em>. $${h} an hour is $${yearlyGross} before tax.`,
      LEDE: `At $${h} an hour, a full-time year of 2,080 hours pays $${yearlyGross} before tax: $${base.monthly} a month or $${base.biweekly} every two weeks. After ${US_YEAR} federal tax and FICA, a single filer keeps $${best.r.year} a year in ${bestText}${best.st.noIncomeTax ? ', with no state income tax,' : ''} and $${worst.r.year} in ${worst.st.name}, the lowest of ${statesHere}.`,
      TILES: [tile('Up to, after tax', best.r.year, true), tile('Per year, before tax', base.yearly), tile('Per month', base.monthly), tile('Bi-weekly', base.biweekly), tile('Per week', base.weekly), tile('Per 8-hour day', base.daily)].join('\n'),
      CTA_HREF: `/?hourly=${h}`,
      HOURS_TITLE: `$${h} an hour at other weekly hours`,
      HOURS_LEDE: hoursLede,
      HOURS_TABLE: `          <thead><tr><th scope="col">Hours a week</th><th scope="col" class="num">Weekly</th><th scope="col" class="num">Monthly</th><th scope="col" class="num">Yearly</th></tr></thead>\n          <tbody>\n${hoursRows}\n          </tbody>`,
      STATES_TITLE: `$${h} an hour after tax, by state`,
      STATES_LEDE: `Take-home pay on $${yearlyGross} a year (40 hours at $${h}) in ${US_YEAR}, highest first.`,
      COL: colLine(rows, `$${h} an hour`),
      STATE_ROWS: stateRowsHtml(rows),
      METHOD: method,
      FAQ: faqHtml(faq),
      NEARBY_TITLE: 'Other hourly wages',
      NEARBY: nearby(HOURLY_PAGES, index, (v) => `${v}-an-hour`, (v) => `$${v} an hour`),
      EQUIV_TITLE: 'The same pay as a salary',
      EQUIV: `          <li><a href="/${yearlyMatch}-a-year">$${yearlyMatch.toLocaleString('en-US')} a year</a></li>\n          <li><a href="/hourly-to-salary">All hourly and yearly rates</a></li>`,
    });
  });

  YEARLY_PAGES.forEach((y, index) => {
    const slug = `${y}-a-year`;
    const base = engineConvert(String(y), 2, 4000);
    const rows = stateRowsFor(String(y));
    const best = rows[0];
    const worst = rows[rows.length - 1];
    const bestNames = rows.filter((x) => x.net === best.net).map((x) => x.st.name).sort();
    const bestText = tiedText(bestNames);
    const label = `$${y.toLocaleString('en-US')}`;
    const hoursRows = ['30', '35', '37.5', '40', '45', '50'].map((hours) => {
      const c = engineConvert(String(y), 2, Math.round(Number(hours) * 100));
      return `            <tr${hours === '40' ? ' class="current"' : ''}><th scope="row">${hours} hours</th><td class="num">$${c.hourly}</td><td class="num">$${c.weekly}</td></tr>`;
    }).join('\n');
    const after = whole(best.r.year);
    const hourlyMatch = nearest(HOURLY_PAGES, y / 2080);
    const plain = y.toLocaleString('en-US');
    // Searchers ask "50000 a year is how much an hour". Lead with that rate
    // (salary ÷ 2,080, the same figure the engine prints). After-tax stays second,
    // in the meta and the following sentence, so a long take-home figure cannot
    // push the hourly rate out of the title.
    const answer = `${label} a year is $${base.hourly} an hour`;
    const title = fitTitle([
      `${label} a Year Is $${base.hourly} an Hour`,
    ], slug);
    const description = fitMeta([
      `${label} a year is $${base.hourly} an hour before tax and up to $${after} after ${US_YEAR} federal tax, in ${bestText}. A month is $${base.monthly} before tax. Most states leave less.`,
      `${label} a year is $${base.hourly} an hour before tax and up to $${after} after ${US_YEAR} federal tax. Most states leave less.`,
    ], slug);
    const headline = `${answer}.`;
    const faq = amountFaq({
      kind: 'year', hourly: base.hourly, yearly: plain, monthly: base.monthly, biweekly: base.biweekly, weekly: base.weekly,
      afterTax: best.r.year, afterMonth: best.r.month, bestText, worstName: worst.st.name, worstYear: worst.r.year,
      place: statesHere, noIncomeTax: best.st.noIncomeTax,
    });
    yearlyHub.push({ label: `${label} a year`, href: `/${slug}`, hourly: base.hourly, monthly: base.monthly, weekly: base.weekly, after: best.r.year });
    writePage(slug, {
      SLUG: slug,
      TITLE: escapeHtml(title),
      DESCRIPTION: escapeHtml(description),
      JSONLD: jsonLd(slug, `${label} a year`, description, faq, headline),
      KICKER: 'Salary to hourly · 40 hours a week, 52 weeks a year',
      H1: `${label} a year is <em>$${base.hourly} an hour</em>.`,
      LEDE: `${label} a year is $${base.hourly} an hour before tax, over 2,080 working hours, or $${base.monthly} a month. After ${US_YEAR} federal tax and FICA, a single filer takes home $${best.r.year} a year in ${bestText}${best.st.noIncomeTax ? ', with no state income tax,' : ''} and $${worst.r.year} in ${worst.st.name}, the lowest of ${statesHere}: $${best.r.month} to $${worst.r.month} a month.`,
      TILES: [tile('Up to, after tax', best.r.year, true), tile('Per hour, before tax', base.hourly), tile('Per month', base.monthly), tile('Bi-weekly', base.biweekly), tile('Per week', base.weekly), tile('Per 8-hour day', base.daily)].join('\n'),
      CTA_HREF: `/?yearly=${y}`,
      HOURS_TITLE: `${label} a year as an hourly rate at other hours`,
      HOURS_LEDE: hoursLede,
      HOURS_TABLE: `          <thead><tr><th scope="col">Hours a week</th><th scope="col" class="num">Hourly rate</th><th scope="col" class="num">Weekly</th></tr></thead>\n          <tbody>\n${hoursRows}\n          </tbody>`,
      STATES_TITLE: `${label} a year after tax, by state`,
      STATES_LEDE: `Take-home pay on ${label} in ${US_YEAR}, highest first.`,
      COL: colLine(rows, label),
      STATE_ROWS: stateRowsHtml(rows),
      METHOD: method,
      FAQ: faqHtml(faq),
      NEARBY_TITLE: 'Other salaries',
      NEARBY: nearby(YEARLY_PAGES, index, (v) => `${v}-a-year`, (v) => `$${v.toLocaleString('en-US')} a year`),
      EQUIV_TITLE: 'The same pay as an hourly wage',
      EQUIV: `          <li><a href="/${hourlyMatch}-an-hour">$${hourlyMatch} an hour</a></li>\n          <li><a href="/hourly-to-salary">All hourly and yearly rates</a></li>`,
    });
  });

  const wageTitle = 'Hourly to Salary: 84 Rates and Take-Home Pay';
  if (`${wageTitle} | SalaryTrio`.length > 66) throw new Error('Hourly-to-salary title is too long');
  const wageDescription = `All ${HOURLY_PAGES.length} hourly wages and ${YEARLY_PAGES.length} yearly salaries at 40 hours a week, with ${US_YEAR} take-home for a single filer in the highest state. State tax is on each page.`;
  if (wageDescription.length > 170) throw new Error(`Hourly-to-salary meta is ${wageDescription.length}`);
  const wageRows = (items, cells) => items.map((item) => `            <tr><th scope="row"><a href="${item.href}">${escapeHtml(item.label)}</a></th>${cells(item)}</tr>`).join('\n');
  const wageJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'SalaryTrio', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Hourly to salary', item: `${siteUrl}/hourly-to-salary` },
        ],
      },
      {
        '@type': 'ItemList',
        name: 'Hourly wages and yearly salaries',
        numberOfItems: hourlyHub.length + yearlyHub.length,
        itemListElement: [...hourlyHub, ...yearlyHub].map((item, i) => ({
          '@type': 'ListItem', position: i + 1, name: item.label, url: `${siteUrl}${item.href}`,
        })),
      },
    ],
  }, null, 2).replace(/^/gm, '    ');
  let wageHtml = readFileSync(join(root, 'src', 'hourly-to-salary.html'), 'utf8');
  const wageFields = {
    TITLE: escapeHtml(wageTitle),
    DESCRIPTION: escapeHtml(wageDescription),
    JSONLD: wageJsonLd,
    YEAR: US_YEAR,
    STD: usd(FEDERAL[US_YEAR].std),
    SS: usd(FEDERAL[US_YEAR].ssBase),
    HOURLY_ROWS: wageRows(hourlyHub, (item) => `<td class="num">$${item.weekly}</td><td class="num">$${item.monthly}</td><td class="num">$${item.yearly}</td><td class="num">Up to $${item.after}</td>`),
    YEARLY_ROWS: wageRows(yearlyHub, (item) => `<td class="num">$${item.hourly}</td><td class="num">$${item.weekly}</td><td class="num">$${item.monthly}</td><td class="num">Up to $${item.after}</td>`),
  };
  for (const [key, value] of Object.entries(wageFields)) wageHtml = wageHtml.replaceAll(`__SALARYTRIO_WAGE_${key}__`, () => value);
  wageHtml = withAnalytics('hourly-to-salary.html', wageHtml);
  if (/__SALARYTRIO_[A-Z0-9_]+__/.test(wageHtml)) throw new Error('Unreplaced placeholder in hourly-to-salary.html');
  writeFileSync(join(dist, 'hourly-to-salary.html'), wageHtml);
  contentHash.update('hourly-to-salary').update(wageHtml);
}

const staticFiles = [
  'work-hours-by-country.html',
  'privacy.html',
  'about.html',
  'salary-calculator-widget.html',
  'contact.html',
  '404.html',
  'og-image.png',
  'icon-192.png',
  'icon-512.png',
  'manifest.webmanifest',
  '7f3a9c4e2b81d605a4e9f1c3b728d506.txt',
  'favicon.ico',
  'favicon.png',
  'robots.txt',
  'ads.txt',
];
function staticContent(file) {
  const bytes = readFileSync(join(root, 'src', file));
  return file.endsWith('.html') ? withAnalytics(file, bytes.toString('utf8')) : bytes;
}
// 2027 tax brackets page: every figure from src/federal-brackets.mjs (IRS Rev. Procs), and
// the paycheck comparison from the Wasm engine (regime 8 = 2027, regime 1 = 2026).
const TAX_BRACKETS_SLUG = '2027-tax-brackets';
{
  const { FEDERAL_YEARS, STATUSES, RATES, bracketTax } = await import(pathToFileURL(join(root, 'src', 'federal-brackets.mjs')).href);
  const y27 = FEDERAL_YEARS[2027];
  const y26 = FEDERAL_YEARS[2026];
  const d = (n) => usd(n);
  const ranges = (limits) => RATES.map((rate, i) => {
    const lower = i === 0 ? 0 : limits[i - 1];
    const upper = limits[i];
    return upper === undefined ? `Over ${d(lower)}` : i === 0 ? `Up to ${d(upper)}` : `${d(lower + 1)} to ${d(upper)}`;
  });
  const statusTables = STATUSES.map(([key, label]) => {
    const a = ranges(y27.brackets[key]);
    const b = ranges(y26.brackets[key]);
    const rows = RATES.map((rate, i) => `              <tr><th scope="row">${rate}%</th><td class="num">${a[i]}</td><td class="num">${b[i]}</td></tr>`).join('\n');
    return `        <div>
          <h3 id="brackets-${key}">${label}</h3>
          <div class="table-wrap">
            <table data-brackets="${key}">
              <thead><tr><th scope="col">Rate</th><th scope="col" class="num">2027 taxable income</th><th scope="col" class="num">2026</th></tr></thead>
              <tbody>
${rows}
              </tbody>
            </table>
          </div>
        </div>`;
  }).join('\n');
  const stdRows = STATUSES.map(([key, label]) => `            <tr><th scope="row">${label}</th><td class="num">${d(y27.standard[key])}</td><td class="num">${d(y26.standard[key])}</td><td class="num">+${d(y27.standard[key] - y26.standard[key])}</td></tr>`).join('\n');
  const cgRows = STATUSES.map(([key, label]) => `            <tr><th scope="row">${label}</th><td class="num">Up to ${d(y27.capitalGains[key][0])}</td><td class="num">${d(y27.capitalGains[key][0] + 1)} to ${d(y27.capitalGains[key][1])}</td><td class="num">Over ${d(y27.capitalGains[key][1])}</td></tr>`).join('\n');
  // Federal income tax for a single filer on common salaries, 2026 against 2027, from the engine.
  const engineTax = (amount, regime) => {
    if (buildEngine.calc_tax(engineInput(String(amount)), 2, 2, 4000, 52, regime, 0) !== 1) throw new Error('calc_tax');
    return Math.round(Number(engineSlot(4).replaceAll(',', '')) * 100);
  };
  const money = (cents) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const salaries = [40000, 50000, 60000, 75000, 100000, 150000, 200000];
  const payRows = salaries.map((s) => {
    const a = engineTax(s, 1);
    const b = engineTax(s, 8);
    return `            <tr data-salary="${s}"><th scope="row">${d(s)}</th><td class="num">${money(a)}</td><td class="num">${money(b)}</td><td class="num">${money(a - b)}</td></tr>`;
  }).join('\n');
  const at75 = engineTax(75000, 1) - engineTax(75000, 8);
  const sample = bracketTax((75000 - y27.standard.single) * 100, y27.brackets.single);
  const body = `    <p class="kicker">IRS figures for income earned in 2027</p>
    <h1>2027 tax brackets and <em>standard deduction</em></h1>
    <p class="lede">The IRS published the 2027 figures on 5 November 2026 (Revenue Procedure 2026-35). They apply to income earned from 1 January to 31 December 2027, which you report on the return you file in early 2028, and to paycheck withholding from January. For the return you file in 2027, use the 2026 figures, shown alongside.</p>
    <div class="tiles">
      <div class="tile main"><span>Standard deduction, single</span><strong>${d(y27.standard.single)}</strong></div>
      <div class="tile"><span>Married filing jointly</span><strong>${d(y27.standard.joint)}</strong></div>
      <div class="tile"><span>Head of household</span><strong>${d(y27.standard.head)}</strong></div>
      <div class="tile"><span>37% rate, single, over</span><strong>${d(y27.brackets.single[5])}</strong></div>
      <div class="tile"><span>Social Security wage base</span><strong>${d(y27.ssBase)}</strong></div>
    </div>

    <form class="calc" id="tb-calc" onsubmit="return false">
      <h2>Your federal income tax, 2027 and 2026</h2>
      <div class="calc-fields">
        <label>Income ($)<input id="tb-income" type="text" inputmode="decimal" value="75000" autocomplete="off"></label>
        <label>Filing status
          <select id="tb-status" autocomplete="off">
${STATUSES.map(([key, label]) => `            <option value="${key}"${key === 'single' ? ' selected' : ''}>${label}</option>`).join('\n')}
          </select>
        </label>
        <label>The amount is
          <select id="tb-kind" autocomplete="off">
            <option value="gross" selected>Income before the standard deduction</option>
            <option value="taxable">Taxable income</option>
          </select>
        </label>
      </div>
      <div class="calc-out" aria-live="polite">
        <div><span>2027</span><strong id="tb-tax-2027">${money(sample)}</strong><em id="tb-rate-2027"></em></div>
        <div><span>2026</span><strong id="tb-tax-2026">${money(bracketTax((75000 - y26.standard.single) * 100, y26.brackets.single))}</strong><em id="tb-rate-2026"></em></div>
      </div>
      <small>Federal income tax only, with the standard deduction and no credits. For take-home pay after Social Security, Medicare and state tax, use the <a href="/us-take-home-pay-calculator">paycheck calculator</a>.</small>
    </form>

    <section aria-labelledby="brackets-title">
      <h2 id="brackets-title">2027 federal income tax brackets</h2>
      <p>The seven rates stay the same: 10%, 12%, 22%, 24%, 32%, 35% and 37%. Each applies only to the slice of taxable income inside its range, and every threshold rose about 3% for inflation.</p>
      <div class="status-grid">
${statusTables}
      </div>
    </section>

    <section aria-labelledby="standard-title">
      <h2 id="standard-title">2027 standard deduction</h2>
      <p>Taxable income is your income minus the standard deduction (or your itemized deductions, if larger). If you are 65 or older or blind, add ${d(y27.aged.unmarried)} if you are unmarried or ${d(y27.aged.married)} if married, for each (2026: ${d(y26.aged.unmarried)} and ${d(y26.aged.married)}).</p>
      <div class="table-wrap">
        <table data-standard>
          <thead><tr><th scope="col">Filing status</th><th scope="col" class="num">2027</th><th scope="col" class="num">2026</th><th scope="col" class="num">Change</th></tr></thead>
          <tbody>
${stdRows}
          </tbody>
        </table>
      </div>
    </section>

    <section aria-labelledby="pay-title">
      <h2 id="pay-title">What it means for your paycheck</h2>
      <p>Wider brackets and a bigger standard deduction mean slightly less federal income tax on the same pay. A single filer earning $75,000 pays ${money(at75)} less in 2027. Social Security still takes 6.2%, now on pay up to ${d(y27.ssBase)}, and Medicare 1.45%, plus 0.9% above $200,000.</p>
      <div class="table-wrap">
        <table data-paycheck>
          <thead><tr><th scope="col">Salary (single)</th><th scope="col" class="num">Federal income tax 2026</th><th scope="col" class="num">2027</th><th scope="col" class="num">You keep more</th></tr></thead>
          <tbody>
${payRows}
          </tbody>
        </table>
      </div>
      <p>See your full take-home, with your state’s tax, in the <a href="/state-paycheck-calculators">state paycheck calculators</a>, set your withholding with the <a href="/w4-calculator">2027 W-4 calculator</a>, or see what a raise or bonus adds with the <a href="/bonus-tax-calculator">bonus tax calculator</a>.</p>
    </section>

    <section aria-labelledby="cg-title">
      <h2 id="cg-title">2027 long-term capital gains rates</h2>
      <p>Gains on investments held for more than a year, and qualified dividends, are taxed at 0%, 15% or 20% depending on taxable income. 2026 limits for single filers were ${d(y26.capitalGains.single[0])} and ${d(y26.capitalGains.single[1])}.</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th scope="col">Filing status</th><th scope="col" class="num">0%</th><th scope="col" class="num">15%</th><th scope="col" class="num">20%</th></tr></thead>
          <tbody>
${cgRows}
          </tbody>
        </table>
      </div>
    </section>

    <section class="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">Questions</h2>
      <h3>Which brackets do I use for the return I file in 2027?</h3>
      <p>The 2026 brackets. A return covers the income of the year before, so the return you file by April 2027 uses the 2026 figures (standard deduction ${d(y26.standard.single)} single, ${d(y26.standard.joint)} married filing jointly). The 2027 figures are for the return you file in 2028. The <a href="/tax-refund-calculator">tax refund calculator</a> estimates that 2026 return.</p>
      <h3>Does a higher bracket mean all my income is taxed more?</h3>
      <p>No. Only the part of your taxable income above a threshold is taxed at the higher rate. A single filer with ${d(75000)} of income has ${d(75000 - y27.standard.single)} of taxable income in 2027: 10% on the first ${d(y27.brackets.single[0])}, 12% on the next part and 22% on the rest, ${money(sample)} in all, or ${(sample / 75000).toFixed(2)}% of income.</p>
      <h3>When will my paycheck change?</h3>
      <p>Employers switch to the IRS’s 2027 withholding tables with the first payroll of January 2027, so most people see slightly less federal tax withheld from their first paycheck of the year. See <a href="/2027-paycheck-changes">what changes in your 2027 paycheck</a>, state by state, and check yours with the <a href="/w4-calculator">2027 W-4 calculator</a>.</p>
      <h3>What else changes in 2027?</h3>
      <p>The child tax credit rises to ${d(y27.childCredit)} per child (up to ${d(y27.childRefundable)} refundable), from ${d(y26.childCredit)}. The Social Security wage base rises to ${d(y27.ssBase)} from ${d(y26.ssBase)}. The 0.9% Additional Medicare Tax still starts at $200,000 for single filers, which is not adjusted for inflation.</p>
    </section>

    <section class="sources" aria-labelledby="sources-title">
      <h2 id="sources-title">Sources</h2>
      <ul>
        <li><a href="${y27.source[1]}" rel="noopener">${y27.source[0]}</a> and the <a href="${y27.release[1]}" rel="noopener">IRS announcement</a></li>
        <li><a href="${y26.source[1]}" rel="noopener">${y26.source[0]}</a></li>
        <li><a href="https://www.ssa.gov/oact/cola/cbb.html" rel="noopener">SSA: Contribution and benefit base</a></li>
      </ul>
    </section>`;
  const title = '2027 Tax Brackets and Standard Deduction';
  const description = `2027 federal tax brackets for every filing status, the ${d(y27.standard.single)} standard deduction (${d(y27.standard.joint)} joint) and what changes from 2026, from the IRS.`;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'SalaryTrio', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: '2027 tax brackets', item: `${siteUrl}/${TAX_BRACKETS_SLUG}` },
        ],
      },
      {
        '@type': 'Article',
        headline: title,
        description,
        url: `${siteUrl}/${TAX_BRACKETS_SLUG}`,
        datePublished: '2026-11-24',
        dateModified: TAX_CHECKED,
        author: { '@type': 'Organization', name: 'SalaryTrio', url: `${siteUrl}/` },
        publisher: { '@type': 'Organization', name: 'SalaryTrio', url: `${siteUrl}/` },
      },
    ],
  }, null, 2).replace(/^/gm, '    ');
  const data = JSON.stringify({ rates: RATES, years: { 2027: { brackets: y27.brackets, standard: y27.standard }, 2026: { brackets: y26.brackets, standard: y26.standard } } });
  let html = readFileSync(join(root, 'src', 'tax-brackets.html'), 'utf8');
  for (const [key, value] of Object.entries({ TITLE: escapeHtml(title), DESCRIPTION: escapeHtml(description), SLUG: TAX_BRACKETS_SLUG, JSONLD: jsonLd, BODY: body, DATA: data })) {
    html = html.replaceAll(`__SALARYTRIO_TB_${key}__`, () => value);
  }
  html = withAnalytics(`${TAX_BRACKETS_SLUG}.html`, html);
  if (/__SALARYTRIO_[A-Z0-9_]+__/.test(html)) throw new Error('Unreplaced placeholder in the tax brackets page');
  writeFileSync(join(dist, `${TAX_BRACKETS_SLUG}.html`), html);
  contentHash.update(TAX_BRACKETS_SLUG).update(html);
}

// 2027 paycheck changes: what is different from January, with the same salary worked out
// under both years by the same code as the calculators (takeHome, caFigures). Reuses the
// tax-brackets template for its styles; its calculator script skips pages without one.
const CHANGES_SLUG = '2027-paycheck-changes';
{
  const { FEDERAL_YEARS } = await import(pathToFileURL(join(root, 'src', 'federal-brackets.mjs')).href);
  const { PRETAX_LIMITS } = await import(pathToFileURL(join(root, 'src', 'us-federal.mjs')).href);
  const { CA } = await import(pathToFileURL(join(root, 'src', 'country-tax.mjs')).href);
  const { caFigures, caSlug, CA_ORDER } = await import(pathToFileURL(join(root, 'src', 'ca-provinces.mjs')).href);
  const { CA_PROVINCES } = await import(pathToFileURL(join(root, 'src', 'country-tax.mjs')).href);
  const y27 = FEDERAL_YEARS[2027];
  const y26 = FEDERAL_YEARS[2026];
  const d = (n) => usd(n);
  const n = (text) => Number(String(text).replaceAll(',', ''));
  const signed = (v) => `${v < 0 ? '−' : '+'}$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Same $75,000 single filer, paid every two weeks, under each year's rules.
  const COMPARE = ['CA', 'TX', 'FL', 'NY', 'PA', 'IL', 'OH', 'GA', 'NC', 'MI', 'NJ', 'WA'];
  const rows = COMPARE.map((abbr) => {
    const st = states.find((s) => s.abbr === abbr);
    const page = statePage(st);
    const a = takeHome(page, '75000', 4000, 0);
    const b = takeHome({ ...page, years: [page.years[1]], state: page.years[1].state }, '75000', 4000, 0);
    return { st, a, b, year: n(a.year) - n(b.year), paycheck: n(a.paycheck) - n(b.paycheck) };
  });
  const tx = rows.find((r) => r.st.abbr === 'TX');
  const stateRows = rows.map((r) => `          <tr><th scope="row"><a href="/${r.st.slug}">${escapeHtml(r.st.name)}</a></th><td>$${r.b.year}</td><td>$${r.a.year}</td><td>${signed(r.year)}</td><td>${signed(r.paycheck)}</td></tr>`).join('\n');
  const changed = states.filter((s) => s.rule2027 && s.notes2027 && !/^No change/.test(s.notes2027));
  const unchanged = states.filter((s) => s.rule2027 && /^No change/.test(s.notes2027 ?? ''));
  const pending = states.filter((s) => !s.rule2027 && !s.noIncomeTax);
  const stateList = changed.map((s) => `        <li><a href="/${s.slug}">${escapeHtml(s.name)}</a>: ${s.notes2027}</li>`).join('\n');

  const caRows = CA_ORDER.map((code) => {
    const a = caFigures(code, '65000', '2027');
    const b = caFigures(code, '65000', '2026');
    return { code, a, b, year: n(a.year) - n(b.year) };
  });
  const on = caRows.find((r) => r.code === 'ON');
  const caTable = caRows.map((r) => `          <tr><th scope="row"><a href="/${caSlug(r.code)}">${CA_PROVINCES[r.code]}</a>${r.code === 'QC' ? ' (2026 rules both years)' : ''}</th><td>$${r.b.year}</td><td>$${r.a.year}</td><td>${signed(r.year)}</td></tr>`).join('\n');
  const c27 = CA[2027];
  const c26 = CA[2026];

  const faq = [
    ['Will my paycheck go up in January 2027?',
      `For most people, slightly. The 2027 federal brackets and standard deduction are higher, so less federal tax is withheld. A single filer earning $75,000 in Texas takes home $${tx.a.year} a year in 2027, ${signed(tx.year)} on 2026, or ${signed(tx.paycheck)} a paycheck every two weeks. State changes can add to that or take some back.`],
    ['Why is my first 2027 paycheck different from December?',
      'Employers switch to the 2027 federal withholding tables, and to any new state tables, with the first pay date of January. Social Security also restarts from zero for anyone who reached the wage base in 2026, so high earners see more withheld in January than in December.'],
    ['What changes for paychecks in Canada in 2027?',
      `The base CPP rate falls from ${c26.cpp.base}% to ${c27.cpp.base}%, EI is ${c27.ei.pct}% on pay up to $${c27.ei.max.toLocaleString('en-US')}, and federal and most provincial brackets are indexed. On $65,000 in Ontario, take-home rises from $${on.b.year} to $${on.a.year} a year.`],
  ];

  const body = `    <p class="kicker">Federal, state and Canadian payroll changes from January 2027</p>
    <h1>What changes in your paycheck in 2027</h1>
    <p class="lede">Employers switch to 2027 payroll rules with the first pay date of January. Below is what changes, and the same salary worked out under both years with the rules each state and province has published.</p>
    <div class="tiles">
      <div class="tile main"><span>Standard deduction, single</span><strong>${d(y27.standard.single)}</strong></div>
      <div class="tile"><span>Social Security wage base</span><strong>${d(y27.ssBase)}</strong></div>
      <div class="tile"><span>401(k) limit</span><strong>${d(PRETAX_LIMITS[2027].k401)}</strong></div>
      <div class="tile"><span>Child tax credit</span><strong>${d(y27.childCredit)}</strong></div>
      <div class="tile"><span>Canada base CPP rate</span><strong>${c27.cpp.base}%</strong></div>
    </div>

    <section aria-labelledby="same-title">
      <h2 id="same-title">The same $75,000 salary in 2026 and 2027</h2>
      <p>A single filer with no pre-tax deductions, paid every two weeks, under each year’s federal rules and each state’s rules for that year. States that have not published 2027 figures use their 2026 rules in both columns, so the change there is federal only.</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th scope="col">State</th><th scope="col">2026 take-home</th><th scope="col">2027 take-home</th><th scope="col">Change a year</th><th scope="col">Per paycheck</th></tr></thead>
          <tbody>
${stateRows}
          </tbody>
        </table>
      </div>
      <p>Every other state is in the <a href="${STATES_HUB}">state paycheck calculators</a>; switch the tax year to compare your own pay.</p>
    </section>

    <section aria-labelledby="federal-title">
      <h2 id="federal-title">Federal changes</h2>
      <ul>
        <li>The seven rates stay at 10% to 37%, and every bracket threshold rises about 3% for inflation. See the <a href="/${TAX_BRACKETS_SLUG}">2027 tax brackets</a>.</li>
        <li>The standard deduction rises to ${d(y27.standard.single)} for single filers (from ${d(y26.standard.single)}) and ${d(y27.standard.joint)} for married couples filing jointly (from ${d(y26.standard.joint)}).</li>
        <li>The Social Security wage base rises to ${d(y27.ssBase)} from ${d(y26.ssBase)}, so earners above the old base pay 6.2% on more of their pay.</li>
        <li>The 401(k) and 403(b) limit rises to ${d(PRETAX_LIMITS[2027].k401)} from ${d(PRETAX_LIMITS[2026].k401)}, and the HSA limit to ${d(PRETAX_LIMITS[2027].hsaSelf)} self-only and ${d(PRETAX_LIMITS[2027].hsa)} family.</li>
        <li>The child tax credit rises to ${d(y27.childCredit)} per child from ${d(y26.childCredit)}. Check your withholding with the <a href="/w4-calculator">W-4 calculator</a>.</li>
      </ul>
    </section>

    <section aria-labelledby="states-title">
      <h2 id="states-title">States with published 2027 changes</h2>
      <p>These ${changed.length} have published rules that change 2027 paychecks. ${unchanged.map((s) => s.name).join(', ').replace(/, ([^,]*)$/, ' and $1')} have confirmed no change. ${pending.length} other states with an income tax have not yet published 2027 figures; their calculators use 2026 rules until they do.</p>
      <ul>
${stateList}
      </ul>
    </section>

    <section aria-labelledby="canada-title">
      <h2 id="canada-title">Canada: the same $65,000 salary in 2026 and 2027</h2>
      <p>The base CPP rate falls from ${c26.cpp.base}% to ${c27.cpp.base}%, on pay between $${c27.cpp.exemption.toLocaleString('en-US')} and $${c27.cpp.ympe.toLocaleString('en-US')} (up from $${c26.cpp.ympe.toLocaleString('en-US')}). EI is ${c27.ei.pct}% on pay up to $${c27.ei.max.toLocaleString('en-US')} (from ${c26.ei.pct}% up to $${c26.ei.max.toLocaleString('en-US')}). The federal basic personal amount rises to $${c27.fed.bpa.max.toLocaleString('en-US')}, and most provinces index their brackets; BC, Manitoba and PEI do not.</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th scope="col">Province or territory</th><th scope="col">2026 take-home</th><th scope="col">2027 take-home</th><th scope="col">Change a year</th></tr></thead>
          <tbody>
${caTable}
          </tbody>
        </table>
      </div>
      <p>Each province has its own calculator, or use the <a href="/canada-take-home-pay-calculator">Canada take-home pay calculator</a> to pick yours.</p>
    </section>

    <section aria-labelledby="faq-title">
      <h2 id="faq-title">Questions</h2>
${faq.map(([q, a]) => `      <h3>${escapeHtml(q)}</h3>\n      <p>${escapeHtml(a)}</p>`).join('\n')}
    </section>

    <section class="sources" aria-labelledby="sources-title">
      <h2 id="sources-title">Sources</h2>
      <ul>
        <li><a href="${y27.source[1]}" rel="noopener">${y27.source[0]}</a> and <a href="${y26.source[1]}" rel="noopener">${y26.source[0]}</a></li>
        <li><a href="https://www.ssa.gov/oact/cola/cbb.html" rel="noopener">SSA: Contribution and benefit base</a></li>
        <li><a href="https://www.canada.ca/en/revenue-agency/services/forms-publications/payroll/t4127-payroll-deductions-formulas/t4127-jan.html" rel="noopener">CRA: T4127 Payroll Deductions Formulas, January 2027</a></li>
        <li>Each state’s and province’s sources are listed on its calculator page.</li>
      </ul>
    </section>`;
  const title = '2027 Paycheck Changes: What’s Different in January';
  const description = `What changes in your paycheck in 2027: federal brackets, the ${d(y27.standard.single)} standard deduction, ${changed.length} states and Canada, with one salary worked out for both years.`;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'SalaryTrio', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: '2027 paycheck changes', item: `${siteUrl}/${CHANGES_SLUG}` },
        ],
      },
      {
        '@type': 'Article',
        headline: title,
        description,
        url: `${siteUrl}/${CHANGES_SLUG}`,
        datePublished: '2026-12-01',
        dateModified: '2026-12-01',
        author: { '@type': 'Organization', name: 'SalaryTrio', url: `${siteUrl}/` },
        publisher: { '@type': 'Organization', name: 'SalaryTrio', url: `${siteUrl}/` },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      },
    ],
  }, null, 2).replace(/^/gm, '    ');
  let html = readFileSync(join(root, 'src', 'tax-brackets.html'), 'utf8');
  for (const [key, value] of Object.entries({ TITLE: escapeHtml(title), DESCRIPTION: escapeHtml(description), SLUG: CHANGES_SLUG, JSONLD: jsonLd, BODY: body, DATA: 'null' })) {
    html = html.replaceAll(`__SALARYTRIO_TB_${key}__`, () => value);
  }
  html = withAnalytics(`${CHANGES_SLUG}.html`, html);
  if (/__SALARYTRIO_[A-Z0-9_]+__/.test(html)) throw new Error('Unreplaced placeholder in 2027-paycheck-changes.html');
  writeFileSync(join(dist, `${CHANGES_SLUG}.html`), html);
  contentHash.update(CHANGES_SLUG).update(html);
  console.log(`2027 changes: Texas ${signed(tx.year)} a year on $75,000; Ontario ${signed(on.year)} on $65,000`);
}

// US tax tools (bonus, self-employment, 1099 vs W-2) from src/us-tool.html. The page script
// and the prerendered figures run the same view functions (src/us-tool-views.mjs).
{
  const { FED_YEARS } = await import(pathToFileURL(join(root, 'src', 'us-extra-tax.mjs')).href);
  const views = await import(pathToFileURL(join(root, 'src', 'us-tool-views.mjs')).href);
  const template = readFileSync(join(root, 'src', 'us-tool.html'), 'utf8');
  const thStyle = takeHomeTemplate.match(/<style>\r?\n([\s\S]*?)\r?\n {2}<\/style>/)[1];
  const inlineModule = (file) => readFileSync(join(root, 'src', file), 'utf8').replace(/^import .*\r?\n/gm, '').replace(/^export /gm, '');
  const lib = ['state-tax.mjs', 'us-extra-tax.mjs', 'federal-brackets.mjs', 'federal-return.mjs', 'us-tool-views.mjs'].map(inlineModule).join('\n');
  function incomeTax(taxable, year) {
    const y = FED_YEARS[year];
    const gross = taxable + BigInt(y.std) * 100n;
    if (buildEngine.calc_tax(engineInput(`${gross / 100n}.${(gross % 100n).toString().padStart(2, '0')}`), 2, 2, 4000, 52, y.regime, 0) !== 1) throw new Error('calc_tax rejected');
    const [whole, frac] = engineSlot(4).replaceAll(',', '').split('.');
    return BigInt(whole) * 100n + BigInt(frac);
  }
  const stateRules = Object.fromEntries(states.map((s) => [s.abbr, { 2027: s.rule2027 ?? s.rule, 2026: s.rule }]));
  for (const tool of usTools) {
    const viewFn = views[tool.view];
    const ctx = { view: (inputs) => viewFn(inputs, incomeTax) };
    const view = ctx.view(tool.noTaxYear ? { ...tool.defaults } : { ...tool.defaults, year: '2027' });
    const pageUrl = `${siteUrl}/${tool.slug}`;
    const faqItems = typeof tool.faq === 'function' ? tool.faq(ctx) : (tool.faq ?? []);
    const examples = tool.examples(ctx);
    const examplesHtml = `          <thead><tr>${examples.head.map((h) => `<th scope="col">${escapeHtml(h)}</th>`).join('')}</tr></thead>
          <tbody>
${examples.rows.map(([first, ...rest]) => `            <tr><th scope="row">${escapeHtml(first)}</th>${rest.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('\n')}
          </tbody>`;
    const jsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'SalaryTrio', item: `${siteUrl}/` },
            { '@type': 'ListItem', position: 2, name: tool.name, item: pageUrl },
          ],
        },
        {
          '@type': 'WebApplication',
          name: tool.name.replace(/^./, (c) => c.toUpperCase()),
          url: pageUrl,
          description: tool.description,
          applicationCategory: 'FinanceApplication',
          operatingSystem: 'Any',
          isAccessibleForFree: true,
          dateModified: TAX_CHECKED,
          offers: { '@type': 'Offer', price: '0', priceCurrency: (tool.currency ?? { code: 'USD' }).code },
        },
        ...(faqItems.length ? [{
          '@type': 'FAQPage',
          mainEntity: faqItems.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        }] : []),
      ],
    }, null, 2).replace(/^/gm, '    ');
    const currency = tool.currency ?? { code: 'USD', symbol: '$' };
    const config = JSON.stringify({ ids: Object.keys(view), currency, states: tool.view === 'bonusView' ? stateRules : null });
    const yearField = tool.noTaxYear ? '' : `          <label class="field">Tax year
            <select id="tool-year" autocomplete="off">
              <option value="2027" selected>2027</option>
              <option value="2026">2026</option>
            </select>
          </label>`;
    const fields = { STYLE: thStyle, TITLE: escapeHtml(tool.title), DESCRIPTION: escapeHtml(tool.description), SLUG: tool.slug, JSONLD: jsonLd,
      H1: escapeHtml(tool.h1), INTRO: escapeHtml(tool.intro), CHIP: escapeHtml(tool.chip ?? 'Tax year 2027'), YEAR_FIELD: yearField, CHECKED_ISO: TAX_CHECKED, CHECKED: checkedLabel,
      FORM_TITLE: escapeHtml(tool.formTitle), FIELDS: tool.fields(states), RESULTS: tool.results,
      GUIDE: `${tool.guide(ctx).trim()}${faqItems.length ? `\n      <h2>${escapeHtml(tool.faqTitle ?? 'Common questions')}</h2>\n${faqItems.map(([q, a]) => `      <h3>${escapeHtml(q)}</h3>\n      <p>${escapeHtml(a)}</p>`).join('\n')}` : ''}`,
      LEAVES_OUT: tool.leavesOut.map((item) => `            <li>${escapeHtml(item)}</li>`).join('\n'),
      SOURCES: tool.sources.map(([label, href]) => `            <li><a href="${escapeHtml(href)}" rel="noopener">${escapeHtml(label)}</a></li>`).join('\n'),
      RELATED: tool.related.map(([href, label]) => `            <li><a href="${href}">${escapeHtml(label)}</a></li>`).join('\n'),
      EXAMPLES_TITLE: escapeHtml(examples.title), EXAMPLES_LEDE: escapeHtml(examples.lede), EXAMPLES: examplesHtml,
      LIB: lib, CONFIG: config, SCRIPT: tool.script };
    let html = template;
    for (const [key, value] of Object.entries(fields)) html = html.replaceAll(`__SALARYTRIO_TOOL_${key}__`, () => value);
    for (const [id, text] of Object.entries(view)) html = html.replaceAll(`__V_${id}__`, () => escapeHtml(text));
    html = withAnalytics(`${tool.slug}.html`, html
      .replaceAll('__SALARYTRIO_INPUT_HELPERS__', () => inputHelpers)
      .replaceAll('__SALARYTRIO_WASM_BASE64__', () => wasmBase64));
    if (/__SALARYTRIO_[A-Z0-9_]+__|__V_/.test(html)) throw new Error(`Unreplaced placeholder in ${tool.slug}.html`);
    writeFileSync(join(dist, `${tool.slug}.html`), html);
    contentHash.update(tool.slug).update(html);
  }
}

for (const file of staticFiles) {
  contentHash.update(file).update(staticContent(file));
}

const buildHash = contentHash.digest('hex').slice(0, 10);
const swJs = readFileSync(join(root, 'src', 'sw.js'), 'utf8')
  .replaceAll('__SALARYTRIO_BUILD_HASH__', buildHash);
writeFileSync(join(dist, 'sw.js'), swJs);

const indexableSlugs = [
  '',
  'compare-job-offers',
  'pay-raise-calculator',
  'overtime-calculator',
  'freelance-rate-calculator',
  'work-hours-by-country',
  TAX_BRACKETS_SLUG,
  CHANGES_SLUG,
  ...usTools.map((tool) => tool.slug),
  ...countries.map((country) => country.slug),
  ...provincePages.map((page) => page.slug),
  STATES_HUB.slice(1),
  COL_SLUG,
  WORK_VISAS_SLUG,
  'hourly-to-salary',
  ...states.map((st) => st.slug),
  ...amountSlugs.filter((slug) => !noindexAmountSlugs.has(slug)),
  'about',
  'contact',
  'salary-calculator-widget',
];
for (const file of staticFiles) {
  writeFileSync(join(dist, file), staticContent(file));
}

// Sitemap <lastmod>: a page's date moves only when its visible content changes, so Google
// can trust it. src/lastmod.json records a hash of each page's text (scripts, styles and
// whitespace removed) and the date that hash first appeared; commit it with the build.
const lastmodPath = join(root, 'src', 'lastmod.json');
const lastmod = existsSync(lastmodPath) ? JSON.parse(readFileSync(lastmodPath, 'utf8')) : {};
const today = new Date().toISOString().slice(0, 10);
for (const slug of indexableSlugs) {
  const html = readFileSync(join(dist, `${slug || 'index'}.html`), 'utf8');
  const text = html
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/\s+/g, ' ');
  const hash = createHash('sha256').update(text).digest('hex').slice(0, 16);
  if (lastmod[slug]?.hash !== hash) lastmod[slug] = { hash, date: today };
}
for (const slug of Object.keys(lastmod)) {
  if (!indexableSlugs.includes(slug)) delete lastmod[slug];
}
writeFileSync(lastmodPath, `${JSON.stringify(lastmod, null, 2)}\n`);

const sitemapUrls = indexableSlugs
  .map((slug) => `  <url>\n    <loc>${slug ? `${siteUrl}/${slug}` : `${siteUrl}/`}</loc>\n    <lastmod>${lastmod[slug].date}</lastmod>\n  </url>`)
  .join('\n');
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>\n`;
writeFileSync(join(root, 'src', 'sitemap.xml'), sitemapXml);
writeFileSync(join(dist, 'sitemap.xml'), sitemapXml);

// llms.txt (llmstxt.org): a plain summary of the site for AI search tools, from the same
// link lists as the menus so it never goes stale.
{
  const line = ([href, title, note]) => `- [${title}](${siteUrl}${href})${note ? `: ${note}` : ''}`;
  const llms = [
    '# SalaryTrio',
    '',
    `> Free salary and take-home pay calculators. Converts pay between hourly, daily, weekly, monthly and yearly; works out take-home pay after tax for the US (all 50 states and DC, ${US_YEAR} and 2026 tax rules), the UK, Canada, Australia, India, Ireland, Malta, New Zealand, Singapore and South Africa; and covers US tax tools (W-4, refund, bonus, self-employment, 1099 vs W-2, ${US_YEAR} tax brackets). Every figure is computed from official tax sources listed on each page, with exact decimal arithmetic.`,
    '',
    '## Calculators and tools',
    line(['/', 'Salary converter', 'Hourly, daily, weekly, monthly and yearly pay in 155 currencies']),
    ...toolLinks.map(line),
    '',
    '## Take-home pay by country',
    ...countryLinks.map(line),
    '',
    `## US state paycheck calculators (${US_YEAR})`,
    ...stateLinks.map(line),
    '',
    '## Common wages and salaries',
    ...amountSlugs.map((slug) => `- [${slug.replace(/-/g, ' ').replace(/^(\d+)/, (n) => `$${Number(n).toLocaleString('en-US')}`)}](${siteUrl}/${slug})`),
    '',
    '## About',
    line(['/about', 'About SalaryTrio', 'How the calculators work and where the figures come from']),
    line(['/salary-calculator-widget', 'Embed widget', 'Free salary calculator for other websites']),
    '',
  ].join('\n');
  writeFileSync(join(dist, 'llms.txt'), llms);
}

// The commit this build came from, so indexnow.mjs can tell when a deploy is live.
function buildCommit() {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA;
  const git = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  if (git.status === 0 && /^[0-9a-f]{40}$/.test(git.stdout.trim())) return git.stdout.trim();
  return process.env.GITHUB_SHA || 'unknown';
}
writeFileSync(join(dist, 'version.txt'), `${buildCommit()}\n`);

console.log(`Built ${indexableSlugs.length} pages + embed (${wasm.length} bytes Wasm, ${options.length} currencies).`);
