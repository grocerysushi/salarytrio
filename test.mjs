import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { payBreakdown } from './src/pay-breakdown.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = join(root, 'dist');

// 1. Verify no removed bloat files remain in src/ or dist/
assert.ok(!existsSync(join(root, 'src', 'clock-and-calendar.jpg')), 'AI clock image must be deleted from src/');
assert.ok(!existsSync(join(dist, 'clock-and-calendar.jpg')), 'AI clock image must not exist in dist/');
assert.ok(!existsSync(join(root, 'src', 'amounts.json')), 'amounts.json must be deleted');
assert.ok(!existsSync(join(root, 'src', 'pages.json')), 'pages.json must be deleted');
// Amount pages are allowed only as data pages (conversions plus take-home by state), never
// as thin text pages; section 13 checks their figures.
assert.ok(!readFileSync(join(dist, '25-an-hour.html'), 'utf8').includes('__SALARYTRIO_'), 'Amount pages must be fully rendered');

// 2. Verify required assets
assert.ok(existsSync(join(root, 'LICENSE')), 'Missing LICENSE');
assert.ok(existsSync(join(root, 'src', 'converter.wasm')), 'Missing src/converter.wasm');
for (const asset of [
  'og-image.png',
  'icon-192.png',
  'icon-512.png',
  'manifest.webmanifest',
  '7f3a9c4e2b81d605a4e9f1c3b728d506.txt',
  'privacy.html',
  'about.html',
  'contact.html',
  '404.html',
  'work-hours-by-country.html',
  'favicon.ico',
  'favicon.png',
  'robots.txt',
  'sitemap.xml',
  'ads.txt',
]) {
  assert.ok(existsSync(join(root, 'src', asset)), `Missing src/${asset}`);
  assert.ok(existsSync(join(dist, asset)), `Missing dist/${asset}`);
}
assert.ok(existsSync(join(dist, 'embed.html')), 'Missing dist/embed.html');
assert.ok(existsSync(join(dist, 'sw.js')), 'Missing dist/sw.js');

// IndexNow: the published key file must hold the key indexnow.mjs sends, and the build must
// record its commit so CI can tell when the deploy is live.
{
  const key = readFileSync(join(root, 'indexnow.mjs'), 'utf8').match(/const key = '([0-9a-f]{32})'/)[1];
  assert.equal(readFileSync(join(dist, `${key}.txt`), 'utf8').trim(), key, 'IndexNow key file must contain the key');
  assert.match(readFileSync(join(dist, 'version.txt'), 'utf8'), /^([0-9a-f]{40}|unknown)\n$/, 'dist/version.txt must hold the build commit');
}

// 3. Load compiled Wasm and verify all calculators + progressive tax engine
const wasmBytes = readFileSync(join(root, 'src', 'converter.wasm'));
const { instance } = await WebAssembly.instantiate(wasmBytes);
const engine = instance.exports;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const capacity = engine.input_capacity();
const in1 = new Uint8Array(engine.memory.buffer, engine.input_ptr(), capacity);
const in2 = new Uint8Array(engine.memory.buffer, engine.input2_ptr(), capacity);

function readSlot(slot) {
  return decoder.decode(new Uint8Array(engine.memory.buffer, engine.result_ptr(slot), engine.result_len(slot)));
}
function readSlots(count) {
  return Array.from({ length: count }, (_, i) => readSlot(i));
}
function write1(text) {
  const b = encoder.encode(text);
  in1.set(b);
  return b.length;
}
function write2(text) {
  const b = encoder.encode(text);
  in2.set(b);
  return b.length;
}

// Gross conversion
assert.equal(engine.convert(write1('36.00'), 0, 2, 4000, 52), 1);
assert.deepEqual(readSlots(7), ['36.00', '6,240.00', '74,880.00', '2,880.00', '1,440.00', '288.00', '3,120.00']);

// Adjusted time off
assert.equal(engine.convert_adjusted(write1('36.00'), 0, 2, 4000, 52, 25), 1);
assert.equal(readSlot(0), '39.83');
assert.equal(readSlot(2), '67,680.00');

// calc_tax(amount, regime, extraBp, source = yearly, precision = 2) on a 40h x 52wk schedule
function tax(amount, regime, extraBp = 0, source = 2, precision = 2) {
  const status = engine.calc_tax(write1(amount), source, precision, 4000, 52, regime, extraBp);
  return {
    status,
    monthly: readSlot(1),
    net: readSlot(2),
    income: readSlot(4),
    social: readSlot(5),
    total: readSlot(6),
    effective: readSlot(7),
    marginal: readSlot(8),
  };
}

// US tax year 2026 (Rev. Proc. 2025-32): Single + FICA + 4% state on $36/hr = $74,880/yr.
// Taxable 58,780 -> 1,240 + 4,560 + 1,843.60 = 7,643.60 federal; 2,995.20 state; 5,728.32 FICA.
{
  const r = tax('36.00', 1, 400, 0);
  assert.equal(r.status, 1);
  assert.equal(r.net, '58,512.88');
  assert.equal(r.income, '10,638.80');
  assert.equal(r.effective, '21.86');
  assert.equal(r.marginal, '33.65');      // 22% fed + 7.65% FICA + 4% state
}
// US: Social Security stops at the 2026 wage base of $184,500 (max $11,439); 0.9% extra Medicare over $200k
{
  const r = tax('250000', 1);
  assert.equal(r.income, '51,304.00');
  assert.equal(r.social, '15,514.00');
  assert.equal(r.marginal, '34.35');
}
// US tax year 2027 (Rev. Proc. 2026-35, regime 8) on $75,000: taxable 58,400 ->
// 1,280 + 4,707 + 1,402.50 = 7,389.50 federal; FICA 4,650 + 1,087.50.
{
  const r = tax('75000', 8);
  assert.equal(r.income, '7,389.50');
  assert.equal(r.social, '5,737.50');
  assert.equal(r.net, '61,873.00');
  assert.equal(r.marginal, '29.65');
}
// 2027 wage base $192,300 (max $11,922.60): $250,000 -> taxable 233,400
{
  const r = tax('250000', 8);
  assert.equal(r.income, '50,381.00');
  assert.equal(r.social, '15,997.60');
  assert.equal(r.marginal, '34.35');
}
// UK PAYE + NI on £50,000/yr
{
  const st = engine.calc_tax(write1('50000'), 2, 2, 3750, 52, 2, 0);
  assert.equal(st, 1);
  assert.equal(readSlot(4), '7,486.00');  // UK PAYE income tax on £50k
  assert.equal(readSlot(5), '2,994.40');  // UK Class 1 NI (8% on £12,570..£50,000)
  assert.equal(readSlot(2), '39,519.60'); // Net yearly
}
// India New Regime FY 26-27 on ₹1,200,000/yr (under ₹12.75L 87A rebate -> 0 tax)
{
  const st = engine.calc_tax(write1('1200000'), 2, 2, 4000, 52, 6, 0);
  assert.equal(st, 1);
  assert.equal(readSlot(6), '0.00');
  assert.equal(readSlot(2), '1,200,000.00');
}
// India 87A marginal relief: one rupee over the rebate limit costs about one rupee, not ₹62,400
{
  assert.equal(tax('1275000', 6).total, '0.00');
  assert.equal(tax('1275001', 6).total, '1.04');          // ₹1 + 4% cess
  assert.equal(tax('1300000', 6).total, '26,000.00');     // ₹25,000 excess + 4% cess
  assert.equal(tax('1300000', 6).marginal, '104.00');
  assert.equal(tax('1400000', 6).total, '81,900.00');     // past the relief band: slab tax ₹78,750 + cess
}
// Canada 2026 (CRA T4127) on C$100,000: A = 100,000 - 711 enhanced CPP - 416 CPP2 = 98,873;
// 0.205 x A - 3,804 = 16,464.97; credits 14% x (16,452 + 3,519.45 + 1,123.07 + 1,501) = 3,163.37
{
  const r = tax('100000', 3);
  assert.equal(r.income, '13,301.60');
  assert.equal(r.social, '5,769.52');     // CPP 4,230.45 + CPP2 416.00 + EI 1,123.07
  assert.equal(tax('15000', 3).income, '0.00'); // below the basic personal amount
}
// Australia 2026-27: 15% first bracket; Medicare levy shades in from $28,011 (ATO example: $29,000 -> $98.90)
{
  assert.equal(tax('90000', 4).income, '17,520.00'); // $4,020 + 30c per $ over $45,000
  assert.equal(tax('28011', 4).social, '0.00');
  assert.equal(tax('29000', 4).social, '98.90');
  assert.equal(tax('90000', 4).social, '1,800.00');
}
// The extra-% input has an effect under every schedule (it used to be ignored for UK, AU, IN, JP)
for (const [regime, amount, precision] of [[0, '80000', 2], [1, '80000', 2], [2, '80000', 2], [3, '80000', 2], [4, '80000', 2], [5, '80000', 2], [6, '2000000', 2], [7, '8000000', 0], [8, '80000', 2]]) {
  const without = tax(amount, regime, 0, 2, precision);
  const withExtra = tax(amount, regime, 1000, 2, precision);
  assert.equal(withExtra.status, 1);
  assert.notEqual(withExtra.total, without.total, `extra % ignored for regime ${regime}`);
}
assert.equal(tax('80000', 2, 1000).total, '31,042.60'); // UK: 23,042.60 + 10% of gross
// Amounts too large to tax without overflow are rejected, not wrapped into nonsense
assert.equal(tax('3402823669209384634633746074317682114.55', 1, 400).status, -1);
// Text the engine must reject so pages can show an error instead of a stale or wrong figure
for (const bad of ['$50000', 'USD 50000', '1.250,50', '65k', '-85000']) {
  assert.equal(tax(bad, 1).status, -1, `expected ${bad} to be rejected`);
}

// Shared page input helpers (src/input-helpers.js)
{
  const helpers = new Function(`${readFileSync(join(root, 'src', 'input-helpers.js'), 'utf8')}\nreturn { cleanAmount, parsePercent };`)();
  const usd = { code: 'USD', symbol: '$' };
  const cad = { code: 'CAD', symbol: 'CA$' };
  assert.equal(helpers.cleanAmount(' $65,000 ', usd), '65,000');
  assert.equal(helpers.cleanAmount('65000 usd', usd), '65000');
  assert.equal(helpers.cleanAmount('$50', cad), '50');
  assert.equal(helpers.cleanAmount('1.250,50', usd), '1250.50');
  assert.equal(helpers.cleanAmount('65k', usd), '65k');       // left intact so the engine rejects it
  assert.equal(helpers.cleanAmount('-85000', usd), '-85000'); // not silently turned positive
  assert.equal(helpers.parsePercent('5%'), 5);
  assert.equal(helpers.parsePercent('5,5'), 5.5);
  assert.equal(helpers.parsePercent(''), 0);
  assert.equal(helpers.parsePercent('-5'), null);
  assert.equal(helpers.parsePercent('five'), null);
}

// Raise, overtime, freelance, and offer comparison
assert.equal(engine.calc_raise(write1('65000'), 0, 2, 2, 4000, 52, 0, 500), 1);
assert.equal(readSlot(11), '68,250.00');
assert.equal(engine.calc_overtime(write1('25'), 2, 4000, 800, 150, 0, 52), 1);
assert.equal(readSlot(3), '1,300.00');
assert.equal(engine.calc_freelance(write1('100000'), write2('15000'), 2, 765, 5, 4000, 75), 1);
assert.equal(readSlot(0), '86.99');
assert.equal(engine.calc_offer(0, write1('85000'), write2('5000'), 2, 2, 4500, 52, 15), 1);
assert.equal(engine.calc_offer(1, write1('90000'), write2('5000'), 2, 2, 4000, 52, 25), 1);
assert.equal(engine.diff_offers(2) & 3, 1);

// 4. Verify the 6 functional pages, About and Contact, and the sitemap
const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
const pages = [
  ['', 'index.html'],
  ['compare-job-offers', 'compare-job-offers.html'],
  ['pay-raise-calculator', 'pay-raise-calculator.html'],
  ['overtime-calculator', 'overtime-calculator.html'],
  ['freelance-rate-calculator', 'freelance-rate-calculator.html'],
  ['work-hours-by-country', 'work-hours-by-country.html'],
  ['us-take-home-pay-calculator', 'us-take-home-pay-calculator.html'],
  ['uk-take-home-pay-calculator', 'uk-take-home-pay-calculator.html'],
  ['canada-take-home-pay-calculator', 'canada-take-home-pay-calculator.html'],
  ['australia-take-home-pay-calculator', 'australia-take-home-pay-calculator.html'],
  ['india-take-home-pay-calculator', 'india-take-home-pay-calculator.html'],
  ...['ireland', 'malta', 'new-zealand', 'singapore', 'south-africa'].map((c) => [`${c}-take-home-pay-calculator`, `${c}-take-home-pay-calculator.html`]),
  ['about', 'about.html'],
  ['contact', 'contact.html'],
];
const { states: usStates } = await import(new URL('./src/us-states.mjs', import.meta.url).href);
const { withStateTax, formatCents } = await import(new URL('./src/state-tax.mjs', import.meta.url).href);
pages.push(['state-paycheck-calculators', 'state-paycheck-calculators.html'], ...usStates.map((s) => [s.slug, `${s.slug}.html`]));
pages.push(['hourly-to-salary', 'hourly-to-salary.html']);
const allAmountFiles = readdirSync(dist).filter((f) => /^\d+-(an-hour|a-year)\.html$/.test(f));
const isNoindexed = (f) => readFileSync(join(dist, f), 'utf8').includes('<meta name="robots" content="noindex, follow">');
pages.push(...allAmountFiles.filter((f) => !isNoindexed(f)).map((f) => [f.replace('.html', ''), f]));
pages.push(...['bonus-tax-calculator', 'self-employment-tax-calculator', '1099-vs-w2-calculator', 'pro-rata-salary-calculator', 'salary-calculator-widget', '2027-tax-brackets', 'tax-refund-calculator', 'w4-calculator', 'cost-of-living-adjusted-take-home-pay', 'work-visas-by-country'].map((s) => [s, `${s}.html`]));
pages.push(['2027-paycheck-changes', '2027-paycheck-changes.html']);
const CA_PROVINCE_SLUGS = ['newfoundland-and-labrador', 'prince-edward-island', 'nova-scotia', 'new-brunswick', 'quebec', 'ontario', 'manitoba', 'saskatchewan', 'alberta', 'british-columbia', 'yukon', 'northwest-territories', 'nunavut'].map((p) => `${p}-take-home-pay-calculator`);
pages.push(...CA_PROVINCE_SLUGS.map((s) => [s, `${s}.html`]));
assert.equal((sitemap.match(/<loc>/g) || []).length, pages.length);

for (const [slug, file] of pages) {
  const html = readFileSync(join(dist, file), 'utf8');
  assert.ok(!/__SALARYTRIO_[A-Z0-9_]+__/.test(html), `Unreplaced placeholder in ${file}`);
  assert.ok(!html.includes('clock-and-calendar.jpg'), `Reference to removed image in ${file}`);
  const canonical = slug ? `https://salarytrio.com/${slug}` : 'https://salarytrio.com/';
  assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), `Missing ${canonical} in sitemap`);
  JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  new Function(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
}

// 5. Home page reference content stays in step with the engine
{
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const rust = readFileSync(join(root, 'src', 'converter.rs'), 'utf8');

  // Every row of the static wage tables must equal what the calculator shows (40h x 52wk).
  function tableRows(kind) {
    const table = html.match(new RegExp(`<table[^>]*data-wage-table="${kind}"[\\s\\S]*?<tbody>([\\s\\S]*?)</tbody>`));
    assert.ok(table, `Missing ${kind} wage table`);
    return [...table[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)]
      .map((row) => [...row[1].matchAll(/<t[hd][^>]*>(?:<a [^>]*>)?\$([^<]+)(?:<\/a>)?<\/t[hd]>/g)].map((cell) => cell[1]));
  }
  // Engine slots: 0 hourly, 1 monthly, 2 yearly, 3 bi-weekly, 4 weekly
  const hourlyRows = tableRows('hourly');
  const yearlyRows = tableRows('yearly');
  assert.equal(hourlyRows.length, 12);
  assert.equal(yearlyRows.length, 12);
  for (const [hourly, weekly, biweekly, monthly, yearly] of hourlyRows) {
    assert.equal(engine.convert(write1(hourly), 0, 2, 4000, 52), 1);
    assert.deepEqual([readSlot(4), readSlot(3), readSlot(1), readSlot(2)], [weekly, biweekly, monthly, yearly], `wage table row $${hourly}/hr`);
  }
  for (const [yearly, monthly, biweekly, weekly, hourly] of yearlyRows) {
    assert.equal(engine.convert(write1(yearly), 2, 2, 4000, 52), 1);
    assert.deepEqual([readSlot(1), readSlot(3), readSlot(4), readSlot(0)], [monthly, biweekly, weekly, hourly], `wage table row $${yearly}/yr`);
  }

  // Thresholds quoted in "How the numbers are worked out" must be the ones the engine uses.
  // If a tax table changes in converter.rs, this fails until the page copy is updated too.
  for (const [quoted, literal] of [
    ['$16,100', '16_100, &US_BRACKETS_2026'],
    ['$184,500', '&US_BRACKETS_2026, 184_500'],
    ['$16,600', '16_600, &US_BRACKETS_2027'],
    ['$192,300', '&US_BRACKETS_2027, 192_300'],
    ['£12,570', '12_570 * scale'],
    ['£50,270', '50_270 * scale'],
    ['$28,011', '28_011 * scale'],
    ['€96,600', '96_600 * scale'],
    ['€12,096', '12_096 * scale'],
    ['₹75,000', '75_000 * scale'],
    ['¥480,000', '480_000 * scale'],
  ]) {
    assert.ok(html.includes(quoted), `Method notes no longer mention ${quoted}`);
    assert.ok(rust.includes(literal), `Engine no longer uses ${literal}; update the method notes that quote ${quoted}`);
  }

  // Each tax schedule in the dropdown has a note explaining it.
  assert.equal((html.match(/<article class="schedule-note">/g) || []).length, (html.match(/<select id="tax-regime">([\s\S]*?)<\/select>/)[1].match(/<option /g) || []).length);
}

// 6. Search snippets describe the tool, not the tech stack
for (const [, file] of pages) {
  const description = readFileSync(join(dist, file), 'utf8').match(/<meta name="description" content="([^"]*)"/)[1];
  assert.ok(!/WebAssembly|Wasm|Rust/.test(description), `Tech stack in meta description of ${file}`);
  assert.ok(description.length <= 170, `Meta description too long in ${file} (${description.length})`);
}

// 7. The privacy notice matches how the site is funded: while ads.txt names an ad
// network, the notice must carry the advertising disclosures and no "no ads" claim.
{
  const privacy = readFileSync(join(dist, 'privacy.html'), 'utf8');
  if (readFileSync(join(dist, 'ads.txt'), 'utf8').trim()) {
    assert.ok(privacy.includes('Google AdSense'), 'Privacy notice must name the ad network in ads.txt');
    assert.ok(privacy.includes('use cookies to serve ads'), 'Privacy notice must disclose advertising cookies');
    assert.ok(privacy.includes('opt out of personalized advertising'), 'Privacy notice must explain the ad opt-out');
    assert.ok(!privacy.includes('without cookies, analytics scripts, or advertising scripts'), 'Privacy notice still claims there is no advertising');
  }
}

// 8. Pages never write amounts into the address bar (ad scripts and the host can read
// it): the only history rewrite allowed is stripping the query back to the bare path.
for (const [, file] of pages) {
  const html = readFileSync(join(dist, file), 'utf8');
  for (const call of html.matchAll(/history\.(?:replaceState|pushState)\(([^)]*)\)/g)) {
    assert.equal(call[1].replace(/\s+/g, ''), "null,'',location.pathname", `${file} rewrites the address with more than the path: ${call[0]}`);
  }
}

// 9. Google Analytics: on every page but the embed, exactly once, with EEA/UK/CH storage
// denied by default and shared amounts stripped from the page and referrer addresses.
// The privacy notice must describe it. Preview traffic is excluded altogether.
if (process.env.VERCEL_ENV === 'preview') {
  for (const file of readdirSync(dist).filter(file => file.endsWith('.html'))) {
    const html = readFileSync(join(dist, file), 'utf8');
    assert.doesNotMatch(html, /<script[^>]*src="https:\/\/(www\.googletagmanager|pagead2\.googlesyndication|fundingchoicesmessages\.google)\.com/, file + ' contains tracking in preview');
  }
} else {
  const tagged = ['index.html', 'compare-job-offers.html', 'pay-raise-calculator.html', 'overtime-calculator.html',
    'freelance-rate-calculator.html', 'work-hours-by-country.html', 'privacy.html', '404.html', 'about.html', 'contact.html'];
  let id = null;
  for (const file of tagged) {
    const html = readFileSync(join(dist, file), 'utf8');
    const ids = [...html.matchAll(/googletagmanager\.com\/gtag\/js\?id=(G-[A-Z0-9]+)/g)].map((m) => m[1]);
    assert.equal(ids.length, 1, `${file} must load the Google Analytics tag exactly once`);
    id ??= ids[0];
    assert.equal(ids[0], id, `${file} uses a different measurement ID`);
    const consent = html.indexOf("gtag('consent', 'default'");
    assert.ok(consent !== -1 && consent < html.indexOf("gtag('config'"), `${file} must set consent defaults before config`);
    for (const region of ["'DE'", "'FR'", "'GB'", "'CH'", "'NO'"]) assert.ok(html.includes(region), `${file} consent defaults miss ${region}`);
    const set = html.indexOf("gtag('set', { page_location: gaUrl(location.href), page_referrer: gaUrl(document.referrer) })");
    assert.ok(set !== -1 && set < html.indexOf("gtag('config'"), `${file} must clean page_location and page_referrer with gtag('set') before config`);
    assert.ok(!/gtag\('config', '[^']+', \{/.test(html), `${file} passes parameters to config, where page_location is ignored`);
    // Google's consent tool for the same AdSense publisher as ads.txt, loaded once, after the consent defaults.
    const publisher = readFileSync(join(dist, 'ads.txt'), 'utf8').match(/pub-\d+/)[0];
    const cmp = [...html.matchAll(/fundingchoicesmessages\.google\.com\/i\/(pub-\d+)\?ers=1/g)];
    assert.equal(cmp.length, 1, `${file} must load Google's consent tool exactly once`);
    assert.equal(cmp[0][1], publisher, `${file} consent tool uses a different publisher than ads.txt`);
    assert.ok(cmp[0].index > consent, `${file} must set consent defaults before the consent tool loads`);
    assert.ok(html.includes("iframe.name = 'googlefcPresent'"), `${file} is missing the googlefcPresent signal`);
  }
  assert.ok(!readFileSync(join(dist, 'embed.html'), 'utf8').includes('fundingchoices'), 'The embed must not load the consent tool');
  // The address cleaner keeps campaign tags and drops everything else (amounts, fragments).
  {
    const html = readFileSync(join(dist, 'index.html'), 'utf8');
    const source = html.match(/function gaUrl\(href\) \{[\s\S]*?\n    \}/)[0];
    const gaUrl = new Function(`${source}; return gaUrl;`)();
    assert.equal(gaUrl('https://salarytrio.com/?yearly=80000&currency=GBP#x'), 'https://salarytrio.com/');
    assert.equal(gaUrl('https://salarytrio.com/compare-job-offers?utm_source=news&a_base=90000&gclid=abc'),
      'https://salarytrio.com/compare-job-offers?utm_source=news&gclid=abc');
    assert.equal(gaUrl(''), '');
  }
  assert.ok(!readFileSync(join(dist, 'embed.html'), 'utf8').includes('googletagmanager'), 'The embed must not load analytics');
  const privacy = readFileSync(join(dist, 'privacy.html'), 'utf8');
  assert.ok(privacy.includes('Google Analytics') && privacy.includes('gaoptout'), 'Privacy notice must disclose Google Analytics and its opt-out');
  assert.ok(!privacy.includes('runs no analytics'), 'Privacy notice still claims there are no analytics');
  assert.ok(privacy.includes('id="consent-settings"') && privacy.includes('showRevocationMessage'),
    'Privacy notice must let visitors reopen the consent message');
}

// 10. Trust pages: every page links to About, Contact and Privacy, and Contact names a real address.
for (const file of ['index.html', 'compare-job-offers.html', 'pay-raise-calculator.html', 'overtime-calculator.html',
  'freelance-rate-calculator.html', 'work-hours-by-country.html', 'privacy.html', '404.html', 'about.html', 'contact.html',
  'us-take-home-pay-calculator.html', 'uk-take-home-pay-calculator.html', 'canada-take-home-pay-calculator.html', 'australia-take-home-pay-calculator.html',
  'india-take-home-pay-calculator.html']) {
  const html = readFileSync(join(dist, file), 'utf8');
  for (const href of ['/about', '/contact', '/privacy']) {
    assert.ok(html.includes(`href="${href}"`), `${file} must link to ${href}`);
  }
}
assert.ok(readFileSync(join(dist, 'contact.html'), 'utf8').includes('href="mailto:contact@salarytrio.com"'), 'Contact page must give the contact address');

// 11. Country take-home pages: every example row and the default result match the engine,
// and each worked example in the prose quotes the engine's take-home figure for that salary.
{
  const { countries } = await import(new URL('./src/take-home-countries.mjs', import.meta.url).href);
  const { countryTakeHome } = await import(new URL('./src/country-tax.mjs', import.meta.url).href);
  const indian = (text) => {
    const [whole, frac] = text.replaceAll(',', '').split('.');
    const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    return `${head ? `${head},${whole.slice(-3)}` : whole}${frac === undefined ? '' : `.${frac}`}`;
  };
  for (const country of countries) {
    const file = `${country.slug}.html`;
    const html = readFileSync(join(dist, file), 'utf8');
    const { symbol, code } = country.currency;
    const money = (text) => `${symbol}${code === 'INR' ? indian(text) : text}`;
    const rows = [...html.matchAll(/<tr data-amount="(\d+)">([\s\S]*?)<\/tr>/g)];
    assert.equal(rows.length, country.examples.length, `${file} example table row count`);
    for (const [, amount, cellsHtml] of rows) {
      const cells = [...cellsHtml.matchAll(/<td>([^<]*)<\/td>/g)].map((m) => m[1]);
      // Countries without an engine schedule are computed by src/country-tax.mjs.
      if (country.regime === null) {
        const r = countryTakeHome(country.jsCountry, BigInt(amount) * 100n, country.optionDefaults ?? {}, Math.round(Number(country.hours) * 100), 52);
        assert.deepEqual(cells, [money(r.tax), money(r.social), ...r.payroll.map((p) => money(p.amount)), money(r.year), money(r.month), `${r.effective}%`], `${file} example row for ${amount}`);
        continue;
      }
      const t = tax(amount, country.regime);
      const expected = [money(t.income), ...(country.socialLabel ? [money(t.social)] : []), money(t.net), money(t.monthly), `${t.effective}%`];
      assert.deepEqual(cells, expected, `${file} example row for ${amount}`);
    }
    const t = country.regime === null
      ? (({ year }) => ({ net: year }))(countryTakeHome(country.jsCountry, BigInt(country.defaultAmount) * 100n, country.optionDefaults ?? {}, Math.round(Number(country.hours) * 100), 52))
      : tax(country.defaultAmount, country.regime, country.extra ? Math.round(Number(country.extra.default) * 100) : 0);
    assert.ok(html.includes(`id="th-net">${money(t.net)}<`), `${file} default result must match the engine`);
    assert.ok(html.includes(money(t.net).replace(/\.00$/, '')), `${file} worked example must quote the engine's take-home for ${country.defaultAmount}`);
    assert.ok(html.includes(`<link rel="canonical" href="https://salarytrio.com/${country.slug}">`), `${file} canonical`);
    for (const other of countries.filter((c) => c !== country)) {
      assert.ok(html.includes(`href="/${other.slug}"`), `${file} must link to ${other.slug}`);
    }
  }
}

// 11b. US state pages and the states hub: federal figures from the engine plus state tax
// from src/state-tax.mjs, for every example row, the default result, the worked example
// and the hub ranking.
{
  // State pages open on 2027: engine regime 8 and the state's 2027 rule where published.
  const stateFigures = (amount, extraBp, rule, regime = 8) => {
    const engineExtra = rule.localOnTaxable || rule.localOnTax ? 0 : extraBp;
    const t = tax(amount, regime, engineExtra);
    const federal = { gross: formatCents(BigInt(amount) * 100n), year: t.net, marginal: t.marginal, tax: t.income, extraBp: engineExtra };
    return { t, s: withStateTax(federal, rule, 4000, 52, rule.localOnTaxable || rule.localOnTax ? String(extraBp / 100) : undefined) };
  };
  const hub = readFileSync(join(dist, 'state-paycheck-calculators.html'), 'utf8');
  const hubRows = [...hub.matchAll(/<tr data-state="([A-Z]{2})">([\s\S]*?)<\/tr>/g)];
  assert.equal(hubRows.length, usStates.length, 'The states hub must list every state page');
  let previous = Infinity;
  for (const st of usStates) {
    const file = `${st.slug}.html`;
    const html = readFileSync(join(dist, file), 'utf8');
    const rule = st.rule2027 ?? st.rule;
    // The page carries both years: 2027 first (selected), then 2026 with the 2026 rule.
    const config = JSON.parse(html.match(/const TH = (\{.*\});/)[1]);
    assert.deepEqual(config.years.map((y) => [y.year, y.regime]), [['2027', 8], ['2026', 1]], `${file} tax years`);
    assert.deepEqual(config.years[1].state.brackets, st.rule.brackets, `${file} 2026 rule`);
    assert.ok(html.includes('<option value="0" selected>2027</option>'), `${file} year select`);
    assert.equal(Boolean(config.years[0].note), Boolean(st.rule2027 ? st.pending2027 : !(st.noIncomeTax && !(st.rule.payroll ?? []).length)), `${file} says when 2026 state rules are used`);
    const rows = [...html.matchAll(/<tr data-amount="(\d+)">([\s\S]*?)<\/tr>/g)];
    assert.ok(rows.length >= 8, `${file} needs an example table`);
    for (const [, amount, cellsHtml] of rows) {
      const cells = [...cellsHtml.matchAll(/<td>([^<]*)<\/td>/g)].map((m) => m[1]);
      const { t, s } = stateFigures(amount, 0, rule);
      assert.deepEqual(cells, [`$${t.income}`, `$${t.social}`, `$${s.stateTotal}`, `$${s.year}`, `$${s.month}`, `${s.effective}%`], `${file} example row for ${amount}`);
    }
    const extraBp = st.local ? Math.round(Number(st.local.default) * 100) : 0;
    assert.ok(html.includes(`id="th-net">$${stateFigures('75000', extraBp, rule).s.year}<`), `${file} default result must match`);
    assert.ok(html.includes(`$${stateFigures('75000', 0, rule).s.year} a year`), `${file} worked example must quote the computed take-home`);
    assert.ok(html.includes('function stateTax('), `${file} must inline the state tax code`);
    assert.ok(hub.includes(`href="/${st.slug}"`), `The states hub must link to ${st.slug}`);
  }
  for (const [, abbr, cellsHtml] of hubRows) {
    const st = usStates.find((s) => s.abbr === abbr);
    const net = stateFigures('75000', 0, st.rule2027 ?? st.rule).s.year;
    assert.ok(cellsHtml.includes(`$${net}`), `Hub take-home for ${abbr}`);
    const value = Number(net.replaceAll(',', ''));
    assert.ok(value <= previous, 'The hub must rank highest take-home first');
    previous = value;
  }
}

// 12. Search basics: every sitemap URL carries a lastmod date, titles fit in a search result,
// and every URL from the old amount-page sitemap redirects somewhere useful.
{
  const entries = [...sitemap.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>\s*<\/url>/g)];
  assert.equal(entries.length, (sitemap.match(/<loc>/g) || []).length, 'Every sitemap URL needs a <lastmod> date');
  for (const [, file] of pages) {
    const title = readFileSync(join(dist, file), 'utf8').match(/<title>([^<]*)<\/title>/)[1].replaceAll('&amp;', '&');
    assert.ok(title.length <= 66, `Title too long for search results in ${file} (${title.length}): ${title}`);
  }
  const { redirects } = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  // Vercel matches `source` with path-to-regexp. Cover the forms this file uses, and
  // fail on anything else so a new pattern cannot swallow a sitemap URL unnoticed.
  function redirectRegExp(source) {
    let i = 0;
    let out = '^';
    const fail = () => { throw new Error(`Unrecognized redirect source: ${source}`); };
    while (i < source.length) {
      if (source[i] === '/') { out += '\\/'; i += 1; continue; }
      if (source[i] === ':') {
        i += 1;
        const name = /^[A-Za-z_][A-Za-z0-9_]*/.exec(source.slice(i));
        if (!name) fail();
        i += name[0].length;
        if (source[i] === '(') {
          let depth = 1;
          i += 1;
          const start = i;
          while (i < source.length && depth > 0) {
            if (source[i] === '(') depth += 1;
            else if (source[i] === ')') depth -= 1;
            if (depth > 0) i += 1;
          }
          if (source[i] !== ')') fail();
          out += `(${source.slice(start, i)})`;
          i += 1;
          if ('*+?'.includes(source[i])) fail();
          continue;
        }
        if ('*+?'.includes(source[i])) fail();
        out += '[^/]+';
        continue;
      }
      const lit = /^[^/:]+/.exec(source.slice(i));
      if (!lit) fail();
      out += lit[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      i += lit[0].length;
    }
    return new RegExp(`${out}$`);
  }
  const matchers = redirects.map(({ source, destination }) => ({ test: (path) => redirectRegExp(source).test(path), destination, source }));
  const oldUrls = [
    'salary-to-hourly', 'monthly-to-hourly', 'part-time-salary-calculator', 'uk-salary-calculator',
    'canada-salary-calculator', 'australia-salary-calculator', 'eu-salary-calculator', 'india-salary-calculator',
    'philippines-salary-calculator', 'new-zealand-salary-calculator', 'singapore-salary-calculator', 'japan-salary-calculator',
    'switzerland-salary-calculator',
  ];
  // The old amount URLs are real pages again. /hourly-to-salary is the amount hub.
  for (const slug of ['15-an-hour', '25-an-hour', '100-an-hour', '35000-a-year', '150000-a-year', 'hourly-to-salary']) {
    assert.ok(existsSync(join(dist, `${slug}.html`)), `/${slug} must be a page`);
    assert.ok(!matchers.some((m) => m.test(`/${slug}`)), `/${slug} must not redirect`);
  }
  for (const slug of oldUrls) {
    assert.ok(matchers.some((m) => m.test(`/${slug}`)), `/${slug} (from the old sitemap) must redirect`);
  }
  for (const [, loc] of entries) {
    const path = new URL(loc).pathname;
    const hit = matchers.find((m) => m.test(path));
    assert.ok(!hit, `${path} is in the sitemap and matches redirect ${hit?.source} -> ${hit?.destination}`);
  }
}

// 13. Amount pages: every one lists every state, and its headline conversions and
// take-home rows equal the engine plus state rules.
{
  const amountFiles = readdirSync(dist).filter((f) => /^\d+-(an-hour|a-year)\.html$/.test(f));
  assert.ok(amountFiles.length >= 50, `Expected the amount pages, found ${amountFiles.length}`);
  for (const file of amountFiles) {
    const html = readFileSync(join(dist, file), 'utf8');
    const [, amount, kind] = file.match(/^(\d+)-(an-hour|a-year)\.html$/);
    const source = kind === 'an-hour' ? 0 : 2;
    assert.equal(engine.convert(write1(amount), source, 2, 4000, 52), 1);
    const yearly = readSlot(2);
    const hourly = readSlot(0);
    const monthly = readSlot(1);
    assert.ok(html.includes(`<strong>$${kind === 'an-hour' ? yearly : hourly}</strong>`), `${file} headline figure`);
    assert.ok(html.includes(`<strong>$${monthly}</strong>`), `${file} monthly figure`);
    const rows = [...html.matchAll(/<tr data-state="([A-Z]{2})">([\s\S]*?)<\/tr>/g)];
    assert.equal(rows.length, usStates.length, `${file} must list every state`);
    for (const [, abbr, cells] of rows.filter((_, i) => i === 0 || i === rows.length - 1)) {
      const st = usStates.find((s) => s.abbr === abbr);
      const t = tax(yearly.replaceAll(',', ''), 8);
      const s = withStateTax({ gross: yearly, year: t.net, marginal: t.marginal, tax: t.income, extraBp: 0 }, st.rule2027 ?? st.rule, 4000, 52);
      assert.ok(cells.includes(`$${s.year}`) && cells.includes(`$${s.month}`), `${file} take-home for ${abbr}`);
    }
    assert.ok(html.includes(`<link rel="canonical" href="https://salarytrio.com/${file.replace('.html', '')}">`), `${file} canonical`);
  }
}

// 13b. Each researched state's hand-worked 2026 figures (from its official sources) equal
// what src/state-tax.mjs computes, so a rule typo or an engine change cannot slip through.
{
  const { stateTax, formatCents: fc } = await import(new URL('./src/state-tax.mjs', import.meta.url).href);
  let checked = 0;
  for (const st of usStates.filter((s) => s.check)) {
    for (const c of st.check) {
      const gross = BigInt(c.gross) * 100n;
      const federalTax = BigInt(tax(String(c.gross), 1).income.replaceAll(',', '').replace('.', ''));
      const r = stateTax(gross, st.rule, { federalTax });
      assert.equal(fc(r.incomeTax).replaceAll(',', ''), c.stateIncomeTax, `${st.abbr} income tax on $${c.gross}: ${c.how}`);
      assert.deepEqual(r.payroll.map((p) => fc(p.cents).replaceAll(',', '')), c.payroll, `${st.abbr} payroll on $${c.gross}`);
      checked += 1;
    }
  }
  assert.ok(checked >= 50, `Expected hand-worked state checks, found ${checked}`);
  // Maine above $1,000,000 (2% surcharge): on $1.1M, all deductions phased out, 1,589.20 +
  // 2,527.88 + 66,863.23 + 9,150.00. The old whole-dollar top base undertaxed this by $4,117.
  const me = usStates.find((s) => s.abbr === 'ME');
  assert.equal(fc(stateTax(110000000n, me.rule).incomeTax), '80,130.31', 'Maine over $1 million');
}

// 13c. UK in JS (src/country-tax.mjs): rest of UK equals engine regime 2 to the penny;
// Scotland, student loans and pensions match HMRC's figures; the page's prose agrees.
{
  const { ukTax, countryTakeHome } = await import(new URL('./src/country-tax.mjs', import.meta.url).href);
  for (let g = 0; g <= 260000; g += 1234.56) {
    const amount = g.toFixed(2);
    const engineUk = tax(amount, 2);
    const js = countryTakeHome('UK', BigInt(Math.round(g * 100)), {}, 4000, 52);
    assert.deepEqual([js.tax, js.social, js.year, js.effective], [engineUk.income, engineUk.social, engineUk.net, engineUk.effective], `UK JS vs engine at £${amount}`);
  }
  const pence = (x) => String(x);
  // Scottish taxpayer, HMRC 2026/27 bands: £30,000 -> 3,451.07; £110,000 (allowance 7,570) -> 37,482.05.
  assert.equal(pence(ukTax(3000000n, { region: 'scotland' }).income), '345107');
  assert.equal(pence(ukTax(11000000n, { region: 'scotland' }).income), '3748205');
  // Plan 2 on £40,000: 9% x 10,615 = 955.35. Salary sacrifice of 5% lowers tax, NI and the loan.
  assert.equal(pence(ukTax(4000000n, { loan: '2' }).extras[0].cents), '95535');
  const sac = ukTax(4000000n, { region: 'scotland', loan: '2', pensionPct: '5', pensionType: 'sacrifice' });
  assert.deepEqual([sac.income, sac.social, sac.extras[0].cents, sac.extras[1].cents].map(pence), ['513107', '203440', '77535', '200000']);
  const uk = readFileSync(join(dist, 'uk-take-home-pay-calculator.html'), 'utf8');
  const gbp = (p) => `£${(Number(p) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`;
  for (const [g, figure] of [[2500000n, ukTax(2500000n, {}).income - ukTax(2500000n, { region: 'scotland' }).income], [3500000n, ukTax(3500000n, { region: 'scotland' }).income - ukTax(3500000n, {}).income], [6000000n, ukTax(6000000n, { region: 'scotland' }).income - ukTax(6000000n, {}).income]]) {
    assert.ok(uk.includes(gbp(figure)), `UK page should quote ${gbp(figure)} (from £${g / 100n})`);
  }
  assert.ok(uk.includes('data-opt="region"') && uk.includes('function ukTax('), 'UK page options and inlined code');
}

// 13d. Countries in JS: take-home worked by hand from the official rules (research notes,
// 24 Nov 2026) must equal src/country-tax.mjs.
{
  const { countryTakeHome } = await import(new URL('./src/country-tax.mjs', import.meta.url).href);
  const cases = [
    ['IE', { year: '2026' }, [[35000, '29,934.05'], [60000, '44,924.68'], [100000, '64,531.88']]],
    ['MT', { year: '2026' }, [[25000, '19,649.84'], [45000, '34,241.64'], [80000, '58,491.64']]],
    ['NZ', { kiwisaver: '3.5' }, [[50000, '40,237.00'], [80000, '59,522.50'], [150000, '102,747.50']]],
    ['NZ', { kiwisaver: '0', studentLoan: true }, [[50000, '38,882.36'], [80000, '55,617.86']]],
    ['SG', { cpf: 'yes' }, [[60000, '46,960.00'], [100000, '77,464.00'], [200000, '163,286.00']]],
    ['ZA', {}, [[300000, '257,302.56'], [600000, '464,967.56'], [1200000, '827,581.56']]],
  ];
  for (const [code, opts, rows] of cases) {
    for (const [gross, net] of rows) {
      assert.equal(countryTakeHome(code, BigInt(gross) * 100n, opts, 4000, 52).year, net, `${code} take-home on ${gross}`);
    }
  }
  // Ireland 2027 (Budget 2027 as announced): income tax and USC on €35,000.
  const ie27 = countryTakeHome('IE', 3500000n, { year: '2027' }, 4000, 52);
  assert.deepEqual([ie27.tax, ie27.payroll[0].amount], ['2,750.00', '566.82']);
}

// 13e. 2027 tax brackets page: each IRS "plus" amount equals the bracket arithmetic (catches a
// mistyped threshold), the single tables equal the engine's (regime 8 = 2027, 1 = 2026), and
// the page shows them.
{
  const { FEDERAL_YEARS, bracketTax } = await import(new URL('./src/federal-brackets.mjs', import.meta.url).href);
  for (const [year, y] of Object.entries(FEDERAL_YEARS)) {
    for (const status of Object.keys(y.brackets)) {
      y.brackets[status].forEach((limit, i) => {
        assert.equal((bracketTax(limit * 100, y.brackets[status]) / 100).toFixed(2), y.bases[status][i], `${year} ${status} IRS base at ${limit}`);
      });
    }
    const regime = year === '2027' ? 8 : 1;
    for (let gross = 0; gross <= 900000; gross += 7919) {
      const engineIncome = Math.round(Number(tax(String(gross), regime).income.replaceAll(',', '')) * 100);
      const ours = bracketTax(Math.max(0, gross - y.standard.single) * 100, y.brackets.single);
      assert.equal(ours, engineIncome, `${year} single federal tax on $${gross}: brackets page vs engine`);
    }
  }
  const page = readFileSync(join(dist, '2027-tax-brackets.html'), 'utf8');
  for (const figure of ['$16,600', '$33,200', '$24,925', '$661,375', '$793,650', '$192,300', '$2,300']) {
    assert.ok(page.includes(figure), `2027 tax brackets page should show ${figure}`);
  }
  for (const [, salary, cells] of page.matchAll(/<tr data-salary="(\d+)">([\s\S]*?)<\/tr>/g)) {
    const [a, b] = [1, 8].map((r) => `$${tax(salary, r).income}`);
    assert.ok(cells.includes(a) && cells.includes(b), `brackets page paycheck row for ${salary}`);
  }
}

// 13f. No duplicate element ids on any page: the page scripts address elements by id.
for (const file of readdirSync(dist).filter((f) => f.endsWith('.html'))) {
  const ids = [...readFileSync(join(dist, file), 'utf8').matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(dupes, [], `duplicate ids in ${file}`);
}

// 13g. US paycheck code (src/us-federal.mjs), used by the US and state pages.
{
  const { usTakeHome, usFederal } = await import(new URL('./src/us-federal.mjs', import.meta.url).href);
  const { withStateTax: wst } = await import(new URL('./src/state-tax.mjs', import.meta.url).href);
  // Single filer, no deductions: identical to the engine plus the state code, every state.
  for (const [year, regime] of [['2027', 8], ['2026', 1]]) {
    for (const st of [null, ...usStates]) {
      const rule = st ? (year === '2027' ? st.rule2027 ?? st.rule : st.rule) : null;
      for (const gross of [0, 18000, 52000, 75000, 133333, 250000]) {
        const e = tax(String(gross), regime);
        const expected = rule
          ? wst({ gross: formatCents(BigInt(gross) * 100n), year: e.net, marginal: e.marginal, tax: e.income, extraBp: 0 }, rule, 4000, 52).year
          : e.net;
        const js = usTakeHome(BigInt(gross) * 100n, { year }, rule, undefined, 4000, 52);
        assert.deepEqual([js.tax, js.social, js.year], [e.income, e.social, expected], `US paycheck code vs engine, ${year} ${st ? st.abbr : 'federal'} $${gross}`);
      }
    }
  }
  // State treatment of pre-tax deductions (src/us-states-pretax.mjs), 2027, $75,000.
  const { usPaycheck } = await import(new URL('./src/us-federal.mjs', import.meta.url).href);
  const ruleOf = (abbr) => { const s = usStates.find((x) => x.abbr === abbr); return s.rule2027 ?? s.rule; };
  const pay = (abbr, opts) => usPaycheck(7500000n, { year: '2027', ...opts }, ruleOf(abbr));
  const items = (r) => r.state.payroll.map((p) => String(p.cents));
  // Pennsylvania taxes 401(k) deferrals: a 10% 401(k) lowers federal tax but not PA tax or UC.
  assert.equal(pay('PA', { k401Pct: '10' }).state.incomeTax, pay('PA', {}).state.incomeTax, 'PA taxes 401(k) deferrals');
  assert.ok(pay('PA', { k401Pct: '10' }).f.income < pay('PA', {}).f.income);
  // New Jersey taxes section 125 health premiums and charges UI/TDI/FLI before them.
  assert.equal(pay('NJ', { health: 300000n }).state.incomeTax, pay('NJ', {}).state.incomeTax, 'NJ taxes health premiums');
  assert.deepEqual(items(pay('NJ', { health: 300000n })), items(pay('NJ', {})), 'NJ payroll before health premiums');
  // California taxes HSA contributions but not 401(k); SDI comes after health and HSA, before 401(k).
  assert.equal(pay('CA', { hsa: 200000n }).state.incomeTax, pay('CA', {}).state.incomeTax, 'CA taxes HSA contributions');
  assert.ok(pay('CA', { k401Pct: '6' }).state.incomeTax < pay('CA', {}).state.incomeTax);
  assert.deepEqual(items(pay('CA', { k401Pct: '6' })), items(pay('CA', {})), 'CA SDI before 401(k)');
  assert.equal(items(pay('CA', { health: 300000n }))[0], String(1.4 * 72000), 'CA SDI 1.4% after health premiums');
  // Oregon: Paid Leave keeps 401(k) in its base, the transit tax does not.
  const or = items(pay('OR', { k401Pct: '10' }));
  assert.deepEqual(or, [String(Math.min(7500000, 19230000) * 6 / 1000), String(6750000 / 1000)], 'Oregon payroll bases differ by program');

  // Filing statuses, 2027, $75,000 (Rev. Proc. 2026-35):
  //   joint: 75,000 - 33,200 = 41,800 -> 2,560 + 12% x 16,200 = 4,504
  //   head:  75,000 - 24,925 = 50,075 -> 1,825 + 12% x 31,825 = 5,644
  //   separate: same brackets as single up to $264,550 -> 7,389.50
  const fed = (status, extra = {}) => usFederal(7500000n, { year: '2027', status, ...extra });
  assert.deepEqual(['joint', 'head', 'separate'].map((s) => String(fed(s).income)), ['450400', '564400', '738950']);
  // Joint with 6% 401(k), $3,900 health and $2,600 HSA a year: federal wages 64,000 -> taxable
  // 30,800 -> 2,560 + 12% x 5,200 = 3,184; FICA on 68,500 = 4,247 + 993.25.
  const d = fed('joint', { k401Pct: '6', health: 390000n, hsa: 260000n });
  assert.deepEqual([d.income, d.ss + d.medicare].map(String), ['318400', '524025']);
  // 401(k) capped at the elective deferral limit; HSA at the family limit.
  assert.equal(String(usFederal(30000000n, { year: '2027', k401Pct: '10' }).k401), '2550000');
  assert.equal(String(usFederal(30000000n, { year: '2026', k401Pct: '10' }).k401), '2450000');
  assert.equal(String(usFederal(10000000n, { year: '2027', hsa: 2000000n }).hsa), '900000');
  // Additional Medicare on $300,000: 1.45% = 4,350 plus 0.9% over $200,000 single (900),
  // $250,000 joint (450) and $125,000 separate (1,575).
  const med = (status) => usFederal(30000000n, { year: '2027', status }).medicare;
  assert.deepEqual(['single', 'joint', 'separate'].map((s) => String(med(s))), ['525000', '480000', '592500']);
}

// 13h. Married, head-of-household and separate state rules: each hand-worked check from the
// research (official sources) equals src/state-tax.mjs, with the federal tax for that status
// for the states that deduct it; and every income-tax state offers every status.
{
  const { stateTax: st13h } = await import(new URL('./src/state-tax.mjs', import.meta.url).href);
  const { usFederal: fed13h, ruleForStatus } = await import(new URL('./src/us-federal.mjs', import.meta.url).href);
  let checked = 0;
  for (const st of usStates) {
    for (const c of st.marriedCheck ?? []) {
      const base = c.year === '2027' ? st.rule2027 ?? st.rule : st.rule;
      const rule = ruleForStatus(base, c.status);
      const gross = BigInt(c.gross) * 100n;
      const federalTax = fed13h(gross, { year: c.year, status: c.status }).income;
      const r = st13h(gross, rule, { federalTax });
      assert.equal(formatCents(r.incomeTax).replaceAll(',', ''), c.stateIncomeTax, `${st.abbr} ${c.status} ${c.year} on $${c.gross}: ${c.how}`);
      checked += 1;
    }
    if (!st.noIncomeTax) assert.ok(st.allStatuses, `${st.abbr} needs joint, head and separate rules`);
  }
  assert.ok(checked >= 160, `Expected married checks, found ${checked}`);
}

// 13i. 2026 refund estimator (src/federal-return.mjs), against hand-worked returns using the
// IRS Tax Table and EIC table, Schedule 8812 and Schedule 1-A rules.
{
  const { refund2026 } = await import(new URL('./src/federal-return.mjs', import.meta.url).href);
  const D = (x) => BigInt(x) * 100n;
  const r = (inputs) => refund2026(inputs);
  // Joint, $80,000, two children, $3,000 withheld: taxable 47,800, Tax Table row 47,800-47,850
  // = 5,243; child credit 4,400 used in full; refund 2,157.
  const a = r({ status: 'joint', wages: D(80000), withheld: D(3000), children: 2 });
  assert.deepEqual([a.tax, a.nonrefundable, a.actc, a.eitc, a.result].map(String), ['524300', '440000', '0', '0', '215700']);
  // Single, $45,000 with $8,000 of tips, $3,200 withheld: taxable 20,900, tax 2,263, refund 937;
  // without the tips deduction, $23 owed.
  assert.equal(String(r({ status: 'single', wages: D(45000), withheld: D(3200), tips: D(8000) }).result), '93700');
  assert.equal(String(r({ status: 'single', wages: D(45000), withheld: D(3200) }).result), '-2300');
  // Head of household, one child, $30,000, $1,200 withheld: taxable 5,850 -> 588; refundable
  // child credit 2,200 - 588 = 1,612; EIC at 30,025: 4,427 - 15.98% x 6,135 = 3,447 (table).
  const e = r({ status: 'head', wages: D(30000), withheld: D(1200), children: 1 });
  assert.deepEqual([e.tax, e.actc, e.eitc, e.result].map(String), ['58800', '161200', '344700', '625900']);
  // Joint, both 65+, $90,000: deduction 32,200 + 2 x 1,650 and 2 x $6,000 senior deduction.
  const s = r({ status: 'joint', wages: D(90000), seniors: 2 });
  assert.deepEqual([s.standard, s.senior, s.taxable].map(String), ['3550000', '1200000', '4250000']);
  // Phase-outs: tips lose $100 per full $1,000 over $150,000; the child credit $50 per $1,000
  // or part over $200,000; no tips or senior deduction when married filing separately.
  assert.equal(String(r({ status: 'single', wages: D(175500), tips: D(10000) }).tips), '750000');
  const k = r({ status: 'single', wages: D(210500), children: 1 });
  assert.equal(String(k.nonrefundable + k.actc), '165000');
  assert.equal(String(r({ status: 'separate', wages: D(50000), tips: D(5000), seniors: 1 }).newDeductions), '0');
  const page = readFileSync(join(dist, 'tax-refund-calculator.html'), 'utf8');
  assert.ok(page.includes('function federalReturn(') && page.includes('id="rf-hero"'), 'refund page script and result');
}

// 13j. W-4 calculator (src/federal-return.mjs w4Withholding and src/us-tool-views.mjs w4View).
{
  const { w4Withholding, federalReturn } = await import(new URL('./src/federal-return.mjs', import.meta.url).href);
  const { w4View } = await import(new URL('./src/us-tool-views.mjs', import.meta.url).href);
  const D = (x) => BigInt(x) * 100n;
  // A standard W-4 (Step 1 only) withholds the bracket tax on pay less the standard
  // deduction: $65,000 single in 2027 -> 48,400 taxable -> 1,280 + 12% x 35,600 = 5,552.
  // Per paycheck 5,552 / 26 = 213.54, so 5,552.04 for the year.
  assert.equal(String(w4Withholding({ year: '2027', status: 'single', wages: D(65000), periods: 26 }).yearly), '555204');
  // Step 3 takes the year's credits off; Step 4(c) adds per paycheck.
  const w = (extra) => w4Withholding({ year: '2027', status: 'joint', wages: D(91000), periods: 26, ...extra }).yearly;
  assert.ok(w({}) - w({ step3: D(4600) }) > D(4590) && w({ step4c: D(10) }) - w({}) === D(260));
  // The recommended W-4 lands within $50 of the year's tax, across situations.
  const base = { status: 'single', periods: 26, withheldPerPay: 0n, children: 0, others: 0, seniors: 0, tips: 0n, overtime: 0n, carLoan: 0n, target: 0n };
  for (const c of [{ perPay: D(1500) }, { perPay: D(4000) }, { perPay: D(1800), tips: D(12000) }, { status: 'head', perPay: D(2000), children: 1 },
    { status: 'joint', perPay: D(3500), children: 2 }, { status: 'joint', perPay: D(3000), seniors: 2 }, { perPay: D(9000), withheldPerPay: D(500) }]) {
    const v = w4View({ ...base, ...c });
    const after = Number(v['w4-after'].replace(/[$,]/g, ''));
    assert.ok(after < 50, `W-4 recommendation should land near zero: ${JSON.stringify(c, (k, x) => (typeof x === 'bigint' ? String(x) : x))} -> ${v['w4-after']}`);
  }
  const example = withholding => w4View({ ...base, perPay: D(2500), withheldPerPay: withholding });
  assert.equal(example(D(230))['w4-next'], '$213.54');
  assert.equal(example(D(230))['w4-delta'], '$16.46 more');
  assert.equal(example(D(200))['w4-delta'], '$13.54 less');
  assert.equal(example(21354n)['w4-delta'], 'No change');
  // Under-withheld: Step 4(c) covers the gap. $9,000 every two weeks with $500 withheld owes
  // federalReturn's tax less $13,000.
  const under = w4View({ ...base, perPay: D(9000), withheldPerPay: D(500) });
  const tax = federalReturn({ year: '2027', status: 'single', wages: D(234000) }).owed;
  assert.equal(under['w4-now'], `$${formatCents(tax - D(13000))}`);
  assert.ok(readFileSync(join(dist, 'w4-calculator.html'), 'utf8').includes('function w4Withholding('), 'W-4 page script');
}

// 13k. Cost-of-living ranking (src/cost-of-living.mjs, src/price-parities.mjs).
{
  const { PRICE_PARITIES } = await import(new URL('./src/price-parities.mjs', import.meta.url).href);
  const { colRowsHtml, colAdjusted } = await import(new URL('./src/cost-of-living.mjs', import.meta.url).href);
  const html = readFileSync(join(dist, 'cost-of-living-adjusted-take-home-pay.html'), 'utf8');
  const data = JSON.parse(html.match(/const COL = (\{.*\});/)[1]);
  // BEA's 2024 release: California 110.7, Hawaii 110.0, New Jersey 108.8, DC 109.9 highest;
  // Arkansas 86.9, Mississippi 87.0, Iowa and Oklahoma 87.8 lowest.
  const p = PRICE_PARITIES.states;
  assert.deepEqual([p.CA.all, p.HI.all, p.NJ.all, p.DC.all, p.AR.all, p.MS.all, p.IA.all, p.OK.all], [110.72, 109.951, 108.805, 109.901, 86.937, 86.953, 87.762, 87.843]);
  assert.equal(Object.keys(p).length, 51);
  assert.equal(data.states.length, usStates.length);
  // Every take-home figure is the state page's own example row (same salary, same rules).
  for (const s of data.states) {
    assert.equal(s.parity, Math.round(p[s.abbr].all * 1000), `${s.abbr} parity`);
    const page = readFileSync(join(dist, `${s.slug}.html`), 'utf8');
    data.salaries.forEach((salary, i) => {
      const row = page.match(new RegExp(`<tr data-amount="${salary}">([\\s\\S]*?)</tr>`));
      assert.ok(row, `${s.slug} has a ${salary} example`);
      const cells = [...row[1].matchAll(/<td>([^<]*)<\/td>/g)].map((m) => m[1]);
      assert.equal(`$${formatCents(BigInt(s.net[i]))}`, cells[3], `${s.abbr} take-home on ${salary}`);
    });
  }
  // Adjusted = take-home x 100 / parity: South Dakota $61,873.00 / 0.88586 = $69,845.12.
  assert.equal(colAdjusted(6187300, 88586), 6984512);
  const rows = [...html.matchAll(/<tr data-state="([A-Z]{2})">([\s\S]*?)<\/tr>/g)];
  assert.equal(rows[0][1], 'SD');
  assert.equal(rows[rows.length - 1][1], 'CA');
  assert.ok(html.includes('<strong>$69,845</strong>') && html.includes('<strong>$52,527</strong>'), 'headline figures');
  // The page's own script redraws exactly the prerendered table.
  const tbody = html.match(/<tbody id="col-rows">\n([\s\S]*?)\n\s*<\/tbody>/)[1].trim();
  assert.equal(tbody, colRowsHtml(data.states, data.salaries.indexOf('75000')));
  const dataAt = html.indexOf('const COL = ');
  const script = html.slice(html.lastIndexOf('<script>', dataAt) + '<script>'.length, dataAt);
  assert.ok(script.includes('function colRowsHtml('), 'ranking code on the page');
  const pageRows = new Function('states', 'i', `${script}\nreturn colRowsHtml(states, i);`);
  data.salaries.forEach((_, i) => assert.equal(pageRows(data.states, i), colRowsHtml(data.states, i)));
  // Ranks run 1..51 in order of adjusted pay.
  const adj = rows.map((r) => Number(r[2].match(/class="num adj">\$([\d,]+)/)[1].replaceAll(',', '')));
  assert.ok(adj.every((v, k) => k === 0 || v <= adj[k - 1]), 'ranked highest first');
}

// 13l. Site-wide SEO: a Twitter card on every page, each state page's cost-of-living
// rank matching the ranking page, and llms.txt listing the tools.
{
  for (const [, file] of pages) assert.ok(readFileSync(join(dist, file), 'utf8').includes('name="twitter:card"'), `${file} Twitter card`);
  const ranking = readFileSync(join(dist, 'cost-of-living-adjusted-take-home-pay.html'), 'utf8');
  const rankOf = Object.fromEntries([...ranking.matchAll(/<tr data-state="([A-Z]{2})"><td class="rank">(\d+)<\/td>/g)].map((m) => [m[1], m[2]]));
  for (const st of usStates) {
    const html = readFileSync(join(dist, `${st.slug}.html`), 'utf8');
    const m = html.match(/That puts .*? at #(\d+) of 51 once living costs count/);
    assert.ok(m, `${st.slug} cost-of-living line`);
    assert.equal(m[1], rankOf[st.abbr], `${st.slug} cost-of-living rank`);
    assert.ok(html.includes('href="/w4-calculator"') && html.includes('href="/cost-of-living-adjusted-take-home-pay"'), `${st.slug} tool links`);
  }
  assert.ok(readFileSync(join(dist, '75000-a-year.html'), 'utf8').includes('worth $68,712 to $69,845 at US-average prices'), 'amount page cost-of-living line');
  const llms = readFileSync(join(dist, 'llms.txt'), 'utf8');
  for (const slug of ['w4-calculator', 'cost-of-living-adjusted-take-home-pay', 'texas-paycheck-calculator', 'uk-take-home-pay-calculator', '75000-a-year']) {
    assert.ok(llms.includes(`https://salarytrio.com/${slug})`), `llms.txt lists ${slug}`);
  }
}

// 13m. Work visas by country (src/work-visas.mjs, src/fx-rates.mjs).
{
  const { VISA_COUNTRIES, VISA_ORDER } = await import(new URL('./src/work-visas.mjs', import.meta.url).href);
  const { toUsd } = await import(new URL('./src/fx-rates.mjs', import.meta.url).href);
  const { countryTakeHome } = await import(new URL('./src/country-tax.mjs', import.meta.url).href);
  const html = readFileSync(join(dist, 'work-visas-by-country.html'), 'utf8');
  assert.deepEqual([...VISA_ORDER].sort(), VISA_COUNTRIES.map((c) => c.id).sort(), 'every country in the page order');
  const rows = [...html.matchAll(/<tr data-country="([a-z-]+)">([\s\S]*?)<\/tr>/g)];
  assert.deepEqual(rows.map((r) => r[1]), VISA_ORDER);
  for (const vc of VISA_COUNTRIES) {
    assert.ok(html.includes(`<section class="country" id="${vc.id}"`), `${vc.id} section`);
    assert.ok(vc.visas[vc.main.visa], `${vc.id} main visa`);
    for (const v of vc.visas) {
      assert.ok(/^https:\/\//.test(v.url), `${v.name} official link`);
      assert.ok(v.salary || v.salaryNote, `${v.name} salary rule`);
      assert.ok(html.includes(`<h3>${v.name.replace(/&/g, '&amp;')}</h3>`), `${v.name} card`);
      if (v.kind === 'Remote work') assert.ok(v.salary?.short, `${v.name} short salary`);
    }
  }
  // Pinned thresholds from the official pages (checked 27 November 2026).
  const salary = (id, name) => VISA_COUNTRIES.find((c) => c.id === id).visas.find((v) => v.name.startsWith(name)).salary.amount;
  assert.deepEqual(
    [salary('united-kingdom', 'Skilled Worker'), salary('ireland', 'Critical Skills'), salary('ireland', 'General'), salary('australia', 'Skills in Demand visa (subclass 482), Core'), salary('germany', 'EU Blue Card'), salary('netherlands', 'Highly skilled'), salary('singapore', 'Employment Pass'), salary('malta', 'Key Employee'), salary('malta', 'Nomad'), salary('south-africa', 'Remote'), salary('portugal', 'D8'), salary('japan', 'Digital nomad')],
    [41700, 40904, 36605, 79423, 50700, 5942, 6000, 45000, 42000, 650796, 3680, 10000000],
  );
  // US dollars at the ECB rates of 26 November 2026: £41,700 / 0.83755 x 1.0975 = $54,643 -> $54,600.
  assert.equal(toUsd(41700, 'GBP'), 54600);
  assert.equal(toUsd(15000 * 12, 'AED'), 49000);
  // Take-home on the threshold matches the country calculators: UK £41,700 leaves £33,543.60
  // (tax £5,826.00, NI £2,330.40); Singapore S$72,000 without CPF leaves S$69,280.00.
  assert.equal(countryTakeHome('UK', 4170000n, {}, 3750, 52).year, '33,543.60');
  assert.equal(countryTakeHome('SG', 7200000n, { cpf: 'no' }, 4400, 52).year, '69,280.00');
  assert.ok(html.includes('<td class="num"><a href="/uk-take-home-pay-calculator">£33,544</a></td>'), 'UK take-home cell');
  assert.ok(readFileSync(join(dist, 'uk-take-home-pay-calculator.html'), 'utf8').includes('href="/work-visas-by-country#united-kingdom"'), 'UK page links its visa section');
  assert.ok(readFileSync(join(dist, 'index.html'), 'utf8').includes('href="/work-visas-by-country"'), 'homepage link');
}

// 14. US tax tools: figures checked by hand against IRS rules (2027, single).
{
  const page = (slug) => readFileSync(join(dist, `${slug}.html`), 'utf8');
  // $80,000 profit: 92.35% = 73,880; SS 12.4% = 9,161.12; Medicare 2.9% = 2,142.52; half SE 5,651.82;
  // before QBI 80,000 - 5,651.82 - 16,600 = 57,748.18; QBI = min(20% x 74,348.18, 20% x 57,748.18) = 11,549.64;
  // taxable 46,198.54 -> 1,280 + 12% x 33,398.54 = 5,287.82; total 16,591.46.
  const se = page('self-employment-tax-calculator');
  for (const [id, value] of [['se-tax', '$11,303.64'], ['se-qbi', '$11,549.64'], ['se-income', '$5,287.82'], ['se-net', '$63,408.54']]) {
    assert.ok(se.includes(`id="${id}">${value}<`), `self-employment ${id} should be ${value}`);
  }
  // $5,000 bonus on $75,000: 22% = 1,100 (all of it in the 22% bracket, so withholding = tax owed), FICA 382.50.
  const bonus = page('bonus-tax-calculator');
  assert.ok(bonus.includes('id="b-check">$3,517.50<') && bonus.includes('id="b-owed">$1,100.00<'), 'bonus default figures');
  // 1099 vs W-2 default: break-even per hour is the yearly figure / 2,080.
  const c = page('1099-vs-w2-calculator');
  const even = c.match(/id="c-even">\$([\d,.]+)</)[1].replaceAll(',', '');
  assert.ok(c.includes(`$${(Math.round(Number(even) * 100 / 2080) / 100).toFixed(2)} an hour`), '1099 break-even hourly rate');
  // Pro rata: £30,000 x 22.5 / 37.5 = £18,000; 3 days x 5.6 = 16.8 days of holiday (126 hours).
  const pr = page('pro-rata-salary-calculator');
  assert.ok(pr.includes('id="pr-pay">£18,000.00<') && pr.includes('id="pr-holiday">16.8 days (126 hours)<'), 'pro-rata default figures');
  // Every element id is unique, so the page script writes where it means to.
  for (const slug of ['bonus-tax-calculator', 'self-employment-tax-calculator', '1099-vs-w2-calculator', 'pro-rata-salary-calculator']) {
    const ids = [...page(slug).matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, `duplicate id on ${slug}`);
  }
}

// 13n. Canada by province (src/country-tax.mjs caTax, src/ca-provinces.mjs). Outside Quebec
// the federal part and CPP/EI equal engine regime 3 (2026) to the cent; provincial figures
// are pinned to hand calculations with CRA T4127 and Revenu Québec TP-1015.F-V values.
{
  const { caTax, countryTakeHome: cth } = await import(new URL('./src/country-tax.mjs', import.meta.url).href);
  const { provincePages, caRanking } = await import(new URL('./src/ca-provinces.mjs', import.meta.url).href);
  const c = (v) => (Number(v) / 100).toFixed(2);
  for (let g = 0; g <= 320000; g += 1987.65) {
    const amount = g.toFixed(2);
    const e = tax(amount, 3);
    for (const province of ['ON', 'BC', 'AB', 'NU']) {
      const r = cth('CA', BigInt(Math.round(g * 100)), { province, year: '2026' }, 4000, 52);
      assert.deepEqual([r.tax, r.social], [e.income, e.social], `Canada federal JS vs engine at $${amount} (${province})`);
    }
  }
  // Ontario 2026 on $65,000: taxable 64,385; 2,721.50 + 960.20 - 5.05% x 17,092.75 credits = 2,818.52; OHP capped at $600.
  assert.deepEqual(caTax(6500000n, { province: 'ON', year: '2026' }).extras.map((e) => c(e.cents)), ['2818.52', '600.00']);
  // BC 2026 full-year 5.6% rate: 2,820.33 + 1,079.69 - 969.91 credits; Alberta 8% bracket: 5,214.50 - 2,149.82.
  assert.equal(c(caTax(6500000n, { province: 'BC', year: '2026' }).extras[0].cents), '2930.11');
  assert.equal(c(caTax(6500000n, { province: 'AB', year: '2026' }).extras[0].cents), '3064.68');
  // Ontario surtax and tax reduction: $200,000 pays surtax; $20,000 has its tax cancelled by the reduction.
  assert.ok(caTax(20000000n, { province: 'ON', year: '2027' }).extras[0].cents > 0n);
  assert.equal(c(caTax(2000000n, { province: 'ON', year: '2027' }).extras[0].cents), '0.00');
  // NWT and Nunavut 2% payroll tax.
  assert.equal(c(caTax(6500000n, { province: 'NT', year: '2027' }).extras[1].cents), '1300.00');
  // Quebec 2026 on $65,000: QPP 3,874.50 + EI 845.00; federal 6,267.75 less the 16.5% abatement;
  // Quebec taxable 65,000 - 1,450 workers' deduction - 615 additional QPP = 62,935 -> 9,240.40 - 2,653.28.
  const qc = caTax(6500000n, { province: 'QC', year: '2026' });
  assert.deepEqual([c(qc.income), c(qc.social), ...qc.extras.map((e) => c(e.cents))], ['5233.57', '4719.50', '6587.12', '279.50']);
  assert.deepEqual(caTax(6500000n, { province: 'QC', year: '2027' }), qc, 'Quebec falls back to 2026 until 2027 formulas exist');
  // 2027: base CPP 4.75% + 1% on 61,500 = 3,536.25; EI 1.64% = 1,066.00.
  assert.equal(c(caTax(6500000n, { province: 'ON', year: '2027' }).social), '4602.25');
  // Every province page: example rows, default result, ranking and links agree with caTax.
  const ranking = caRanking();
  assert.equal(ranking.length, 13);
  const canada = readFileSync(join(dist, 'canada-take-home-pay-calculator.html'), 'utf8');
  for (const page of provincePages) {
    const html = readFileSync(join(dist, `${page.slug}.html`), 'utf8');
    assert.ok(canada.includes(`href="/${page.slug}"`), `Canada page must link to ${page.slug}`);
    const rows = [...html.matchAll(/<tr data-amount="(\d+)">([\s\S]*?)<\/tr>/g)];
    assert.equal(rows.length, page.examples.length, `${page.slug} example rows`);
    for (const [, amount, cellsHtml] of rows) {
      const r = cth('CA', BigInt(amount) * 100n, page.optionDefaults, 4000, 52);
      const cells = [...cellsHtml.matchAll(/<td>([^<]*)<\/td>/g)].map((m) => m[1]);
      assert.deepEqual(cells, [`$${r.tax}`, `$${r.social}`, ...r.payroll.map((p) => `$${p.amount}`), `$${r.year}`, `$${r.month}`, `${r.effective}%`], `${page.slug} row ${amount}`);
    }
    const d = cth('CA', BigInt(page.defaultAmount) * 100n, page.optionDefaults, 4000, 52);
    assert.ok(html.includes(`id="th-net">$${d.year}<`), `${page.slug} default result`);
    const rank = ranking.findIndex((row) => row.code === page.province) + 1;
    assert.ok(html.includes(`ranks #${rank} of 13`), `${page.slug} rank`);
    assert.ok(html.includes(`<tr class="current"><td>${rank}</td>`), `${page.slug} ranking table highlights its own row`);
    for (const other of provincePages.filter((p) => p !== page)) assert.ok(html.includes(`href="/${other.slug}"`), `${page.slug} must link to ${other.slug}`);
    assert.ok(html.includes(`data-opt="province" value="${page.province}"`), `${page.slug} province option`);
  }
}

// 13o. Common questions on state and province pages (src/page-faq.mjs): the FAQPage data
// matches the visible answers, and the salary answer quotes the calculator's own result.
{
  const unescape = (s) => s.replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>');
  const files = readdirSync(dist).filter((f) => /-(paycheck|take-home-pay)-calculator\.html$/.test(f) && readFileSync(join(dist, f), 'utf8').includes('take-home pay: common questions'));
  assert.equal(files.length, 64, 'questions on every state and province page');
  for (const file of files) {
    const html = readFileSync(join(dist, file), 'utf8');
    const graph = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => JSON.parse(m[1])['@graph'] ?? []);
    const faq = graph.find((x) => x['@type'] === 'FAQPage');
    const stForFaq = usStates.find((s) => file === `${s.slug}.html`);
    const cityFaq = stForFaq && (stForFaq.local || ['CA', 'IL', 'TX'].includes(stForFaq.abbr));
    const expect = file.endsWith('-paycheck-calculator.html') ? (cityFaq ? 6 : 5) : 4;
    assert.ok(faq && faq.mainEntity.length === expect, `${file} FAQPage with ${expect} questions`);
    const section = unescape(html.slice(html.indexOf('take-home pay: common questions')));
    for (const q of faq.mainEntity) {
      assert.ok(section.includes(`<h3>${q.name}</h3>`), `${file} shows question: ${q.name}`);
      assert.ok(section.includes(`<p>${q.acceptedAnswer.text}</p>`), `${file} shows the same answer for: ${q.name}`);
      assert.ok(!/NaN|undefined|Infinity/.test(q.acceptedAnswer.text), `${file} answer has a bad value: ${q.name}`);
    }
    const net = html.match(/id="th-net">([^<]*)</)[1];
    if (!html.includes('id="th-extra"')) assert.ok(faq.mainEntity[0].acceptedAnswer.text.includes(`takes home ${net} a year`), `${file} first answer quotes the default result ${net}`);
  }
}

// 13p. Hourly pages lead with the highest-state take-home. Yearly pages answer
// "how much an hour" first; the title's hourly figure is the salary divided by 2,080.
{
  const unescape = (s) => s.replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>');
  for (const f of readdirSync(dist).filter((name) => /^\d+-(an-hour|a-year)\.html$/.test(name))) {
    const html = readFileSync(join(dist, f), 'utf8');
    const h1 = html.match(/<h1>(.*?)<\/h1>/)[1];
    const hourlyPage = f.endsWith('-an-hour.html');
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(ld['@context'], 'https://schema.org', `${f} JSON-LD context`);
    const graph = ld['@graph'];
    assert.deepEqual(graph.map((x) => x['@type']), ['BreadcrumbList', 'Article', 'FAQPage'], `${f} JSON-LD types`);
    if (hourlyPage) {
      assert.match(h1, /^<em>Up to \$[\d,.]+ after tax<\/em>\. \$[\d,]+ an hour is \$[\d,.]+ before tax\.$/, `${f} headline: ${h1}`);
      assert.match(title, /^Up to \$[\d,.]+ After Tax/, `${f} title should qualify the highest-state take-home: ${title}`);
    } else {
      const salary = Number(f.match(/^(\d+)/)[1]);
      const expected = (Math.round((salary * 100) / 2080) / 100).toFixed(2);
      const label = `$${salary.toLocaleString('en-US')}`;
      const answer = `${label} a year is $${expected} an hour`;
      assert.equal(h1, `${label} a year is <em>$${expected} an hour</em>.`, `${f} headline`);
      assert.equal(title, `${label} a Year Is $${expected} an Hour | SalaryTrio`, `${f} title hourly should be salary/2080`);
      const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
      assert.ok(description.startsWith(`${answer} before tax and up to $`) && description.includes(' after 2027 federal tax'), `${f} meta: ${description}`);
      const lede = html.match(/<p class="lede">([^<]*)/)[1];
      assert.ok(lede.startsWith(`${answer} before tax, over 2,080 working hours`), `${f} lede`);
      assert.equal(graph.find((x) => x['@type'] === 'Article').headline, `${answer}.`, `${f} Article headline`);
      assert.ok(html.includes(`<strong>$${expected}</strong>`), `${f} hourly tile matches salary/2080`);
    }
    assert.ok(html.includes('>Up to, after tax</span>'), `${f} after-tax tile should say up to`);
    const faq = graph.find((x) => x['@type'] === 'FAQPage');
    assert.ok(faq && faq.mainEntity.length === 4, `${f} FAQPage`);
    assert.ok(graph.some((x) => x['@type'] === 'BreadcrumbList' && x.itemListElement.some((item) => item.item === 'https://salarytrio.com/hourly-to-salary')), `${f} breadcrumb`);
    const section = unescape(html.slice(html.indexOf('id="faq-title"')));
    for (const q of faq.mainEntity) {
      assert.equal(q['@type'], 'Question', `${f} question type`);
      assert.equal(q.acceptedAnswer['@type'], 'Answer', `${f} answer type`);
      assert.ok(section.includes(`<h3>${q.name}</h3>`), `${f} shows question: ${q.name}`);
      assert.ok(section.includes(`<p>${q.acceptedAnswer.text}</p>`), `${f} FAQ answer matches the page: ${q.name}`);
    }
  }
}

// 13q. State titles lead with "Salary Calculator" and name 2026 and 2027. The W-4 page
// carries a FAQPage block whose visible answers match the JSON-LD, and the homepage and
// tax-brackets page link to it.
{
  const { states: seoStates } = await import(new URL('./src/us-states.mjs', import.meta.url).href);
  for (const st of seoStates) {
    const html = readFileSync(join(dist, `${st.slug}.html`), 'utf8');
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    assert.ok(html.includes(`<h1>${st.name} salary calculator</h1>`), `${st.slug} h1`);
    assert.ok(title.startsWith(`${st.name} Salary Calculator`), `${st.slug} title: ${title}`);
    assert.ok(title.includes('2026') && title.includes('2027'), `${st.slug} title years: ${title}`);
    const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
    assert.match(description, /salary calculator/i, `${st.slug} meta`);
    assert.ok(description.includes('2026') && description.includes('2027'), `${st.slug} meta years`);
    assert.match(description, /salary or hourly/, `${st.slug} meta should say salary or hourly`);
    assert.match(description, /take-home/, `${st.slug} meta should say take-home`);
  }
  const nc = readFileSync(join(dist, 'north-carolina-paycheck-calculator.html'), 'utf8');
  assert.ok(nc.includes('This North Carolina salary calculator turns a salary or an hourly wage into an NC paycheck'), 'NC opening');
  assert.ok(nc.includes('Is this a North Carolina salary calculator?') && nc.includes('NC paycheck calculator'), 'NC salary FAQ');
  assert.ok(nc.includes('flat 3.49%') && nc.includes('3.99%') && nc.includes('$12,750'), 'NC FAQ uses the published rates');
  const mn = readFileSync(join(dist, 'minnesota-paycheck-calculator.html'), 'utf8');
  assert.ok(mn.includes('This Minnesota salary calculator turns a salary or an hourly wage'), 'MN opening');
  assert.ok(mn.includes('Is this a Minnesota salary calculator?') && mn.includes('MN paycheck calculator'), 'MN salary FAQ');
  assert.ok(mn.includes('has not published its 2027 brackets'), 'MN FAQ keeps the unpublished-brackets caveat');
  const w4 = readFileSync(join(dist, 'w4-calculator.html'), 'utf8');
  assert.ok(w4.includes('id="w4-next">$213.54') && w4.includes('id="w4-delta">$16.46 more'), 'W-4 comparison rendered');
  const stateExamples = readdirSync(dist).filter(name => name.endsWith('-paycheck-calculator.html'));
  assert.equal(stateExamples.length, 51);
  for (const name of stateExamples) {
    const page = readFileSync(join(dist, name), 'utf8');
    assert.match(page, /What a \$5,000 raise means in /, name);
    assert.doesNotMatch(page, /\$NaN more per month/);
  }
  const w4Graph = JSON.parse(w4.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(w4Graph['@context'], 'https://schema.org');
  const w4Faq = w4Graph['@graph'].find((x) => x['@type'] === 'FAQPage');
  assert.ok(w4Faq && w4Faq.mainEntity.length === 4, 'W-4 FAQPage');
  const w4Visible = w4.slice(w4.indexOf('2027 W-4 and withholding'));
  for (const q of w4Faq.mainEntity) {
    assert.equal(q['@type'], 'Question');
    assert.equal(typeof q.name, 'string');
    assert.ok(q.name.length > 0);
    assert.equal(q.acceptedAnswer['@type'], 'Answer');
    assert.equal(typeof q.acceptedAnswer.text, 'string');
    assert.ok(q.acceptedAnswer.text.length > 0);
    assert.ok(w4Visible.includes(`<h3>${q.name}</h3>`), `W-4 shows ${q.name}`);
    assert.ok(w4Visible.includes(`<p>${q.acceptedAnswer.text}</p>`), `W-4 answer matches JSON-LD for ${q.name}`);
  }
  assert.equal((w4.match(/<title>([^<]*)<\/title>/)[1]), '2027 W-4 Tax Withholding Calculator | SalaryTrio');
  assert.equal(w4.match(/<h1>([^<]*)<\/h1>/)[1], '2027 W-4 tax withholding calculator');
  const w4Meta = w4.match(/<meta name="description" content="([^"]*)"/)[1];
  assert.match(w4Meta, /2027 W-4 tax withholding calculator/i);
  assert.match(w4, /<p>This 2027 W-4 withholding calculator reads the taxable pay and federal income tax on one pay stub/);
  const { FEDERAL_YEARS } = await import(new URL('./src/federal-brackets.mjs', import.meta.url).href);
  const usd = (n) => `$${n.toLocaleString('en-US')}`;
  const std = FEDERAL_YEARS[2027].standard;
  assert.ok(w4.includes(`${usd(std.single)} single or married filing separately, ${usd(std.joint)} married filing jointly, ${usd(std.head)} head of household`), 'W-4 FAQ uses the 2027 standard deductions');
  assert.ok(w4.includes(`${usd(FEDERAL_YEARS[2027].childCredit)} for each child under 17`), 'W-4 FAQ uses the 2027 child tax credit');
  for (const file of ['index.html', '2027-tax-brackets.html']) {
    assert.ok(readFileSync(join(dist, file), 'utf8').includes('href="/w4-calculator"'), `${file} links to the W-4 calculator`);
  }
}

// 13r. Amount pages cross-link hourly and yearly equivalents, the hub lists every rate,
// the US page owns the generic take-home title, and pro-rata names part-time and term-time.
{
  const hour25 = readFileSync(join(dist, '25-an-hour.html'), 'utf8');
  const year50 = readFileSync(join(dist, '50000-a-year.html'), 'utf8');
  assert.ok(hour25.includes('href="/50000-a-year"'), '25 an hour links to the nearest salary');
  assert.ok(year50.includes('href="/24-an-hour"'), '$50,000 links to the nearest hourly wage');
  assert.ok(readFileSync(join(dist, '40-an-hour.html'), 'utf8').includes('href="/45-an-hour"'), '$40 links to $45');
  assert.ok(readFileSync(join(dist, '50-an-hour.html'), 'utf8').includes('href="/45-an-hour"'), '$50 links to $45');
  assert.ok(hour25.includes('href="/pro-rata-salary-calculator"'), 'amount page links to pro-rata');
  const after = hour25.match(/<em>Up to (\$[\d,.]+) after tax<\/em>/)[1];
  assert.ok(hour25.includes(`<strong>${after}</strong>`), 'after-tax tile matches the headline');
  assert.ok(hour25.includes('>Up to, after tax</span>'), 'after-tax tile is qualified');
  const hubCell = readFileSync(join(dist, 'hourly-to-salary.html'), 'utf8');
  assert.ok(hubCell.includes('Take-home, up to') && hubCell.includes(`Up to ${after}`), 'hub column qualifies the same ceiling');
  const hub = readFileSync(join(dist, 'hourly-to-salary.html'), 'utf8');
  assert.equal((hub.match(/href="\/\d+-an-hour"/g) || []).length, 51, 'hub lists every hourly page');
  assert.equal((hub.match(/href="\/\d+-a-year"/g) || []).length, 33, 'hub lists every yearly page');
  assert.ok(readFileSync(join(dist, 'index.html'), 'utf8').includes('href="/hourly-to-salary"'), 'homepage links to the hub');
  const us = readFileSync(join(dist, 'us-take-home-pay-calculator.html'), 'utf8');
  assert.match(us, /<title>Take-Home Pay Calculator/);
  assert.ok(us.includes('<h1>Take-home pay calculator</h1>'));
  assert.ok(us.includes('href="/50000-a-year"') && us.includes('href="/30000-a-year"'), 'US salary table links to amount pages');
  const pr = readFileSync(join(dist, 'pro-rata-salary-calculator.html'), 'utf8');
  assert.match(pr, /<title>Pro Rata Salary Calculator: Part-Time &amp; Term-Time \| SalaryTrio<\/title>/);
  assert.ok(pr.includes('<h1>Pro rata and part-time salary calculator</h1>'));
  const prFaq = JSON.parse(pr.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'].find((x) => x['@type'] === 'FAQPage');
  assert.ok(prFaq && prFaq.mainEntity.length === 4, 'pro-rata FAQPage');
  assert.ok(readFileSync(join(dist, 'uk-take-home-pay-calculator.html'), 'utf8').includes('href="/pro-rata-salary-calculator"'), 'UK page links to pro-rata');
  assert.ok(readFileSync(join(dist, 'new-york-paycheck-calculator.html'), 'utf8').includes('Does this include New York City tax?'));
  assert.ok(readFileSync(join(dist, 'illinois-paycheck-calculator.html'), 'utf8').includes('Is this a Chicago salary calculator?'));
  assert.ok(readFileSync(join(dist, 'texas-paycheck-calculator.html'), 'utf8').includes('Is this an Austin paycheck calculator?'));
  assert.ok(readFileSync(join(dist, 'california-paycheck-calculator.html'), 'utf8').includes('Does this include San Francisco city tax?'));
}

// 13s. The hourly-to-salary hub is linked from pages Google already indexes, and every
// wage page is a few plain <a href> clicks from the homepage, in the sitemap, and indexable.
{
  const mainOf = (html) => html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  const hubHref = 'href="/hourly-to-salary"';
  const home = readFileSync(join(dist, 'index.html'), 'utf8');
  assert.ok(mainOf(home).includes(hubHref), 'homepage main links to the hub');
  assert.ok(home.slice(home.indexOf('<nav class="site-nav"'), home.indexOf('</nav>')).includes(hubHref), 'global nav links to the hub');
  assert.ok(home.slice(home.indexOf('<footer class="site-footer">')).includes(hubHref), 'footer links to the hub');
  assert.ok(mainOf(readFileSync(join(dist, 'us-take-home-pay-calculator.html'), 'utf8')).includes(hubHref), 'US calculator main links to the hub');
  assert.ok(mainOf(readFileSync(join(dist, 'state-paycheck-calculators.html'), 'utf8')).includes(hubHref), 'states hub main links to the hub');
  const { states: linkStates } = await import(new URL('./src/us-states.mjs', import.meta.url).href);
  for (const st of linkStates) {
    const html = readFileSync(join(dist, `${st.slug}.html`), 'utf8');
    assert.ok(mainOf(html).includes(hubHref), `${st.slug} main links to the hub`);
  }
  const linksFrom = (html) => [...html.matchAll(/<a\b[^>]*\bhref="(\/(?:[a-z0-9][a-z0-9-]*)?)(?:"|#|\?)/g)].map((m) => m[1] || '/');
  const fileFor = (path) => join(dist, path === '/' ? 'index.html' : `${path.slice(1)}.html`);
  const depth = new Map([['/', 0]]);
  const queue = ['/'];
  while (queue.length) {
    const path = queue.shift();
    const file = fileFor(path);
    if (!existsSync(file)) continue;
    const next = depth.get(path) + 1;
    if (next > 3) continue;
    for (const href of linksFrom(readFileSync(file, 'utf8'))) {
      if (!depth.has(href) && existsSync(fileFor(href))) {
        depth.set(href, next);
        queue.push(href);
      }
    }
  }
  const amountPaths = readdirSync(dist).filter((name) => /^\d+-(an-hour|a-year)\.html$/.test(name)).map((name) => `/${name.replace('.html', '')}`);
  // Every rate stays reachable; only the searched-for ones are indexable.
  const indexable = (path) => !/<meta name="robots" content="noindex, follow">/.test(readFileSync(fileFor(path), 'utf8'));
  for (const path of ['/hourly-to-salary', ...amountPaths]) {
    assert.ok(depth.has(path) && depth.get(path) <= 3, `${path} should be within 3 clicks of the homepage (got ${depth.get(path)})`);
    const html = readFileSync(fileFor(path), 'utf8');
    if (indexable(path)) {
      assert.ok(sitemap.includes(`<loc>https://salarytrio.com${path}</loc>`), `${path} missing from sitemap`);
      assert.ok(!/noindex/i.test(html), `${path} must not be noindex`);
    } else {
      assert.ok(!sitemap.includes(`<loc>https://salarytrio.com${path}</loc>`), `${path} is noindexed, so it must not be in the sitemap`);
      assert.equal((html.match(/name="robots"/g) || []).length, 1, `${path} should carry exactly one robots meta`);
    }
  }
  assert.equal(amountPaths.filter(indexable).length, 23, 'Only the searched-for rates are indexable');
  const { redirects } = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  for (const path of ['/hourly-to-salary', '/10-an-hour', '/11-an-hour', '/12-an-hour', '/13-an-hour', ...amountPaths]) {
    assert.ok(!redirects.some((r) => r.source === path), `${path} must not redirect`);
  }
  for (const file of readdirSync(dist).filter((name) => name.endsWith('.html'))) {
    for (const href of linksFrom(readFileSync(join(dist, file), 'utf8'))) {
      const target = href === '/' ? 'index.html' : href.slice(1);
      assert.ok(existsSync(join(dist, target)) || existsSync(join(dist, `${target}.html`)), `${file} links to missing ${href}`);
    }
  }
}

// 13q. 2027 paycheck changes: its 2027 columns equal what the state and province calculators show.
{
  const page = readFileSync(join(dist, '2027-paycheck-changes.html'), 'utf8');
  for (const [file, label] of [['texas-paycheck-calculator.html', 'Texas'], ['ontario-take-home-pay-calculator.html', 'Ontario']]) {
    const net = readFileSync(join(dist, file), 'utf8').match(/id="th-net">([^<]*)</)[1];
    const row = page.match(new RegExp(`>${label}</a></th><td>([^<]*)</td><td>([^<]*)</td>`));
    assert.ok(row, `2027 changes page has a ${label} row`);
    assert.equal(row[2], net, `${label} 2027 take-home on the changes page matches its calculator`);
  }
  assert.ok(!/No change has been enacted/.test(page.slice(page.indexOf('states-title'), page.indexOf('canada-title')).replace(/<p>[^<]*<\/p>/, '')), 'unchanged states are not listed as changes');
}

// 14. The chart and pay-period table must agree with the same integer Wasm
// amounts as the original calculator, including the initial server-rendered values.
{
  const units = text => BigInt(text.replace(/[,.]/g, ''));
  const result = tax('36.00', 8, 400, 0);
  assert.equal(result.status, 1);
  const base = {
    gross: 7488000n, net: units(result.net), income: units(result.income),
    social: units(result.social), precision: 2, weeks: 52,
  };
  const monthly = payBreakdown(base);
  const annual = payBreakdown({ ...base, yearly: true });
  assert.equal(monthly.gross, '6,240.00');
  assert.equal(annual.gross, '74,880.00');
  assert.equal(monthly.shares[0].cash, result.monthly);
  assert.deepEqual(annual.shares.map(s => s.cash), [result.net, result.income, result.social]);
  assert.deepEqual(monthly.shares.map(s => s.label), ['78.52%', '13.83%', '7.65%']);
  assert.deepEqual(monthly.shares.map(s => s.ratio), annual.shares.map(s => s.ratio));
  assert.ok(Math.abs(annual.shares.reduce((total, s) => total + s.ratio, 0) - 1) < 1e-12);
  const home = readFileSync(join(dist, 'index.html'), 'utf8');
  assert.ok(home.includes('id="net-preview">Net $' + result.monthly + '/mo</span>'), 'mobile take-home shortcut');
  const expected = {
    hourly: readSlot(0), daily: monthly.daily, weekly: monthly.weekly, biweekly: readSlot(3),
    semimonthly: monthly.semimonthly, monthly: result.monthly, yearly: result.net,
  };
  for (const [period, value] of Object.entries(expected)) {
    assert.ok(home.includes('id="net-' + period + '">' + value + '</span>'), period + ' initial net pay');
  }
  for (const { cash, label } of monthly.shares) {
    assert.ok(home.includes('<small>' + label + '</small>'));
    assert.ok(home.includes('>$' + cash + '</strong>'));
  }
  // A half unit rounds up. Never depend on floating point currency conversion.
  const fixed = { gross: 12006n, net: 12006n, income: 0n, social: 0n, weeks: 48 };
  assert.equal(payBreakdown({ ...fixed, precision: 0 }).gross, '1,001');
  assert.equal(payBreakdown({ ...fixed, precision: 3 }).gross, '1.001');
  assert.equal(payBreakdown({ ...fixed, precision: 3, yearly: true }).weekly, '0.250');
  assert.equal(payBreakdown({ ...fixed, precision: 3 }).daily, '0.050');
  const huge = 1234567890123456789n;
  assert.equal(payBreakdown({ ...fixed, precision: 2, gross: huge, net: huge }).gross, '1,028,806,575,102,880.66');
  const zero = payBreakdown({ ...fixed, precision: 2, gross: 0n, net: 0n });
  assert.ok(!zero.capped && zero.shares.every(s => s.label === '—' && s.ratio === 0));
  const capped = payBreakdown({ ...base, net: 0n, income: base.gross });
  assert.ok(capped.capped && capped.shares.every(s => s.label === '—' && s.ratio === 0));
}

// 15. Validate the assembled pages, where the templates, shared menu and
// calculator code actually meet. No network or browser is needed.
{
  for (const file of readdirSync(dist).filter(file => file.endsWith('.html'))) {
    const html = readFileSync(join(dist, file), 'utf8');
    for (const [, source] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      assert.doesNotThrow(() => new Function(source), file + ' inline script syntax');
    }
    const body = html.split('<body')[1].replace(/<script\b[\s\S]*?<\/script>/g, '');
    const ids = [...body.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, new Set(ids).size, file + ' duplicate element ID');
    if (file === 'embed.html') continue;
    assert.ok(ids.includes('main-navigation'), file + ' main navigation');
    if (body.includes('class="stage tool-stage"')) {
      assert.ok(ids.includes('pay-inputs') && ids.includes('pay-results'), file + ' mobile jump targets');
    }
  }
}

console.log('All tests passed (calculators, tax engine, pay breakdown, page templates and search metadata).');
