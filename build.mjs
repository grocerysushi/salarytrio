import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const pageTemplate = readFileSync(join(root, 'src', 'index.html'), 'utf8');
const embedTemplate = readFileSync(join(root, 'src', 'embed.html'), 'utf8');
const { currencies } = JSON.parse(readFileSync(join(root, 'src', 'currencies.json'), 'utf8'));
const { siteUrl, siteName, pages } = JSON.parse(readFileSync(join(root, 'src', 'pages.json'), 'utf8'));

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function currencySymbol(code) {
  const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: code });
  return formatter.formatToParts(0).find((part) => part.type === 'currency')?.value ?? code;
}

const currencyMap = new Map();
const normalizedCurrencies = currencies.map(([code, rawName, precision]) => {
  const name = typeof rawName === 'string' ? rawName.trim() : '';
  if (!/^[A-Z]{3}$/.test(code) || !name || currencyMap.has(code) || !Number.isInteger(precision) || precision < 0 || precision > 4) {
    throw new Error(`Invalid entry in the currency catalog for ${code}.`);
  }
  const entry = { code, name, precision, symbol: currencySymbol(code) };
  currencyMap.set(code, entry);
  return entry;
});
if (!currencyMap.has('USD')) throw new Error('The currency catalog must include USD.');

function buildCurrencyOptions(selectedCode) {
  return normalizedCurrencies
    .map(({ code, name, precision }) => {
      const selected = code === selectedCode ? ' selected' : '';
      return `<option value="${code}" data-precision="${precision}"${selected}>${code} · ${escapeHtml(name)}</option>`;
    })
    .join('\n        ');
}

function resolveRustc() {
  if (process.env.RUSTC) return process.env.RUSTC;
  const bin = process.platform === 'win32' ? 'rustc.exe' : 'rustc';
  const cargoRustc = join(homedir(), '.cargo', 'bin', bin);
  if (existsSync(cargoRustc)) return cargoRustc;
  return 'rustc';
}

function createWasmHelper(wasmBytes) {
  const instance = new WebAssembly.Instance(new WebAssembly.Module(wasmBytes));
  const engine = instance.exports;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const capacity = engine.input_capacity();
  const input = new Uint8Array(engine.memory.buffer, engine.input_ptr(), capacity);

  return function run(amountStr, source, precision, hours, weeks) {
    const encoded = encoder.encode(String(amountStr).replaceAll(',', ''));
    if (encoded.length > capacity) throw new Error(`Amount exceeds Wasm capacity: ${amountStr}`);
    input.set(encoded);
    const status = engine.convert(encoded.length, source, precision, Math.round(hours * 100), weeks);
    if (status !== 1) throw new Error(`Failed to precompute ${amountStr} (status=${status})`);
    const out = [];
    for (let period = 0; period < 7; period += 1) {
      const slice = new Uint8Array(engine.memory.buffer, engine.result_ptr(period), engine.result_len(period));
      out.push(decoder.decode(slice));
    }
    return out;
  };
}

function pageUrl(slug) {
  return slug ? `${siteUrl}/${slug}` : `${siteUrl}/`;
}

function pageHref(slug) {
  return slug ? `/${slug}` : '/';
}

function buildJsonLd(page) {
  const canonical = pageUrl(page.slug);
  const graph = [];
  if (!page.slug) {
    graph.push({
      '@type': 'WebSite',
      name: siteName,
      url: `${siteUrl}/`,
    });
  } else {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: siteName, item: `${siteUrl}/` },
        { '@type': 'ListItem', position: 2, name: page.navLabel, item: canonical },
      ],
    });
  }
  graph.push({
    '@type': 'WebApplication',
    name: page.title.replace(/\s*\|\s*SalaryTrio$/, ''),
    url: canonical,
    description: page.description,
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Any',
    isAccessibleForFree: true,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: page.currency,
    },
  });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)
    .split('\n')
    .map((line) => `    ${line}`)
    .join('\n');
}

function buildNavLinks(groupPages, currentSlug) {
  return groupPages
    .map((item) => {
      const current = item.slug === currentSlug ? ' aria-current="page"' : '';
      return `          <li><a href="${pageHref(item.slug)}"${current}>${escapeHtml(item.navLabel)}</a></li>`;
    })
    .join('\n');
}

function renderTemplate(template, replacements) {
  let output = template;
  for (const [placeholder, value] of Object.entries(replacements)) {
    if (!output.includes(placeholder)) {
      throw new Error(`Missing placeholder ${placeholder} in template.`);
    }
    output = output.replaceAll(placeholder, () => value);
  }
  const leftovers = output.match(/__SALARYTRIO_[A-Z0-9_]+__/g);
  if (leftovers) {
    throw new Error(`Unreplaced template placeholders: ${leftovers.join(', ')}`);
  }
  return output;
}

const temporary = mkdtempSync(join(tmpdir(), 'salarytrio-'));
const wasmPath = join(temporary, 'converter.wasm');
try {
  execFileSync(resolveRustc(), [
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
  const wasmBase64 = wasm.toString('base64');
  const compute = createWasmHelper(wasm);
  const dist = join(root, 'dist');
  mkdirSync(dist, { recursive: true });

  const intentPages = pages.filter((p) => p.group === 'home' || p.group === 'intent');
  const countryPages = pages.filter((p) => p.group === 'country');

  for (const page of pages) {
    const curr = currencyMap.get(page.currency);
    if (!curr) throw new Error(`Unknown currency ${page.currency} in page ${page.filename}`);
    const values = compute(page.amount, page.source, curr.precision, page.hours, page.weeks);
    const h1Html = page.h1.map((line) => `<span>${escapeHtml(line)}</span>`).join(' ');
    const guideHtml = page.guideSections
      .map((sec) => {
        const link = sec.linkHref
          ? ` <a href="${escapeHtml(sec.linkHref)}">${escapeHtml(sec.linkText)}</a>`
          : '';
        return `        <h3>${escapeHtml(sec.heading)}</h3>\n        <p>${escapeHtml(sec.body)}${link}</p>`;
      })
      .join('\n');
    const examplesHtml = page.examples
      .map((ex) => `          <div>\n            <dt>${escapeHtml(ex.q)}</dt>\n            <dd>${escapeHtml(ex.a)}</dd>\n          </div>`)
      .join('\n');
    const tableRows = page.tableAmounts
      .map((amt) => {
        const row = compute(amt, page.tableSource, curr.precision, page.hours, page.weeks);
        const sym = escapeHtml(curr.symbol);
        return `            <tr><td>${sym}${row[0]}</td><td>${sym}${row[5]}</td><td>${sym}${row[4]}</td><td>${sym}${row[3]}</td><td>${sym}${row[1]}</td><td>${sym}${row[2]}</td></tr>`;
      })
      .join('\n');
    const embedParams = new URLSearchParams({ currency: curr.code });
    embedParams.set(['hourly', 'monthly', 'yearly'][page.source], String(page.amount).replaceAll(',', ''));
    if (page.hours !== 40) embedParams.set('hours', String(page.hours));
    if (page.weeks !== 52) embedParams.set('weeks', String(page.weeks));
    const embedSnippet = escapeHtml(
      `<iframe src="${siteUrl}/embed?${embedParams.toString()}" title="SalaryTrio Salary Calculator" width="100%" height="430" style="border:0;max-width:560px;border-radius:16px" loading="lazy"></iframe>`,
    );
    const pageConfig = JSON.stringify({
      source: page.source,
      amount: values[page.source],
      hours: page.hours,
      weeks: page.weeks,
      decimalComma: Boolean(page.decimalComma),
    });

    const html = renderTemplate(pageTemplate, {
      __SALARYTRIO_TITLE__: escapeHtml(page.title),
      __SALARYTRIO_DESCRIPTION__: escapeHtml(page.description),
      __SALARYTRIO_CANONICAL__: pageUrl(page.slug),
      __SALARYTRIO_JSON_LD__: buildJsonLd(page),
      __SALARYTRIO_CURRENCY_OPTIONS__: buildCurrencyOptions(page.currency),
      __SALARYTRIO_H1__: h1Html,
      __SALARYTRIO_INTRO__: escapeHtml(page.intro),
      __SALARYTRIO_SYMBOL__: escapeHtml(curr.symbol),
      __SALARYTRIO_SOURCE_0__: page.source === 0 ? ' data-source' : '',
      __SALARYTRIO_SOURCE_1__: page.source === 1 ? ' data-source' : '',
      __SALARYTRIO_SOURCE_2__: page.source === 2 ? ' data-source' : '',
      __SALARYTRIO_DIGITS_0__: String(Math.max(2, values[0].length)),
      __SALARYTRIO_DIGITS_1__: String(Math.max(2, values[1].length)),
      __SALARYTRIO_DIGITS_2__: String(Math.max(2, values[2].length)),
      __SALARYTRIO_VAL_0__: values[0],
      __SALARYTRIO_VAL_1__: values[1],
      __SALARYTRIO_VAL_2__: values[2],
      __SALARYTRIO_VAL_3__: values[3],
      __SALARYTRIO_VAL_4__: values[4],
      __SALARYTRIO_VAL_5__: values[5],
      __SALARYTRIO_VAL_6__: values[6],
      __SALARYTRIO_HOURS__: String(page.hours),
      __SALARYTRIO_WEEKS__: String(page.weeks),
      __SALARYTRIO_SCHEDULE_OPEN__: page.scheduleOpen ? ' open' : '',
      __SALARYTRIO_GUIDE_TITLE__: escapeHtml(page.guideTitle),
      __SALARYTRIO_GUIDE_HTML__: guideHtml,
      __SALARYTRIO_EXAMPLES_TITLE__: escapeHtml(page.examplesTitle),
      __SALARYTRIO_EXAMPLES_HTML__: examplesHtml,
      __SALARYTRIO_TABLE_TITLE__: escapeHtml(page.tableTitle),
      __SALARYTRIO_TABLE_ROWS__: tableRows,
      __SALARYTRIO_INTENT_LINKS__: buildNavLinks(intentPages, page.slug),
      __SALARYTRIO_COUNTRY_LINKS__: buildNavLinks(countryPages, page.slug),
      __SALARYTRIO_EMBED_SNIPPET__: embedSnippet,
      __SALARYTRIO_PAGE_CONFIG__: pageConfig,
      __SALARYTRIO_WASM_BASE64__: wasmBase64,
    });
    writeFileSync(join(dist, page.filename), html);
  }

  const embedHtml = renderTemplate(embedTemplate, {
    __SALARYTRIO_CURRENCY_OPTIONS__: buildCurrencyOptions('USD'),
    __SALARYTRIO_WASM_BASE64__: wasmBase64,
  });
  writeFileSync(join(dist, 'embed.html'), embedHtml);

  const sitemapUrls = pages
    .map((p) => `  <url>\n    <loc>${pageUrl(p.slug)}</loc>\n  </url>`)
    .join('\n');
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>\n`;
  writeFileSync(join(root, 'src', 'sitemap.xml'), sitemapXml);
  writeFileSync(join(dist, 'sitemap.xml'), sitemapXml);

  for (const file of ['privacy.html', 'clock-and-calendar.jpg', 'favicon.ico', 'favicon.png', 'robots.txt', 'ads.txt']) {
    copyFileSync(join(root, 'src', file), join(dist, file));
  }

  console.log(`Embedded ${wasm.length} bytes of Rust WebAssembly across ${pages.length} pages + embed widget (${normalizedCurrencies.length} currencies).`);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
