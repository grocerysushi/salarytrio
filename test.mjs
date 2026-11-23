import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = join(root, 'dist');

// 1. Verify no removed bloat files remain in src/ or dist/
assert.ok(!existsSync(join(root, 'src', 'clock-and-calendar.jpg')), 'AI clock image must be deleted from src/');
assert.ok(!existsSync(join(dist, 'clock-and-calendar.jpg')), 'AI clock image must not exist in dist/');
assert.ok(!existsSync(join(root, 'src', 'amounts.json')), 'amounts.json must be deleted');
assert.ok(!existsSync(join(root, 'src', 'pages.json')), 'pages.json must be deleted');
assert.ok(!existsSync(join(dist, '25-an-hour.html')), 'Amount pages must not exist in dist/');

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

// Progressive tax & take-home (US Federal Single + FICA + 4% state on $36/hr = $74,880/yr)
{
  const st = engine.calc_tax(write1('36.00'), 0, 2, 4000, 52, 1, 400);
  assert.equal(st, 1);
  assert.equal(readSlot(2), '58,068.88'); // Net yearly
  assert.equal(readSlot(7), '22.45');     // Effective rate %
  assert.equal(readSlot(8), '33.65');     // Marginal rate % (22% fed + 7.65% FICA + 4% state)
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

// 4. Verify the 6 functional pages and sitemap
const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
const pages = [
  ['', 'index.html'],
  ['compare-job-offers', 'compare-job-offers.html'],
  ['pay-raise-calculator', 'pay-raise-calculator.html'],
  ['overtime-calculator', 'overtime-calculator.html'],
  ['freelance-rate-calculator', 'freelance-rate-calculator.html'],
  ['work-hours-by-country', 'work-hours-by-country.html'],
];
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

console.log('All tests passed (6 clean tools + progressive tax engine + zero SEO bloat).');
