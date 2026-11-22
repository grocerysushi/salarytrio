import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const template = readFileSync(join(root, 'src', 'index.html'), 'utf8');
const wasmPlaceholder = '__SALARYTRIO_WASM_BASE64__';
const currencyPlaceholder = '__SALARYTRIO_CURRENCY_OPTIONS__';
for (const placeholder of [wasmPlaceholder, currencyPlaceholder]) {
  if (template.split(placeholder).length !== 2) {
    throw new Error(`Expected one ${placeholder} placeholder in the page template.`);
  }
}

const { currencies } = JSON.parse(readFileSync(join(root, 'src', 'currencies.json'), 'utf8'));
const codes = new Set();
const options = currencies.map(([code, name, precision]) => {
  if (!/^[A-Z]{3}$/.test(code) || codes.has(code) || !Number.isInteger(precision) || precision < 0 || precision > 4) {
    throw new Error(`Invalid entry in the currency catalog for ${code}.`);
  }
  codes.add(code);
  const label = name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const selected = code === 'USD' ? ' selected' : '';
  return `<option value="${code}" data-precision="${precision}"${selected}>${code} · ${label}</option>`;
});
if (!codes.has('USD')) throw new Error('The currency catalog must include USD.');

const temporary = mkdtempSync(join(tmpdir(), 'salarytrio-'));
const wasmPath = join(temporary, 'converter.wasm');
try {
  execFileSync(process.env.RUSTC || 'rustc', [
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

  const wasm = readFileSync(wasmPath);
  new WebAssembly.Module(wasm);
  const dist = join(root, 'dist');
  mkdirSync(dist, { recursive: true });
  const html = template.replace(wasmPlaceholder, wasm.toString('base64'))
    .replace(currencyPlaceholder, () => options.join('\n        '));
  writeFileSync(join(dist, 'index.html'), html);
  for (const file of ['privacy.html', 'favicon.ico', 'favicon.png', 'robots.txt', 'sitemap.xml', 'ads.txt']) {
    copyFileSync(join(root, 'src', file), join(dist, file));
  }
  console.log(`Embedded ${wasm.length} bytes of Rust WebAssembly and ${options.length} currencies.`);
} finally {
  try {
    unlinkSync(wasmPath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  rmdirSync(temporary);
}
