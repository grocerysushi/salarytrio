import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = join(root, 'dist');
const { pages } = JSON.parse(readFileSync(join(root, 'src', 'pages.json'), 'utf8'));

// 1. Verify all expected static assets exist in both src/ and dist/
for (const asset of ['clock-and-calendar.jpg', 'privacy.html', 'favicon.ico', 'favicon.png', 'robots.txt', 'sitemap.xml', 'ads.txt']) {
  assert.ok(existsSync(join(root, 'src', asset)), `Missing src/${asset}`);
  assert.ok(existsSync(join(dist, asset)), `Missing dist/${asset}`);
}
assert.ok(existsSync(join(dist, 'embed.html')), 'Missing dist/embed.html');

// 2. Load compiled Wasm asynchronously from dist/index.html (verifies async instantiation)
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

function convert(text, source = 0, precision = 2, hours100 = 4000, weeks = 52) {
  const bytes = encoder.encode(text);
  inputBuf.set(bytes);
  const status = engine.convert(bytes.length, source, precision, hours100, weeks);
  const results = [];
  for (let i = 0; i < 7; i += 1) {
    results.push(decoder.decode(new Uint8Array(engine.memory.buffer, engine.result_ptr(i), engine.result_len(i))));
  }
  return { status, results };
}

function rebase(text, source, fromPrecision, toPrecision, hours100 = 4000, weeks = 52) {
  const bytes = encoder.encode(text);
  inputBuf.set(bytes);
  const status = engine.rebase_currency(bytes.length, source, fromPrecision, toPrecision, hours100, weeks);
  const results = [];
  for (let i = 0; i < 7; i += 1) {
    results.push(decoder.decode(new Uint8Array(engine.memory.buffer, engine.result_ptr(i), engine.result_len(i))));
  }
  return { status, results };
}

// 3. Core math & 7-period breakdown checks
{
  // $36/hr, 40h/wk, 52 wks -> monthly 6240, yearly 74880, biweekly 2880, weekly 1440, daily 288, semimonthly 3120
  const r = convert('36.00', 0, 2, 4000, 52);
  assert.equal(r.status, 1);
  assert.deepEqual(r.results, ['36.00', '6,240.00', '74,880.00', '2,880.00', '1,440.00', '288.00', '3,120.00']);
}
{
  // $60,000/yr, 40h/wk, 52 wks
  const r = convert('60000', 2, 2, 4000, 52);
  assert.equal(r.status, 1);
  assert.deepEqual(r.results, ['28.85', '5,000.00', '60,000.00', '2,307.69', '1,153.85', '230.77', '2,500.00']);
}
{
  // UK £20/hr, 37.5h/wk, 52 wks
  const r = convert('20', 0, 2, 3750, 52);
  assert.equal(r.status, 1);
  assert.deepEqual(r.results, ['20.00', '3,250.00', '39,000.00', '1,500.00', '750.00', '150.00', '1,625.00']);
}
{
  // Australia A$35/hr, 38h/wk, 52 wks
  const r = convert('35', 0, 2, 3800, 52);
  assert.equal(r.status, 1);
  assert.deepEqual(r.results, ['35.00', '5,763.33', '69,160.00', '2,660.00', '1,330.00', '266.00', '2,881.67']);
}
{
  // Part-time $22/hr, 25h/wk, 50 paid wks -> yearly 27,500, weekly 550, biweekly 1,100
  const r = convert('22', 0, 2, 2500, 50);
  assert.equal(r.status, 1);
  assert.deepEqual(r.results, ['22.00', '2,291.67', '27,500.00', '1,100.00', '550.00', '110.00', '1,145.83']);
}

// 4. Live comma-editing bug regressions
for (const liveInput of ['36,', '36,0', '36,00', '36,000', '1174,880.00', '1,00,000']) {
  const r = convert(liveInput, 2, 2, 4000, 52);
  assert.equal(r.status, 1, `Live comma input should succeed: ${liveInput}`);
}
assert.equal(convert('1,00,000', 2, 2, 4000, 52).results[2], '100,000.00');
assert.equal(convert('1174,880.00', 2, 2, 4000, 52).results[2], '1,174,880.00');
assert.equal(convert(',', 0, 2).status, -1, 'Bare comma must be rejected');
assert.equal(convert('1,,000', 0, 2).status, -1, 'Double comma must be rejected');
assert.equal(convert(',100', 0, 2).status, -1, 'Leading comma must be rejected');

// 5. Hardcoded '$' removal & 0-decimal dot rejection
assert.equal(convert('$50', 0, 2).status, -1, 'Rust must not strip $ directly; JS handles currency tokens');
assert.equal(convert('1000.', 0, 0).status, -1, '0-decimal currency must reject trailing dot');
assert.equal(convert('.', 0, 0).status, -1, '0-decimal currency must reject bare dot');
assert.equal(convert('.', 0, 2).status, 0, '2-decimal currency allows intermediate bare dot');
assert.equal(convert('.5', 0, 2).results[0], '0.50');

// 6. Rebase & u128::MAX boundary safety
assert.equal(rebase('36.75', 0, 2, 0).results[0], '37');
assert.equal(rebase('36.49', 0, 2, 0).results[0], '36');
assert.equal(convert('3402823669209384634633746074317682114.55', 2, 2, 4000, 52).status, 1);
assert.equal(convert('3402823669209384634633746074317682114.55', 0, 2, 4000, 52).status, -1);

// 7. Verify all 15 generated pages + sitemap + structured data + OG tags
const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
for (const page of pages) {
  const filePath = join(dist, page.filename);
  assert.ok(existsSync(filePath), `Missing built page: ${page.filename}`);
  const html = readFileSync(filePath, 'utf8');
  assert.ok(!/__SALARYTRIO_[A-Z0-9_]+__/.test(html), `Unreplaced placeholder in ${page.filename}`);

  const canonical = page.slug ? `https://salarytrio.com/${page.slug}` : 'https://salarytrio.com/';
  assert.ok(html.includes(`<link rel="canonical" href="${canonical}">`), `Bad canonical in ${page.filename}`);
  assert.ok(html.includes(`<meta property="og:url" content="${canonical}">`), `Bad og:url in ${page.filename}`);
  assert.ok(html.includes('<meta property="og:image" content="https://salarytrio.com/clock-and-calendar.jpg">'), `Missing og:image in ${page.filename}`);
  assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), `Missing ${canonical} in sitemap.xml`);

  const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ldMatch, `Missing JSON-LD in ${page.filename}`);
  const ld = JSON.parse(ldMatch[1]);
  assert.ok(ld['@graph'].some((node) => node['@type'] === 'WebApplication'), `Missing WebApplication schema in ${page.filename}`);
}

const embedHtml = readFileSync(join(dist, 'embed.html'), 'utf8');
assert.ok(embedHtml.includes('noindex'), 'embed.html should be noindex');
assert.ok(embedHtml.includes('WebAssembly.instantiate('), 'embed.html should use async Wasm');
assert.ok(!/__SALARYTRIO_[A-Z0-9_]+__/.test(embedHtml), 'Unreplaced placeholder in embed.html');

console.log(`All tests passed (${pages.length} SEO pages + embed widget + Rust Wasm math & edge cases).`);
