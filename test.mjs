import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = join(root, 'dist');
const { pages } = JSON.parse(readFileSync(join(root, 'src', 'pages.json'), 'utf8'));
const amounts = JSON.parse(readFileSync(join(root, 'src', 'amounts.json'), 'utf8'));

// 1. Verify all expected static assets exist in both src/ and dist/
for (const asset of [
  'clock-and-calendar.jpg',
  'og-image.png',
  'privacy.html',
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

// Verify og-image.png dimensions are 1200x630
const ogPng = readFileSync(join(dist, 'og-image.png'));
assert.equal(ogPng.readUInt32BE(16), 1200, 'og-image.png width must be 1200');
assert.equal(ogPng.readUInt32BE(20), 630, 'og-image.png height must be 630');

// 2. Load compiled Wasm asynchronously from dist/index.html
const indexHtml = readFileSync(join(dist, 'index.html'), 'utf8');
assert.ok(indexHtml.includes('WebAssembly.instantiate('), 'Expected async WebAssembly.instantiate in index.html');
assert.ok(!indexHtml.includes('new WebAssembly.Module('), 'Synchronous WebAssembly.Module should not be used in browser JS');

const match = indexHtml.match(/atob\('([^']+)'\)/);
assert.ok(match, 'Missing embedded Wasm base64');
const wasmBytes = Uint8Array.from(Buffer.from(match[1], 'base64'));
const { instance } = await WebAssembly.instantiate(wasmBytes);
const engine = instance.exports;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const capacity = engine.input_capacity();
assert.equal(capacity, 64);
const inputBuf = new Uint8Array(engine.memory.buffer, engine.input_ptr(), capacity);

function readAll() {
  const results = [];
  for (let i = 0; i < 7; i += 1) {
    results.push(decoder.decode(new Uint8Array(engine.memory.buffer, engine.result_ptr(i), engine.result_len(i))));
  }
  return results;
}

function convert(text, source = 0, precision = 2, hours100 = 4000, weeks = 52) {
  const bytes = encoder.encode(text);
  inputBuf.set(bytes);
  const status = engine.convert(bytes.length, source, precision, hours100, weeks);
  return { status, results: readAll() };
}

function convertAdjusted(text, source, precision, hours100, weeks, daysOff) {
  const bytes = encoder.encode(text);
  inputBuf.set(bytes);
  const status = engine.convert_adjusted(bytes.length, source, precision, hours100, weeks, daysOff);
  return { status, results: readAll() };
}

function rebase(text, source, fromPrecision, toPrecision, hours100 = 4000, weeks = 52) {
  const bytes = encoder.encode(text);
  inputBuf.set(bytes);
  const status = engine.rebase_currency(bytes.length, source, fromPrecision, toPrecision, hours100, weeks);
  return { status, results: readAll() };
}

// 3. Core math & 7-period breakdown checks
assert.deepEqual(convert('36.00', 0, 2, 4000, 52).results, ['36.00', '6,240.00', '74,880.00', '2,880.00', '1,440.00', '288.00', '3,120.00']);
assert.deepEqual(convert('60000', 2, 2, 4000, 52).results, ['28.85', '5,000.00', '60,000.00', '2,307.69', '1,153.85', '230.77', '2,500.00']);
assert.deepEqual(convert('20', 0, 2, 3750, 52).results, ['20.00', '3,250.00', '39,000.00', '1,500.00', '750.00', '150.00', '1,625.00']);
assert.deepEqual(convert('35', 0, 2, 3800, 52).results, ['35.00', '5,763.33', '69,160.00', '2,660.00', '1,330.00', '266.00', '2,881.67']);
assert.deepEqual(convert('22', 0, 2, 2500, 50).results, ['22.00', '2,291.67', '27,500.00', '1,100.00', '550.00', '110.00', '1,145.83']);

// 4. Holidays & vacation adjusted pay checks
{
  // $36/hr, 40h/wk, 52 wks (260 workdays), 10 holidays + 15 vacation = 25 days off -> 235 worked days
  // Adjusted unpaid yearly = 74880 * 235 / 260 = 67,680.00; monthly = 5,640.00
  // Effective hourly (if paid) = 74880 / (235 * 8) = 39.83
  const adj = convertAdjusted('36.00', 0, 2, 4000, 52, 25);
  assert.equal(adj.status, 1);
  assert.equal(adj.results[0], '39.83');
  assert.equal(adj.results[1], '5,640.00');
  assert.equal(adj.results[2], '67,680.00');
  // Out-of-range daysOff >= 260 must fail
  assert.equal(convertAdjusted('36.00', 0, 2, 4000, 52, 260).status, -1);
}

// 5. Live comma-editing bug regressions
for (const liveInput of ['36,', '36,0', '36,00', '36,000', '1174,880.00', '1,00,000']) {
  assert.equal(convert(liveInput, 2, 2, 4000, 52).status, 1, `Live comma input should succeed: ${liveInput}`);
}
assert.equal(convert('1,00,000', 2, 2, 4000, 52).results[2], '100,000.00');
assert.equal(convert('1174,880.00', 2, 2, 4000, 52).results[2], '1,174,880.00');
assert.equal(convert(',', 0, 2).status, -1);
assert.equal(convert('1,,000', 0, 2).status, -1);
assert.equal(convert(',100', 0, 2).status, -1);

// 6. Hardcoded '$' removal, 0-decimal dot rejection, rebase & u128::MAX
assert.equal(convert('$50', 0, 2).status, -1);
assert.equal(convert('1000.', 0, 0).status, -1);
assert.equal(convert('.', 0, 0).status, -1);
assert.equal(convert('.', 0, 2).status, 0);
assert.equal(convert('.5', 0, 2).results[0], '0.50');
assert.equal(rebase('36.75', 0, 2, 0).results[0], '37');
assert.equal(rebase('36.49', 0, 2, 0).results[0], '36');
assert.equal(convert('3402823669209384634633746074317682114.55', 2, 2, 4000, 52).status, 1);
assert.equal(convert('3402823669209384634633746074317682114.55', 0, 2, 4000, 52).status, -1);

// 7. Verify all 43 indexable pages, sitemap, OG image, JSON-LD, and inline JS syntax
const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
const allSlugs = [
  ...pages.map((p) => p.slug),
  'pay-raise-calculator',
  'overtime-calculator',
  'freelance-rate-calculator',
  'work-hours-by-country',
  ...amounts.hourly.map((a) => a.slug),
  ...amounts.yearly.map((a) => a.slug),
];
assert.equal(allSlugs.length, 43);

for (const slug of allSlugs) {
  const filename = slug ? `${slug}.html` : 'index.html';
  const filePath = join(dist, filename);
  assert.ok(existsSync(filePath), `Missing built page: ${filename}`);
  const html = readFileSync(filePath, 'utf8');
  assert.ok(!/__SALARYTRIO_[A-Z0-9_]+__/.test(html), `Unreplaced placeholder in ${filename}`);

  const canonical = slug ? `https://salarytrio.com/${slug}` : 'https://salarytrio.com/';
  assert.ok(html.includes(`<link rel="canonical" href="${canonical}">`), `Bad canonical in ${filename}`);
  assert.ok(html.includes(`<meta property="og:url" content="${canonical}">`), `Bad og:url in ${filename}`);
  assert.ok(html.includes('<meta property="og:image" content="https://salarytrio.com/og-image.png">'), `Bad og:image in ${filename}`);
  assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), `Missing ${canonical} in sitemap.xml`);

  const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ldMatch, `Missing JSON-LD in ${filename}`);
  JSON.parse(ldMatch[1]);

  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, `Missing script in ${filename}`);
  new Function(scriptMatch[1]);
}

// 8. Verify embed widget & vercel headers
const embedHtml = readFileSync(join(dist, 'embed.html'), 'utf8');
assert.ok(embedHtml.includes('noindex'), 'embed.html should be noindex');
assert.ok(embedHtml.includes('WebAssembly.instantiate('), 'embed.html should use async Wasm');
new Function(embedHtml.match(/<script>([\s\S]*?)<\/script>/)[1]);

const vercelCfg = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
assert.ok(vercelCfg.headers.some((h) => h.source === '/embed'), 'vercel.json must allow framing /embed');

console.log(`All tests passed (${allSlugs.length} SEO pages + embed + 404 + OG 1200x630 + Wasm adjusted pay).`);
