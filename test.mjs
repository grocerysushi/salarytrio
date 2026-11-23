import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = join(root, 'dist');
const { pages } = JSON.parse(readFileSync(join(root, 'src', 'pages.json'), 'utf8'));
const amounts = JSON.parse(readFileSync(join(root, 'src', 'amounts.json'), 'utf8'));

// 1. Verify license and all static/PWA/IndexNow assets
assert.ok(existsSync(join(root, 'LICENSE')), 'Missing LICENSE');
assert.ok(existsSync(join(root, 'indexnow.mjs')), 'Missing indexnow.mjs');
for (const asset of [
  'clock-and-calendar.jpg',
  'og-image.png',
  'icon-192.png',
  'icon-512.png',
  'manifest.webmanifest',
  '7f3a9c4e2b81d605a4e9f1c3b728d506.txt',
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
assert.ok(existsSync(join(dist, 'sw.js')), 'Missing dist/sw.js');

// Verify PNG dimensions
const ogPng = readFileSync(join(dist, 'og-image.png'));
assert.equal(ogPng.readUInt32BE(16), 1200);
assert.equal(ogPng.readUInt32BE(20), 630);
const icon192 = readFileSync(join(dist, 'icon-192.png'));
assert.equal(icon192.readUInt32BE(16), 192);
const icon512 = readFileSync(join(dist, 'icon-512.png'));
assert.equal(icon512.readUInt32BE(16), 512);

// Verify manifest & SW syntax
JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));
const swCode = readFileSync(join(dist, 'sw.js'), 'utf8');
assert.ok(!swCode.includes('__SALARYTRIO_'), 'Unreplaced placeholder in sw.js');
new Function(swCode);

// 2. Load compiled Wasm asynchronously from dist/index.html
const indexHtml = readFileSync(join(dist, 'index.html'), 'utf8');
assert.ok(indexHtml.includes('WebAssembly.instantiate('));
assert.ok(!indexHtml.includes('new WebAssembly.Module('));

const match = indexHtml.match(/atob\('([^']+)'\)/);
assert.ok(match, 'Missing embedded Wasm base64');
const wasmBytes = Uint8Array.from(Buffer.from(match[1], 'base64'));
const { instance } = await WebAssembly.instantiate(wasmBytes);
const engine = instance.exports;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const capacity = engine.input_capacity();
assert.equal(capacity, 64);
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

function convert(text, source = 0, precision = 2, hours100 = 4000, weeks = 52) {
  const status = engine.convert(write1(text), source, precision, hours100, weeks);
  return { status, results: readSlots(7) };
}

// 3. Core 7-period math
assert.deepEqual(convert('36.00', 0, 2, 4000, 52).results, ['36.00', '6,240.00', '74,880.00', '2,880.00', '1,440.00', '288.00', '3,120.00']);
assert.deepEqual(convert('60000', 2, 2, 4000, 52).results, ['28.85', '5,000.00', '60,000.00', '2,307.69', '1,153.85', '230.77', '2,500.00']);
assert.deepEqual(convert('20', 0, 2, 3750, 52).results, ['20.00', '3,250.00', '39,000.00', '1,500.00', '750.00', '150.00', '1,625.00']);
assert.deepEqual(convert('35', 0, 2, 3800, 52).results, ['35.00', '5,763.33', '69,160.00', '2,660.00', '1,330.00', '266.00', '2,881.67']);
assert.deepEqual(convert('22', 0, 2, 2500, 50).results, ['22.00', '2,291.67', '27,500.00', '1,100.00', '550.00', '110.00', '1,145.83']);

// 4. Adjusted time off (holidays + vacation)
{
  const st = engine.convert_adjusted(write1('36.00'), 0, 2, 4000, 52, 25);
  assert.equal(st, 1);
  assert.equal(readSlot(0), '39.83');
  assert.equal(readSlot(1), '5,640.00');
  assert.equal(readSlot(2), '67,680.00');
  assert.equal(engine.convert_adjusted(write1('36.00'), 0, 2, 4000, 52, 260), -1);
}

// 5. Pay raise Wasm math ($65,000 + 5% -> $68,250, +$3,250/yr, +5.00%)
{
  const st = engine.calc_raise(write1('65000'), 0, 2, 2, 4000, 52, 0, 500);
  assert.equal(st, 1);
  assert.equal(readSlot(5), '65,000.00');
  assert.equal(readSlot(11), '68,250.00');
  assert.equal(readSlot(17), '3,250.00');
  assert.equal(readSlot(18), '5.00');
  // Flat raise: $25/hr + $2.50/hr = $27.50/hr (+10.00%)
  const st2 = engine.calc_raise(write1('25'), write2('2.50'), 0, 2, 4000, 52, 1, 0);
  assert.equal(st2, 1);
  assert.equal(readSlot(6), '27.50');
  assert.equal(readSlot(18), '10.00');
}

// 6. Overtime Wasm math ($25/hr, 40 reg + 8 OT @ 1.5x -> $1,300/wk, $67,600/yr, $27.08 blended)
{
  const st = engine.calc_overtime(write1('25'), 2, 4000, 800, 150, 0, 52);
  assert.equal(st, 1);
  assert.deepEqual(readSlots(8), ['37.50', '1,000.00', '300.00', '1,300.00', '2,600.00', '5,633.33', '67,600.00', '27.08']);
}

// 7. Freelance rate Wasm math ($100k target + $15k expenses + 7.65% SE tax, 5 wks off, 40h, 75% util -> $86.99/hr, 1,410 hrs)
{
  const st = engine.calc_freelance(write1('100000'), write2('15000'), 2, 765, 5, 4000, 75);
  assert.equal(st, 1);
  assert.equal(readSlot(0), '86.99');
  assert.equal(readSlot(4), '122,650.00');
  assert.equal(readSlot(5), '48.08');
  assert.equal(readSlot(6), '1.81');
  assert.equal(readSlot(7), '1,410');
}

// 8. Job offer comparison Wasm math
{
  // Offer A: $85k + $5k bonus = $90k, 45h/wk, 52 wks, 15 days PTO -> 2,205 worked hrs, $40.82/hr eff
  assert.equal(engine.calc_offer(0, write1('85000'), write2('5000'), 2, 2, 4500, 52, 15), 1);
  assert.equal(readSlot(0), '90,000.00');
  assert.equal(readSlot(4), '40.82');
  assert.equal(readSlot(5), '2,205');
  // Offer B: $90k + $5k bonus = $95k, 40h/wk, 52 wks, 25 days PTO -> 1,880 worked hrs, $50.53/hr eff
  assert.equal(engine.calc_offer(1, write1('90000'), write2('5000'), 2, 2, 4000, 52, 25), 1);
  assert.equal(readSlot(0), '95,000.00');
  assert.equal(readSlot(4), '50.53');
  assert.equal(readSlot(5), '1,880');
  // Diff: B > A on both annual ($5,000.00) and effective hourly ($9.71)
  const cmp = engine.diff_offers(2);
  assert.equal(cmp & 3, 1);
  assert.equal((cmp >> 2) & 3, 1);
  assert.equal(readSlot(0), '5,000.00');
  assert.equal(readSlot(1), '9.71');
}

// 9. Comma editing, '$' removal, 0-decimal dot, rebase, u128::MAX
for (const liveInput of ['36,', '36,0', '36,00', '36,000', '1174,880.00', '1,00,000']) {
  assert.equal(convert(liveInput, 2, 2, 4000, 52).status, 1);
}
assert.equal(convert(',', 0, 2).status, -1);
assert.equal(convert('1,,000', 0, 2).status, -1);
assert.equal(convert('$50', 0, 2).status, -1);
assert.equal(convert('1000.', 0, 0).status, -1);
assert.equal(convert('3402823669209384634633746074317682114.55', 2, 2, 4000, 52).status, 1);
assert.equal(convert('3402823669209384634633746074317682114.55', 0, 2, 4000, 52).status, -1);

// 10. Verify all 44 indexable pages, sitemap, OG, manifest, JSON-LD, and Wasm/JS syntax
const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
const allSlugs = [
  ...pages.map((p) => p.slug),
  'compare-job-offers',
  'pay-raise-calculator',
  'overtime-calculator',
  'freelance-rate-calculator',
  'work-hours-by-country',
  ...amounts.hourly.map((a) => a.slug),
  ...amounts.yearly.map((a) => a.slug),
];
assert.equal(allSlugs.length, 44);

for (const slug of allSlugs) {
  const filename = slug ? `${slug}.html` : 'index.html';
  const html = readFileSync(join(dist, filename), 'utf8');
  assert.ok(!/__SALARYTRIO_[A-Z0-9_]+__/.test(html), `Unreplaced placeholder in ${filename}`);
  const canonical = slug ? `https://salarytrio.com/${slug}` : 'https://salarytrio.com/';
  assert.ok(html.includes(`<link rel="canonical" href="${canonical}">`), `Bad canonical in ${filename}`);
  assert.ok(html.includes('<link rel="manifest" href="/manifest.webmanifest">'), `Missing manifest in ${filename}`);
  assert.ok(html.includes('<meta property="og:image" content="https://salarytrio.com/og-image.png">'), `Bad og:image in ${filename}`);
  assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), `Missing ${canonical} in sitemap.xml`);
  if (slug !== 'work-hours-by-country') {
    assert.ok(html.includes('WebAssembly.instantiate('), `Expected Rust Wasm in ${filename}`);
  }
  JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  new Function(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
}

console.log(`All tests passed (${allSlugs.length} SEO pages + 5 Wasm calculators + PWA + IndexNow + LICENSE).`);
