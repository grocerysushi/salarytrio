import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const pageTemplate = readFileSync(join(root, 'src', 'index.html'), 'utf8');
const embedTemplate = readFileSync(join(root, 'src', 'embed.html'), 'utf8');
const { currencies } = JSON.parse(readFileSync(join(root, 'src', 'currencies.json'), 'utf8'));
const { siteUrl, siteName, pages } = JSON.parse(readFileSync(join(root, 'src', 'pages.json'), 'utf8'));
const amountsData = JSON.parse(readFileSync(join(root, 'src', 'amounts.json'), 'utf8'));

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

function buildJsonLd(page, parentCrumb) {
  const canonical = pageUrl(page.slug);
  const graph = [];
  if (!page.slug) {
    graph.push({
      '@type': 'WebSite',
      name: siteName,
      url: `${siteUrl}/`,
    });
  } else {
    const items = [{ '@type': 'ListItem', position: 1, name: siteName, item: `${siteUrl}/` }];
    if (parentCrumb) {
      items.push({ '@type': 'ListItem', position: 2, name: parentCrumb.name, item: pageUrl(parentCrumb.slug) });
      items.push({ '@type': 'ListItem', position: 3, name: page.navLabel, item: canonical });
    } else {
      items.push({ '@type': 'ListItem', position: 2, name: page.navLabel, item: canonical });
    }
    graph.push({ '@type': 'BreadcrumbList', itemListElement: items });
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

function buildNavLinks(items, currentSlug) {
  return items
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

const STANDARD_TABLE_HEAD = [
  'Hourly', 'Daily (5d)', 'Weekly', 'Bi-weekly', 'Monthly', 'Yearly',
].map((h) => `              <th scope="col">${h}</th>`).join('\n');

const SENSITIVITY_TABLE_HEAD = [
  'Work schedule', 'Annual hours', 'Hourly', 'Bi-weekly', 'Monthly', 'Yearly',
].map((h) => `              <th scope="col">${h}</th>`).join('\n');

function buildAmountPages(compute) {
  const generated = [];
  const schedules = [
    [35, 52, '35 hrs/wk · 52 wks'],
    [37.5, 52, '37.5 hrs/wk · 52 wks'],
    [40, 52, '40 hrs/wk · 52 wks (standard)'],
    [40, 50, '40 hrs/wk · 50 paid wks'],
    [40, 48, '40 hrs/wk · 48 paid wks'],
    [45, 52, '45 hrs/wk · 52 wks'],
  ];

  // 12 hourly amount pages
  for (let i = 0; i < amountsData.hourly.length; i += 1) {
    const item = amountsData.hourly[i];
    const fmtInt = item.amount.toLocaleString('en-US');
    const base = compute(String(item.amount), 0, 2, 40, 52);
    const w50 = compute(String(item.amount), 0, 2, 40, 50);
    const h35 = compute(String(item.amount), 0, 2, 35, 52);
    const h30 = compute(String(item.amount), 0, 2, 30, 52);

    const sensitivityRows = schedules
      .map(([hrs, wks, label]) => {
        const r = compute(String(item.amount), 0, 2, hrs, wks);
        const totalHrs = (hrs * wks).toLocaleString('en-US');
        return `            <tr><td>${escapeHtml(label)}</td><td>${totalHrs} hrs</td><td>$${r[0]}</td><td>$${r[3]}</td><td>$${r[1]}</td><td>$${r[2]}</td></tr>`;
      })
      .join('\n');

    const start = Math.max(0, Math.min(i - 2, amountsData.hourly.length - 5));
    const nearby = amountsData.hourly.slice(start, start + 5);
    const nearbyRows = nearby
      .map((n) => {
        const r = compute(String(n.amount), 0, 2, 40, 52);
        const label = n.slug === item.slug
          ? `<strong>$${n.amount.toLocaleString('en-US')}/hr</strong>`
          : `<a href="/${n.slug}">$${n.amount.toLocaleString('en-US')}/hr</a>`;
        return `            <tr><td>${label}</td><td>$${r[5]}</td><td>$${r[4]}</td><td>$${r[3]}</td><td>$${r[1]}</td><td>$${r[2]}</td></tr>`;
      })
      .join('\n');

    const extraSection = `
    <section class="ref-section" aria-labelledby="nearby-title">
      <h2 id="nearby-title">Compare nearby hourly wages (40 hrs/week, 52 weeks)</h2>
      <div class="table-wrap">
        <table class="ref-table">
          <thead>
            <tr>
${STANDARD_TABLE_HEAD}
            </tr>
          </thead>
          <tbody>
${nearbyRows}
          </tbody>
        </table>
      </div>
    </section>
`;

    generated.push({
      slug: item.slug,
      filename: `${item.slug}.html`,
      group: 'amount-hourly',
      navLabel: `$${fmtInt}/hr`,
      parentCrumb: { slug: 'hourly-to-salary', name: 'Hourly to salary' },
      title: `$${fmtInt} an Hour Is How Much a Year? ($${base[2]} Gross) | SalaryTrio`,
      description: `$${fmtInt} an hour equals $${base[2]} a year, $${base[1]} a month, or $${base[3]} bi-weekly on a 40-hour week. Compare 35h, 37.5h, 40h, and unpaid time-off schedules.`,
      h1: [`$${fmtInt} an hour`, 'per year.'],
      intro: `At 40 hours/week for 52 paid weeks, $${fmtInt}/hour is $${base[2]} per year, $${base[1]} per month, or $${base[3]} bi-weekly before tax (${item.context}).`,
      currency: 'USD',
      source: 0,
      amount: `${item.amount}.00`,
      hours: 40,
      weeks: 52,
      guideTitle: `Breaking down $${fmtInt} an hour`,
      guideSections: [
        {
          heading: `Full-time yearly & monthly pay on $${fmtInt}/hr`,
          body: `Multiply $${fmtInt} × 40 hours × 52 weeks (2,080 hours) to get $${base[2]} per year. Divided by 12 months, that averages $${base[1]} per month, $${base[3]} bi-weekly, or $${base[4]} per week gross.`,
        },
        {
          heading: 'Impact of unpaid vacation or holidays',
          body: `If you take 2 unpaid weeks off (50 paid weeks = 2,000 hours), $${fmtInt}/hour brings in $${w50[2]} per year ($${w50[1]}/month). Open Adjust work schedule & time off above to enter exact holidays and vacation days.`,
        },
        {
          heading: 'Part-time & shorter workweeks',
          body: `At 35 hours/week across 52 weeks, $${fmtInt}/hour equals $${h35[2]}/year ($${h35[1]}/month). At 30 hours/week, it equals $${h30[2]}/year ($${h30[1]}/month).`,
        },
      ],
      tableTitle: `$${fmtInt} an hour across different work schedules`,
      tableHead: SENSITIVITY_TABLE_HEAD,
      tableRows: sensitivityRows,
      extraSection,
      examplesTitle: `Quick answers for $${fmtInt}/hour`,
      examples: [
        { q: `How much is $${fmtInt} an hour per month?`, a: `$${base[1]} per month gross on a 40-hour, 52-week schedule ($${base[2]} ÷ 12).` },
        { q: `How much is $${fmtInt} an hour bi-weekly?`, a: `$${base[3]} every two weeks before tax (80 hours × $${fmtInt}).` },
        { q: `How much is $${fmtInt} an hour per day?`, a: `$${base[5]} per 8-hour workday, or $${base[4]} per 40-hour workweek.` },
        { q: `What if I take 2 weeks unpaid off?`, a: `Over 50 paid weeks (2,000 hours), $${fmtInt}/hour equals $${w50[2]} per year.` },
      ],
    });
  }

  // 12 annual salary amount pages
  for (let i = 0; i < amountsData.yearly.length; i += 1) {
    const item = amountsData.yearly[i];
    const fmtInt = item.amount.toLocaleString('en-US');
    const base = compute(String(item.amount), 2, 2, 40, 52);
    const h375 = compute(String(item.amount), 2, 2, 37.5, 52);
    const h45 = compute(String(item.amount), 2, 2, 45, 52);
    const w50 = compute(String(item.amount), 2, 2, 40, 50);

    const sensitivityRows = schedules
      .map(([hrs, wks, label]) => {
        const r = compute(String(item.amount), 2, 2, hrs, wks);
        const totalHrs = (hrs * wks).toLocaleString('en-US');
        return `            <tr><td>${escapeHtml(label)}</td><td>${totalHrs} hrs</td><td>$${r[0]}</td><td>$${r[3]}</td><td>$${r[1]}</td><td>$${r[2]}</td></tr>`;
      })
      .join('\n');

    const start = Math.max(0, Math.min(i - 2, amountsData.yearly.length - 5));
    const nearby = amountsData.yearly.slice(start, start + 5);
    const nearbyRows = nearby
      .map((n) => {
        const r = compute(String(n.amount), 2, 2, 40, 52);
        const label = n.slug === item.slug
          ? `<strong>$${n.amount.toLocaleString('en-US')}/yr</strong>`
          : `<a href="/${n.slug}">$${n.amount.toLocaleString('en-US')}/yr</a>`;
        return `            <tr><td>${label}</td><td>$${r[0]}</td><td>$${r[5]}</td><td>$${r[4]}</td><td>$${r[3]}</td><td>$${r[1]}</td></tr>`;
      })
      .join('\n');

    const nearbyHead = [
      'Annual salary', 'Hourly', 'Daily (5d)', 'Weekly', 'Bi-weekly', 'Monthly',
    ].map((h) => `              <th scope="col">${h}</th>`).join('\n');

    const extraSection = `
    <section class="ref-section" aria-labelledby="nearby-title">
      <h2 id="nearby-title">Compare nearby annual salaries (40 hrs/week, 52 weeks)</h2>
      <div class="table-wrap">
        <table class="ref-table">
          <thead>
            <tr>
${nearbyHead}
            </tr>
          </thead>
          <tbody>
${nearbyRows}
          </tbody>
        </table>
      </div>
    </section>
`;

    generated.push({
      slug: item.slug,
      filename: `${item.slug}.html`,
      group: 'amount-yearly',
      navLabel: `$${Math.round(item.amount / 1000)}k/yr`,
      parentCrumb: { slug: 'salary-to-hourly', name: 'Salary to hourly' },
      title: `$${fmtInt} a Year Is How Much an Hour? ($${base[0]}/hr Gross) | SalaryTrio`,
      description: `$${fmtInt} a year equals $${base[0]} an hour, $${base[1]} a month, or $${base[3]} bi-weekly on a 40-hour week. Compare 35h, 37.5h, 40h, and 45h effective hourly rates.`,
      h1: [`$${fmtInt} a year`, 'per hour.'],
      intro: `On a standard 40-hour, 52-week schedule, $${fmtInt}/year equals $${base[0]} per hour, $${base[1]} per month, or $${base[3]} bi-weekly before tax (${item.context}).`,
      currency: 'USD',
      source: 2,
      amount: `${item.amount}.00`,
      hours: 40,
      weeks: 52,
      guideTitle: `Breaking down $${fmtInt} a year`,
      guideSections: [
        {
          heading: `Hourly, monthly & bi-weekly pay on $${fmtInt}/yr`,
          body: `Divide $${fmtInt} by 2,080 annual hours (40 hrs × 52 wks) to get $${base[0]} per hour. Split across 12 months that is $${base[1]}/month, or $${base[3]} per bi-weekly paycheck ($${base[6]} semi-monthly).`,
        },
        {
          heading: 'Effective hourly rate if you work 37.5h vs. 45h',
          body: `On a 37.5-hour contract (1,950 hours/yr), $${fmtInt} equals $${h375[0]}/hour. If a salaried role regularly takes 45 hours/week (2,340 hours/yr), your effective hourly rate drops to $${h45[0]}/hour.`,
        },
        {
          heading: 'Effective rate with paid vacation & holidays',
          body: `If $${fmtInt} includes 2 weeks of paid time off (50 worked weeks), each worked hour is worth $${w50[0]}. Use Holidays & Vacation inside Adjust work schedule & time off above to calculate your exact rate.`,
        },
      ],
      tableTitle: `$${fmtInt} a year across different work schedules`,
      tableHead: SENSITIVITY_TABLE_HEAD,
      tableRows: sensitivityRows,
      extraSection,
      examplesTitle: `Quick answers for $${fmtInt}/year`,
      examples: [
        { q: `How much is $${fmtInt} a year per month?`, a: `$${base[1]} per month gross before taxes and deductions.` },
        { q: `How much is $${fmtInt} a year bi-weekly?`, a: `$${base[3]} every two weeks (26 paychecks/year) or $${base[6]} semi-monthly (24 paychecks/year).` },
        { q: `How much is $${fmtInt} a year per week and per day?`, a: `$${base[4]} per week, or $${base[5]} per workday on a 5-day week.` },
        { q: `What if I get a 5% raise on $${fmtInt}?`, a: `Use the Pay Raise Calculator to compare 3%, 5%, and 10% increases on $${fmtInt}.` },
      ],
    });
  }

  return generated;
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

  const amountPages = buildAmountPages(compute);
  const allCalcPages = [...pages, ...amountPages];

  const intentLinksList = [
    ...pages.filter((p) => p.group === 'home' || p.group === 'intent').map((p) => ({ slug: p.slug, navLabel: p.navLabel })),
    { slug: 'compare-job-offers', navLabel: 'Compare job offers' },
    { slug: 'pay-raise-calculator', navLabel: 'Pay raise calculator' },
    { slug: 'overtime-calculator', navLabel: 'Overtime calculator' },
    { slug: 'freelance-rate-calculator', navLabel: 'Freelance rate calculator' },
    { slug: 'work-hours-by-country', navLabel: 'Work hours by country' },
  ];
  const countryLinksList = pages.filter((p) => p.group === 'country').map((p) => ({ slug: p.slug, navLabel: p.navLabel }));
  const hourlyLinksList = amountPages.filter((p) => p.group === 'amount-hourly').map((p) => ({ slug: p.slug, navLabel: p.navLabel }));
  const yearlyLinksList = amountPages.filter((p) => p.group === 'amount-yearly').map((p) => ({ slug: p.slug, navLabel: p.navLabel }));

  for (const page of allCalcPages) {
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

    const tableHead = page.tableHead || STANDARD_TABLE_HEAD;
    const tableRows = page.tableRows || page.tableAmounts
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
      __SALARYTRIO_JSON_LD__: buildJsonLd(page, page.parentCrumb),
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
      __SALARYTRIO_TABLE_HEAD__: tableHead,
      __SALARYTRIO_TABLE_ROWS__: tableRows,
      __SALARYTRIO_EXTRA_SECTION__: page.extraSection || '',
      __SALARYTRIO_INTENT_LINKS__: buildNavLinks(intentLinksList, page.slug),
      __SALARYTRIO_COUNTRY_LINKS__: buildNavLinks(countryLinksList, page.slug),
      __SALARYTRIO_HOURLY_LINKS__: buildNavLinks(hourlyLinksList, page.slug),
      __SALARYTRIO_YEARLY_LINKS__: buildNavLinks(yearlyLinksList, page.slug),
      __SALARYTRIO_EMBED_SNIPPET__: embedSnippet,
      __SALARYTRIO_PAGE_CONFIG__: pageConfig,
      __SALARYTRIO_WASM_BASE64__: wasmBase64,
    });
    writeFileSync(join(dist, page.filename), html);
  }

  // Specialty calculator pages (all powered by the same Rust Wasm engine)
  const specialtySlugs = [
    'compare-job-offers',
    'pay-raise-calculator',
    'overtime-calculator',
    'freelance-rate-calculator',
  ];
  const usdOptions = buildCurrencyOptions('USD');
  for (const slug of specialtySlugs) {
    const tpl = readFileSync(join(root, 'src', `${slug}.html`), 'utf8');
    const html = renderTemplate(tpl, {
      __SALARYTRIO_CURRENCY_OPTIONS__: usdOptions,
      __SALARYTRIO_WASM_BASE64__: wasmBase64,
    });
    writeFileSync(join(dist, `${slug}.html`), html);
  }

  // Embed widget
  const embedHtml = renderTemplate(embedTemplate, {
    __SALARYTRIO_CURRENCY_OPTIONS__: usdOptions,
    __SALARYTRIO_WASM_BASE64__: wasmBase64,
  });
  writeFileSync(join(dist, 'embed.html'), embedHtml);

  // Offline service worker with build-versioned cache key
  const buildHash = createHash('sha256')
    .update(wasm)
    .update(pageTemplate)
    .digest('hex')
    .slice(0, 10);
  const swTemplate = readFileSync(join(root, 'src', 'sw.js'), 'utf8');
  const swJs = renderTemplate(swTemplate, {
    __SALARYTRIO_BUILD_HASH__: buildHash,
  });
  writeFileSync(join(dist, 'sw.js'), swJs);

  // Sitemap (all indexable pages: 15 core/country + 24 amount + 4 specialty + 1 country hours guide = 44)
  const indexableSlugs = [
    ...pages.map((p) => p.slug),
    ...specialtySlugs,
    'work-hours-by-country',
    ...amountPages.map((p) => p.slug),
  ];
  const sitemapUrls = indexableSlugs
    .map((slug) => `  <url>\n    <loc>${pageUrl(slug)}</loc>\n  </url>`)
    .join('\n');
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>\n`;
  writeFileSync(join(root, 'src', 'sitemap.xml'), sitemapXml);
  writeFileSync(join(dist, 'sitemap.xml'), sitemapXml);

  for (const file of [
    'privacy.html',
    '404.html',
    'work-hours-by-country.html',
    'clock-and-calendar.jpg',
    'og-image.png',
    'icon-192.png',
    'icon-512.png',
    'manifest.webmanifest',
    '7f3a9c4e2b81d605a4e9f1c3b728d506.txt',
    'favicon.ico',
    'favicon.png',
    'robots.txt',
    'ads.txt',
  ]) {
    copyFileSync(join(root, 'src', file), join(dist, file));
  }

  console.log(`Embedded ${wasm.length} bytes of Rust WebAssembly across ${indexableSlugs.length} indexable pages + embed, 404 & PWA (${normalizedCurrencies.length} currencies).`);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
