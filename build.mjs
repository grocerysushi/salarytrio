import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
  if (html.split('</head>').length !== 2) throw new Error(`Expected one </head> in ${file}`);
  return html.replace('</head>', `${analyticsSnippet}</head>`);
}

// Shared site chrome: one header (with menus for the country pages and tools) and one
// footer on every page except the embed, plus src/site.css after each page's own styles.
// Pages keep their own <header class="masthead"> and <footer class="page-footer"> in
// source; the build swaps them, keeping any currency picker and the footer's note.
const { countries, TAX_CHECKED } = await import(pathToFileURL(join(root, 'src', 'take-home-countries.mjs')).href);
const siteCss = readFileSync(join(root, 'src', 'site.css'), 'utf8');
const { states, STATES_CHECKED } = await import(pathToFileURL(join(root, 'src', 'us-states.mjs')).href);
const STATES_HUB = '/state-paycheck-calculators';
const US_EXAMPLES = ['30000', '40000', '50000', '60000', '75000', '100000', '125000', '150000', '200000', '250000'];
const usSources = [
  ['IRS: Tax inflation adjustments for tax year 2026', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
  ['SSA: Contribution and benefit base', 'https://www.ssa.gov/oact/cola/cbb.html'],
];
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
  if (item.max) return `${item.pct}% of pay, at most $${item.max} a year`;
  if (item.cap) return `${item.pct}% of pay up to ${usd(item.cap)}`;
  return `${item.pct}% of all pay`;
}
// A state page reuses the take-home template: federal tax and FICA from the engine,
// state tax from src/state-tax.mjs. The guide is assembled from the state's own rules
// and notes; the worked example is filled in once the figures are computed.
function statePage(st) {
  const long = `${st.name} Paycheck Calculator 2026: Take-Home Pay`;
  const payroll = st.rule.payroll ?? [];
  const stateBits = st.noIncomeTax
    ? (payroll.length ? `${st.name}'s payroll deductions` : 'no state income tax')
    : `${st.name} income tax${payroll.length ? ' and payroll deductions' : ''}`;
  return {
    slug: st.slug,
    name: st.name,
    short: st.name,
    isState: true,
    stateData: st,
    regime: 1,
    currency: { code: 'USD', symbol: '$', precision: 2 },
    taxYear: '2026',
    title: `${long} | SalaryTrio`.length <= 66 ? long : `${st.name} Paycheck Calculator 2026`,
    h1: `${st.name} paycheck calculator.`,
    description: st.noIncomeTax
      ? `${st.name} take-home pay for 2026 on any salary. ${st.name} has no state income tax, so it is federal tax, Social Security and Medicare${payroll.length ? ', plus state payroll deductions' : ' only'}.`
      : `Work out your ${st.name} take-home pay for 2026: federal income tax, Social Security, Medicare and ${stateBits} on any salary.`,
    intro: `Enter your salary to see 2026 federal income tax, Social Security and Medicare, ${stateBits}, and your paycheck after tax.`,
    taxLabel: 'Federal income tax',
    taxLabelWithExtra: `Income tax (federal + ${st.local ? st.local.before.replace(/^before /, '').replace(/ tax$/, '') : 'local'})`,
    socialLabel: 'Social Security and Medicare',
    hours: '40',
    defaultAmount: '75000',
    biweeklyLabel: 'Bi-weekly',
    extra: st.local ?? null,
    examples: US_EXAMPLES,
    leavesOut: [...st.leavesOut, 'Federal filing statuses other than single, pre-tax 401(k) and health deductions, and federal credits.'],
    sources: [...st.sources, ...usSources],
    state: { ...st.rule, short: st.abbr },
    guide: '',
  };
}
function stateGuide(page, example) {
  const st = page.stateData;
  const payroll = st.rule.payroll ?? [];
  const parts = [`<h2>How ${st.name} take-home pay is worked out</h2>`, `<p>${st.notes}</p>`];
  parts.push(`<h3>${st.name} income tax, 2026</h3>`);
  if (st.noIncomeTax) {
    parts.push(`<p>${st.name} does not tax wages, so there is no state income tax line on your paycheck.</p>`);
  } else {
    parts.push(`<table class="band-table">
        <thead><tr><th scope="col">Taxable income (single)</th><th scope="col">Rate</th></tr></thead>
        <tbody>
          ${bandRows(st.rule.brackets)}
        </tbody>
      </table>`);
    parts.push(`<p>Taxable income is your pay minus ${st.deductionText}.</p>`);
  }
  if (payroll.length) {
    parts.push('<h3>State payroll deductions</h3>');
    parts.push(`<ul>${payroll.map((item) => `<li>${item.label}: ${payrollText(item)}.</li>`).join('')}</ul>`);
  }
  parts.push('<h3>Federal tax</h3>');
  parts.push('<p>Federal income tax, Social Security and Medicare are the same in every state. This page uses the 2026 single-filer brackets and the $16,100 standard deduction; the <a href="/us-take-home-pay-calculator">US take-home pay calculator</a> explains them.</p>');
  const stateLine = st.noIncomeTax
    ? ''
    : ` ${st.name} taxable income is $${example.stateTaxable} after ${st.deductionText.split(':')[0].replace(/ \(.*\)$/, '')}, so ${st.name} income tax is $${example.stateIncome}.`;
  const payrollLine = example.payroll.length
    ? ` State payroll deductions take ${example.payroll.map((p) => `$${p.amount} for ${p.label.replace(/^(CA|NY|NJ|MA|CO|PA) /, '').replace(/ \([^)]*\)$/, '')}`).join(' and ')}.`
    : '';
  parts.push('<h3>Worked example</h3>');
  parts.push(`<p>On $75,000, federal income tax is $${example.tax} and Social Security and Medicare $${example.social}.${stateLine}${payrollLine} That leaves $${example.year} a year${st.local ? ` before ${st.local.before.replace(/^before /, '')}` : ''}, or $${example.biweekly} every two weeks.</p>`);
  return `\n      ${parts.join('\n      ')}`;
}
const stateLinks = states.map((s) => [`/${s.slug}`, s.name, `Paycheck calculator, 2026`]);
const toolLinks = [
  ['/compare-job-offers', 'Compare job offers', 'Total pay and effective hourly rate'],
  ['/pay-raise-calculator', 'Pay raise calculator', 'Percentage or flat increase'],
  ['/overtime-calculator', 'Overtime calculator', 'Time-and-a-half and double time'],
  ['/freelance-rate-calculator', 'Freelance rate calculator', 'Salary to contractor rate'],
  ['/work-hours-by-country', 'Work hours by country', '30-country reference table'],
];
const countryLinks = countries.map((c) => [`/${c.slug}`, `${c.name}`, `Take-home pay, ${c.taxYear}`])
  .concat([[STATES_HUB, 'US states', `Paycheck calculators for ${states.length} states`]]);
const navScript = `<script>
    // Close the header menus on outside click or Escape.
    document.addEventListener('click', (e) => {
      for (const menu of document.querySelectorAll('.nav-menu[open]')) if (!menu.contains(e.target)) menu.open = false;
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      for (const menu of document.querySelectorAll('.nav-menu[open]')) { menu.open = false; menu.querySelector('summary').focus(); }
    });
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
  const actions = header[1].match(/<label class="currency">[\s\S]*?<\/label>/)?.[0] ?? '';
  const siteHeader = `<header class="site-header">
    <div class="site-header-inner shell">
      <a class="wordmark" href="/"><span class="mark" aria-hidden="true"></span>SalaryTrio</a>
      <nav class="site-nav" aria-label="Main">
        <a href="/"${path === '/' ? ' aria-current="page"' : ''}>Salary converter</a>
        ${menu('Take-home pay', countryLinks, path)}
        ${menu('Tools', toolLinks, path)}
      </nav>
      ${actions}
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
      <nav aria-label="SalaryTrio"><h2>SalaryTrio</h2><ul><li><a href="/about">About</a></li><li><a href="/contact">Contact</a></li><li><a href="/privacy">Privacy</a></li><li><a href="/embed">Embed widget</a></li><li><a href="https://github.com/grocerysushi/salarytrio">GitHub</a></li></ul></nav>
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
  return out.replace('</head>', `  <style>\n${siteCss}  </style>\n</head>`);
}

// Every byte that ends up in dist/ feeds the service-worker cache name, so any
// page change (not only an engine change) refreshes offline copies.
const contentHash = createHash('sha256').update(wasm);

for (const file of wasmPages) {
  const tpl = readFileSync(join(root, 'src', file), 'utf8');
  const html = withAnalytics(file, tpl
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
  if (buildEngine.convert(engineInput(amount), 2, precision, hours100, 52) !== 1) {
    throw new Error(`${country.slug}: engine rejected ${amount}`);
  }
  const gross = engineSlot(2);
  if (buildEngine.calc_tax(engineInput(amount), 2, precision, hours100, 52, country.regime, extraBp) !== 1) {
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
  return { ...federal, ...withStateTax(federal, country.state, hours100, 52) };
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
const takeHomePages = [...countries, ...states.map(statePage)];
for (const country of takeHomePages) {
  const { code, symbol } = country.currency;
  const money = (text) => `${symbol}${groupForCurrency(code, text)}`;
  const salaryLabel = (amount) => `${symbol}${new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en-GB', { maximumFractionDigits: 0 }).format(Number(amount))}`;
  const hours100 = Math.round(Number(country.hours) * 100);
  const extraDefault = country.extra ? Math.round(Number(country.extra.default) * 100) : 0;
  const result = takeHome(country, country.defaultAmount, hours100, extraDefault);
  if (country.isState) country.guide = stateGuide(country, takeHome(country, country.defaultAmount, hours100, 0));
  const netLabelWhenZero = country.extra ? `Take-home ${country.extra.before}` : null;
  const netLabel = country.extra && extraDefault === 0 ? netLabelWhenZero : 'Take-home pay';
  const pageUrl = `${siteUrl}/${country.slug}`;

  const exampleHead = [
    '<th scope="col">Salary</th>',
    `<th scope="col">${escapeHtml(country.taxLabel)}</th>`,
    country.socialLabel ? `<th scope="col">${escapeHtml(country.socialLabel)}</th>` : '',
    country.state ? `<th scope="col">${escapeHtml(country.state.short)} state taxes</th>` : '',
    `<th scope="col">${escapeHtml(netLabel)} per year</th>`,
    '<th scope="col">Per month</th>',
    '<th scope="col">Effective rate</th>',
  ].join('');
  const exampleRows = country.examples.map((amount) => {
    const row = takeHome(country, amount, hours100, 0);
    return `            <tr data-amount="${amount}"><th scope="row">${salaryLabel(amount)}</th><td>${money(row.tax)}</td>${country.socialLabel ? `<td>${money(row.social)}</td>` : ''}${country.state ? `<td>${money(row.stateTotal)}</td>` : ''}<td>${money(row.year)}</td><td>${money(row.month)}</td><td>${row.effective}%</td></tr>`;
  }).join('\n');
  const examplesHtml = `          <thead><tr>${exampleHead}</tr></thead>\n          <tbody>\n${exampleRows}\n          </tbody>`;

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'SalaryTrio', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: `${country.short} take-home pay calculator`, item: pageUrl },
        ],
      },
      {
        '@type': 'WebApplication',
        name: `${country.short} Take-Home Pay Calculator`,
        url: pageUrl,
        description: country.description,
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        dateModified: TAX_CHECKED,
        offers: { '@type': 'Offer', price: '0', priceCurrency: code },
      },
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
  const stateRows = country.state
    ? [
        `            <tr><th scope="row">${escapeHtml(country.state.incomeLabel)}</th><td id="th-state-income">${money(result.stateIncome)}</td></tr>`,
        ...result.payroll.map((item, i) => `            <tr><th scope="row">${escapeHtml(item.label)}</th><td id="th-state-payroll-${i}">${money(item.amount)}</td></tr>`),
      ].join('\n')
    : '';
  const periodic = [country.biweeklyLabel ? `${country.biweeklyLabel} ${money(result.biweekly)}` : null, `Per hour ${money(result.hourly)}`].filter(Boolean).join(' · ');
  const others = country.isState
    ? states.filter((s) => s.slug !== country.slug)
      .map((s) => `            <li><a href="/${s.slug}">${escapeHtml(s.name)} paycheck calculator</a></li>`)
      .concat(`            <li><a href="${STATES_HUB}">All state paycheck calculators</a></li>`, '            <li><a href="/us-take-home-pay-calculator">US federal only</a></li>')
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
  });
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
    CHECKED_ISO: TAX_CHECKED,
    CHECKED: checkedLabel,
    CURRENCY_CODE: code,
    DEFAULT_AMOUNT: country.defaultAmount,
    HOURS: country.hours,
    EXTRA_FIELD: extraField,
    NET_LABEL: escapeHtml(netLabel),
    NET_YEAR: money(result.year),
    NET_MONTH: money(result.month),
    GROSS: money(result.gross),
    TAX_LABEL: escapeHtml(country.taxLabel),
    TAX: money(result.tax),
    SOCIAL_ROW: socialRow,
    STATE_ROWS: stateRows,
    PERIODIC: escapeHtml(periodic),
    EFF: result.effective,
    MARG: result.marginal,
    GUIDE: country.guide.trim(),
    LEAVES_OUT: country.leavesOut.map((item) => `            <li>${escapeHtml(item)}</li>`).join('\n'),
    SOURCES: country.sources.map(([label, href]) => `            <li><a href="${escapeHtml(href)}" rel="noopener">${escapeHtml(label)}</a></li>`).join('\n'),
    OTHER_COUNTRIES: others,
    OTHER_TITLE: country.isState ? 'Other states' : 'Other countries',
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
    .replaceAll('__SALARYTRIO_STATE_TAX_JS__', () => (country.state ? stateTaxJs : ''))
    .replaceAll('__SALARYTRIO_WASM_BASE64__', () => wasmBase64));
  if (/__SALARYTRIO_[A-Z0-9_]+__/.test(html)) {
    throw new Error(`Unreplaced placeholder in ${country.slug}.html`);
  }
  writeFileSync(join(dist, `${country.slug}.html`), html);
  contentHash.update(country.slug).update(html);
}

// States hub: every state page, ranked by take-home on $75,000, computed with the same
// engine and state rules as the state pages themselves.
{
  const hubRows = states.map((st) => {
    const page = statePage(st);
    const r = takeHome(page, '75000', 4000, 0);
    const rates = st.rule.brackets.map((b) => Number(b.pct)).filter((p) => p > 0);
    const zeroBand = st.rule.brackets.find((b) => Number(b.pct) === 0 && b.upTo !== null);
    const incomeTax = st.noIncomeTax || !rates.length
      ? 'None'
      : rates.length === 1 || Math.min(...rates) === Math.max(...rates)
        ? (zeroBand ? `${rates[0]}% above ${usd(zeroBand.upTo)}` : `${rates[0]}% flat`)
        : `${Math.min(...rates)}% to ${Math.max(...rates)}%`;
    const payroll = (st.rule.payroll ?? []).map((p) => p.label.replace(/ \(0\.58%\)$/, '')).join('; ') || 'None';
    return { st, r, incomeTax, payroll, net: Number(r.year.replaceAll(',', '')) };
  }).sort((a, b) => b.net - a.net || a.st.name.localeCompare(b.st.name));
  const rowsHtml = hubRows.map(({ st, r, incomeTax, payroll }, i) => `            <tr data-state="${st.abbr}"><td class="rank">${i + 1}</td><th scope="row"><a href="/${st.slug}">${escapeHtml(st.name)}</a></th><td>${escapeHtml(incomeTax)}</td><td>${escapeHtml(payroll)}</td><td class="num">$${r.stateTotal}</td><td class="num">$${r.year}</td><td class="num">$${r.month}</td></tr>`).join('\n');
  const best = hubRows[0];
  const worst = hubRows[hubRows.length - 1];
  const bestNames = hubRows.filter((h) => h.net === best.net).map((h) => h.st.name).join(' and ');
  const gap = Number(best.r.year.replaceAll(',', '')) - Number(worst.r.year.replaceAll(',', ''));
  const noTax = hubRows.filter((h) => h.st.noIncomeTax).map((h) => h.st.name);
  const findings = [
    [`$${gap.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, `a year separates the highest take-home (${bestNames}) from the lowest (${worst.st.name}) on the same $75,000 salary.`],
    [`$${best.r.year}`, `take-home in ${bestNames}, the highest here${best.st.noIncomeTax ? ', with no state income tax' : ''}.`],
    [`${noTax.length} of ${states.length}`, `states here have no income tax on wages: ${noTax.join(', ')}.`],
  ].map(([value, text]) => `      <div class="finding"><strong>${value}</strong><span>${escapeHtml(text)}</span></div>`).join('\n');
  const hubDescription = `Compare 2026 take-home pay in ${states.length} states: state income tax, payroll deductions and a $75,000 salary ranked by state, with a paycheck calculator for each.`;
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
        name: 'State paycheck calculators, 2026',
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
    .replaceAll('__SALARYTRIO_HUB_CHECKED__', () => statesCheckedLabel);
  hub = withAnalytics('state-paycheck-calculators.html', hub);
  if (/__SALARYTRIO_[A-Z0-9_]+__/.test(hub)) throw new Error('Unreplaced placeholder in state-paycheck-calculators.html');
  writeFileSync(join(dist, 'state-paycheck-calculators.html'), hub);
  contentHash.update('state-paycheck-calculators').update(hub);
}

const staticFiles = [
  'work-hours-by-country.html',
  'privacy.html',
  'about.html',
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
  ...countries.map((country) => country.slug),
  STATES_HUB.slice(1),
  ...states.map((st) => st.slug),
  'about',
  'contact',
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

// The commit this build came from, so indexnow.mjs can tell when a deploy is live.
function buildCommit() {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA;
  const git = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  if (git.status === 0 && /^[0-9a-f]{40}$/.test(git.stdout.trim())) return git.stdout.trim();
  return process.env.GITHUB_SHA || 'unknown';
}
writeFileSync(join(dist, 'version.txt'), `${buildCommit()}\n`);

console.log(`Built ${indexableSlugs.length} pages + embed (${wasm.length} bytes Wasm, ${options.length} currencies).`);
