import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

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

// Every byte that ends up in dist/ feeds the service-worker cache name, so any
// page change (not only an engine change) refreshes offline copies.
const contentHash = createHash('sha256').update(wasm);

for (const file of wasmPages) {
  const tpl = readFileSync(join(root, 'src', file), 'utf8');
  const html = tpl
    .replaceAll('__SALARYTRIO_INPUT_HELPERS__', () => inputHelpers)
    .replaceAll('__SALARYTRIO_WASM_BASE64__', () => wasmBase64)
    .replaceAll('__SALARYTRIO_CURRENCY_OPTIONS__', () => currencyOptionsHtml);
  if (/__SALARYTRIO_[A-Z0-9_]+__/.test(html)) {
    throw new Error(`Unreplaced placeholder in ${file}`);
  }
  writeFileSync(join(dist, file), html);
  contentHash.update(file).update(html);
}

const staticFiles = [
  'work-hours-by-country.html',
  'privacy.html',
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
for (const file of staticFiles) {
  contentHash.update(file).update(readFileSync(join(root, 'src', file)));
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
];
const sitemapUrls = indexableSlugs
  .map((slug) => `  <url>\n    <loc>${slug ? `${siteUrl}/${slug}` : `${siteUrl}/`}</loc>\n  </url>`)
  .join('\n');
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>\n`;
writeFileSync(join(root, 'src', 'sitemap.xml'), sitemapXml);
writeFileSync(join(dist, 'sitemap.xml'), sitemapXml);

for (const file of staticFiles) {
  copyFileSync(join(root, 'src', file), join(dist, file));
}

console.log(`Built ${indexableSlugs.length} pages + embed (${wasm.length} bytes Wasm, ${options.length} currencies).`);
