// US tax tools rendered by build.mjs from src/us-tool.html: the bonus, self-employment and
// 1099-vs-W-2 calculators. The maths is in src/us-extra-tax.mjs and what each page shows is
// in src/us-tool-views.mjs; this file is each page's text, form and examples. `guide` and
// the examples receive `ctx.view(inputs)` (the same view the page script computes) so the
// worked examples quote real figures. Money inputs are BigInt cents.

const IRS_2027 = ['IRS: Tax inflation adjustments for tax year 2027 (Rev. Proc. 2026-35)', 'https://www.irs.gov/pub/irs-drop/rp-26-35.pdf'];
const IRS_2026 = ['IRS: Tax inflation adjustments for tax year 2026 (Rev. Proc. 2025-32)', 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf'];
const SSA = ['SSA: Contribution and benefit base', 'https://www.ssa.gov/oact/cola/cbb.html'];
const TOPIC_554 = ['IRS Topic 554: Self-employment tax', 'https://www.irs.gov/taxtopics/tc554'];
const SCHEDULE_SE = ['IRS: Instructions for Schedule SE (2026)', 'https://www.irs.gov/instructions/i1040sse'];
const FORM_8995 = ['IRS: Instructions for Form 8995 (qualified business income deduction)', 'https://www.irs.gov/instructions/i8995'];
const ESTIMATED = ['IRS: Estimated taxes', 'https://www.irs.gov/businesses/small-businesses-self-employed/estimated-taxes'];
const D = (dollars) => BigInt(dollars) * 100n;

const field = (id, label, value, hint = '', wide = false) => `          <label class="field${wide ? ' wide' : ''}">${label}
            <input id="${id}" type="text" inputmode="decimal" value="${value}" autocomplete="off">${hint ? `\n            <small>${hint}</small>` : ''}
          </label>`;
const check = (id, label, checked) => `          <label class="field check"><input id="${id}" type="checkbox"${checked ? ' checked' : ''}> ${label}</label>`;
const row = (label, id, cls = '') => `            <tr${cls ? ` class="${cls}"` : ''}><th scope="row">${label}</th><td id="${id}">__V_${id}__</td></tr>`;

export const usTools = [
  {
    slug: 'bonus-tax-calculator',
    name: 'Bonus tax calculator',
    menuNote: '22% withholding vs real tax',
    title: 'Bonus Tax Calculator 2027: What Your Bonus Check Pays',
    description: 'See what a bonus check pays after the 22% federal withholding, Social Security and Medicare, and what the bonus really adds to your tax for 2027 or 2026.',
    h1: 'Bonus tax calculator',
    intro: 'Enter a bonus and your salary to see the check you’ll get after the flat 22% federal withholding, and how that compares with the tax the bonus really adds for the year.',
    formTitle: 'Your bonus',
    fields: (states) => [
      field('b-amount', 'Bonus (USD)', '5000'),
      field('b-salary', 'Yearly salary (USD)', '75000', 'Used for what the bonus adds to your tax.'),
      `          <label class="field wide">State
            <select id="b-state-pick" autocomplete="off">
              <option value="">Leave out state tax</option>
${states.map((s) => `              <option value="${s.abbr}">${s.name}</option>`).join('\n')}
            </select>
          </label>`,
    ].join('\n'),
    defaults: { bonus: D(5000), salary: D(75000), stateRule: null },
    view: 'bonusView',
    results: `        <div class="hero-out" aria-live="polite">
          <div>
            <div class="lbl">Bonus check</div>
            <div class="sub" id="b-check-sub">__V_b-check-sub__</div>
          </div>
          <div class="val" id="b-check">__V_b-check__</div>
        </div>
        <table class="breakdown" aria-label="Withheld from the bonus check">
          <tbody>
${row('Bonus', 'b-gross')}
${row('Federal withholding (22% flat)', 'b-flat')}
${row('Social Security (6.2%)', 'b-ss')}
${row('Medicare (1.45%)', 'b-medicare')}
          </tbody>
        </table>
        <table class="breakdown" aria-label="What the bonus really costs in tax">
          <tbody>
${row('Federal tax the bonus really adds', 'b-owed')}
            <tr><th scope="row">As a share of the bonus</th><td id="b-owed-rate">__V_b-owed-rate__</td></tr>
${row('State tax and payroll on the bonus', 'b-state')}
            <tr><th scope="row" id="b-diff-label">__V_b-diff-label__</th><td id="b-diff">__V_b-diff__</td></tr>
${row('Bonus kept after all taxes', 'b-kept', 'net')}
          </tbody>
        </table>`,
    script: `    const TOOL_VIEW = (inputs, incomeTax) => bonusView(inputs, incomeTax);
    function readInputs() {
      const bonus = readCents(out('b-amount'), { allowZero: false });
      const salary = readCents(out('b-salary'));
      if (bonus === null) return 'Enter the bonus, such as 5000.';
      if (salary === null) return 'Enter your yearly salary, or 0.';
      const abbr = out('b-state-pick').value;
      return { bonus, salary, stateRule: abbr ? TOOL.states[abbr][yearEl.value] : null };
    }`,
    guide: ({ view }) => {
      const v = view({ bonus: D(5000), salary: D(75000), stateRule: null, year: '2027' });
      const big = view({ bonus: D(20000), salary: D(150000), stateRule: null, year: '2027' });
      return `
      <h2>How bonus tax works</h2>
      <p>A bonus is taxed as ordinary income, the same as your salary. What makes it look heavily taxed is withholding: most employers use the flat-rate method for bonuses and other supplemental wages, taking 22% for federal income tax (37% on any part of your bonuses above $1 million in a year), plus Social Security and Medicare.</p>
      <p>The 22% is only a prepayment. When you file, the bonus is added to your other income and taxed at your real bracket. If your top bracket is 12%, the 22% was too much and the difference comes back as a refund; at 24% or above, you owe a little more.</p>
      <h3>Worked example, 2027</h3>
      <p>On a $5,000 bonus, the employer withholds ${v['b-flat']} of federal tax, ${v['b-ss']} of Social Security and ${v['b-medicare']} of Medicare, so the check is ${v['b-check']} before any state tax. With a $75,000 salary the bonus falls in the 22% bracket, so it adds ${v['b-owed']} to the year’s federal tax: the withholding is right.</p>
      <p>On a $20,000 bonus with a $150,000 salary the bonus is taxed at 24%, so it adds ${big['b-owed']} while ${big['b-flat']} was withheld: about ${big['b-diff']} more is due when you file.</p>
      <h3>Social Security and Medicare</h3>
      <p>Social Security takes 6.2% until your pay for the year reaches the wage base ($192,300 in 2027, $184,500 in 2026), so a bonus on a high salary may owe none. Medicare takes 1.45% of everything, plus 0.9% on pay above $200,000.</p>
      <h3>State tax</h3>
      <p>Pick a state to add the state income tax and payroll contributions the bonus really adds, using the same rules as the <a href="/state-paycheck-calculators">state paycheck calculators</a>. Many states also withhold bonuses at their own flat rate, so the check itself may show a different state figure.</p>`;
    },
    leavesOut: [
      'The aggregate withholding method, where the employer adds the bonus to a regular paycheck and withholds as if you earned that much every period.',
      'Pre-tax deductions taken from the bonus, such as 401(k) contributions.',
      'Filing statuses other than single, other income and tax credits.',
      'State flat withholding rates for bonuses; the state figure is the tax the bonus really adds for the year.',
    ],
    sources: [
      ['IRS Publication 15 (2026): supplemental wages, 22% and 37% rates', 'https://www.irs.gov/publications/p15'],
      IRS_2027, IRS_2026, SSA,
    ],
    related: [
      ['/us-take-home-pay-calculator', 'US take-home pay calculator'],
      ['/state-paycheck-calculators', 'State paycheck calculators'],
      ['/pay-raise-calculator', 'Pay raise calculator'],
      ['/overtime-calculator', 'Overtime calculator'],
    ],
    examples: ({ view }) => {
      const amounts = [1000, 2500, 5000, 10000, 15000, 20000, 30000, 50000];
      return {
        title: 'Bonus checks on a $75,000 salary, 2027',
        lede: 'What the check pays after the flat 22% withholding and FICA, and the federal tax each bonus really adds for a single filer earning $75,000. No state tax.',
        head: ['Bonus', 'Federal withholding', 'Bonus check', 'Tax it really adds', 'Kept after tax'],
        rows: amounts.map((a) => {
          const v = view({ bonus: D(a), salary: D(75000), stateRule: null, year: '2027' });
          return [`$${a.toLocaleString('en-US')}`, v['b-flat'], v['b-check'], v['b-owed'], v['b-kept']];
        }),
      };
    },
  },
  {
    slug: 'self-employment-tax-calculator',
    name: 'Self-employment tax calculator',
    menuNote: '1099 tax and quarterly estimates',
    title: 'Self-Employment Tax Calculator 2027 (1099 Taxes)',
    description: 'Work out self-employment tax, federal income tax, the QBI deduction and quarterly estimated payments on 1099 or freelance income for 2027 or 2026.',
    h1: 'Self-employment tax calculator',
    intro: 'Enter your net profit from freelance, gig or 1099 work to see Social Security and Medicare (self-employment tax), federal income tax and what you keep, with the quarterly payment to set aside.',
    formTitle: 'Your business income',
    fields: () => [
      field('se-profit', 'Net profit (USD)', '80000', 'Income from the work minus business expenses (Schedule C).'),
      field('se-wages', 'W-2 wages from a job (USD)', '0'),
      check('se-qbi-on', 'Claim the 20% qualified business income deduction', true),
      check('se-sstb', 'Service business (consulting, health, law, accounting, finance, performing arts)', false),
    ].join('\n'),
    defaults: { profit: D(80000), wages: 0n, sstb: false, qbi: true },
    view: 'selfEmployedView',
    results: `        <div class="hero-out" aria-live="polite">
          <div>
            <div class="lbl">Take-home after federal tax</div>
            <div class="sub" id="se-net-month">__V_se-net-month__</div>
          </div>
          <div class="val" id="se-net">__V_se-net__</div>
        </div>
        <table class="breakdown" aria-label="Federal tax on self-employment income">
          <tbody>
${row('Social Security (12.4%)', 'se-ss')}
${row('Medicare (2.9%, plus 0.9% over $200,000)', 'se-medicare')}
${row('Self-employment tax', 'se-tax')}
${row('Deduction for half of SE tax', 'se-half')}
${row('Qualified business income deduction', 'se-qbi')}
${row('Taxable income', 'se-taxable')}
${row('Federal income tax', 'se-income')}
${row('Social Security and Medicare on W-2 wages', 'se-wage-fica')}
${row('Total federal tax', 'se-total', 'net')}
          </tbody>
        </table>
        <p class="rates"><span id="se-eff">__V_se-eff__</span><span id="se-quarterly">__V_se-quarterly__</span></p>`,
    script: `    const TOOL_VIEW = (inputs, incomeTax) => selfEmployedView(inputs, incomeTax);
    function readInputs() {
      const profit = readCents(out('se-profit'));
      const wages = readCents(out('se-wages'));
      if (profit === null) return 'Enter your net profit, such as 80000.';
      if (wages === null) return 'Enter W-2 wages, or 0.';
      return { profit, wages, qbi: out('se-qbi-on').checked, sstb: out('se-sstb').checked };
    }`,
    guide: ({ view }) => {
      const v = view({ profit: D(80000), wages: 0n, sstb: false, qbi: true, year: '2027' });
      return `
      <h2>How self-employment tax is worked out</h2>
      <p>When you work for yourself nobody withholds tax, and you pay both halves of Social Security and Medicare. Self-employment tax is 15.3% (12.4% Social Security and 2.9% Medicare) of 92.35% of your net profit. The 92.35% stands in for the employer’s half that an employee never sees. Social Security stops at the wage base ($192,300 in 2027, $184,500 in 2026), counting any W-2 wages first. Medicare has no cap, and an extra 0.9% applies above $200,000. Below $400 of net earnings there is no self-employment tax.</p>
      <h3>Income tax</h3>
      <p>Half of the self-employment tax is deducted before income tax, then the standard deduction ($16,600 for 2027, $16,100 for 2026). Most sole proprietors can also deduct 20% of their qualified business income. For a single filer that deduction is phased out between $208,300 and $283,300 of taxable income in 2027 ($201,750 to $276,750 in 2026) when you have no employees or business property; for a service business it falls faster and reaches zero at the top of the range. What is left is taxed in the normal federal brackets.</p>
      <h3>Worked example, 2027</h3>
      <p>On $80,000 of net profit, self-employment tax is ${v['se-tax']}. Half of it, ${v['se-half']}, comes off income, then the standard deduction and a ${v['se-qbi']} qualified business income deduction leave ${v['se-taxable']} taxable, so federal income tax is ${v['se-income']}. Total federal tax is ${v['se-total']}, leaving ${v['se-net']}.</p>
      <h3>Quarterly estimated tax</h3>
      <p>Because nothing is withheld, the IRS expects estimated payments in April, June, September and January. The quarterly figure is a quarter of this year’s federal tax on the business; paying at least 100% of last year’s tax in four equal parts (110% if last year’s income was over $150,000) also avoids the underpayment penalty.</p>`;
    },
    leavesOut: [
      'State income tax, which most states charge on the same profit.',
      'The self-employed health insurance deduction and retirement contributions (SEP-IRA, solo 401(k)), which lower income tax but not self-employment tax.',
      'Business property and employees, which change the qualified business income deduction above the threshold.',
      'Filing statuses other than single, other income and tax credits.',
    ],
    sources: [TOPIC_554, SCHEDULE_SE, FORM_8995, ESTIMATED, IRS_2027, IRS_2026, SSA],
    related: [
      ['/1099-vs-w2-calculator', '1099 vs W-2 calculator'],
      ['/freelance-rate-calculator', 'Freelance rate calculator'],
      ['/us-take-home-pay-calculator', 'US take-home pay calculator'],
      ['/bonus-tax-calculator', 'Bonus tax calculator'],
    ],
    examples: ({ view }) => {
      const amounts = [20000, 30000, 40000, 50000, 60000, 75000, 100000, 125000, 150000, 200000, 250000];
      return {
        title: 'Self-employment tax on common profits, 2027',
        lede: 'Net profit for a single filer with no other income, with the standard deduction and the 20% qualified business income deduction for a non-service business. Federal only.',
        head: ['Net profit', 'Self-employment tax', 'Income tax', 'Take-home', 'Quarterly payment'],
        rows: amounts.map((a) => {
          const v = view({ profit: D(a), wages: 0n, sstb: false, qbi: true, year: '2027' });
          return [`$${a.toLocaleString('en-US')}`, v['se-tax'], v['se-income'], v['se-net'], v['se-quarterly'].replace('Quarterly estimate ', '')];
        }),
      };
    },
  },
  {
    slug: '1099-vs-w2-calculator',
    name: '1099 vs W-2 calculator',
    menuNote: 'Contractor rate vs salary',
    title: '1099 vs W-2 Calculator 2027: Contractor Pay vs Salary',
    description: 'Compare a 1099 contractor offer with a W-2 salary after self-employment tax, income tax and benefits, and find the 1099 rate that breaks even, for 2027 or 2026.',
    h1: '1099 vs W-2 calculator',
    intro: 'Compare a contract offer with a salaried job. Contractors pay both halves of Social Security and Medicare and buy their own benefits, so the same number is worth less on a 1099.',
    formTitle: 'The two offers',
    fields: () => [
      field('c-salary', 'W-2 salary (USD)', '75000'),
      field('c-benefits', 'W-2 benefits per year (USD)', '10000', 'What the employer pays toward health insurance, 401(k) match and the like.'),
      field('c-1099', '1099 income per year (USD)', '90000'),
      field('c-expenses', 'Business expenses (USD)', '2000'),
      `          <label class="field">Billable hours per year
            <input id="c-hours" type="number" step="1" min="1" max="8760" value="2080">
          </label>`,
      check('c-sstb', 'Service business (consulting, health, law, accounting, finance)', false),
    ].join('\n'),
    defaults: { salary: D(75000), benefits: D(10000), gross1099: D(90000), expenses: D(2000), hours: 2080, sstb: false },
    view: 'contractorView',
    results: `        <div class="hero-out" aria-live="polite">
          <div>
            <div class="lbl" id="c-verdict">__V_c-verdict__</div>
            <div class="sub" id="c-even-hour">__V_c-even-hour__</div>
          </div>
          <div class="val" id="c-even">__V_c-even__</div>
        </div>
        <p class="rates"><span>Break-even 1099 income (the large figure) matches the W-2 take-home plus benefits.</span></p>
        <div class="compare">
          <div>
            <h3>W-2 job</h3>
            <table class="breakdown" aria-label="W-2 job">
              <tbody>
${row('Salary', 'w2-gross')}
${row('Federal income tax', 'w2-tax')}
${row('Social Security and Medicare', 'w2-fica')}
${row('Take-home', 'w2-net')}
${row('Benefits', 'w2-benefits')}
${row('Total value', 'w2-value', 'net')}
              </tbody>
            </table>
          </div>
          <div>
            <h3>1099 contract</h3>
            <table class="breakdown" aria-label="1099 contract">
              <tbody>
${row('Income', 'c-gross')}
${row('Business expenses', 'c-expenses-out')}
${row('Self-employment tax', 'c-se')}
${row('Federal income tax', 'c-tax')}
${row('Take-home', 'c-net')}
${row('Total value', 'c-value', 'net')}
              </tbody>
            </table>
          </div>
        </div>`,
    script: `    const TOOL_VIEW = (inputs, incomeTax) => contractorView(inputs, incomeTax);
    function readInputs() {
      const salary = readCents(out('c-salary'));
      const benefits = readCents(out('c-benefits'));
      const gross1099 = readCents(out('c-1099'));
      const expenses = readCents(out('c-expenses'));
      const hours = readNumber(out('c-hours'), { min: 1, max: 8760, integer: true });
      if (salary === null) return 'Enter the W-2 salary.';
      if (benefits === null) return 'Enter the benefits value, or 0.';
      if (gross1099 === null) return 'Enter the 1099 income.';
      if (expenses === null || expenses > gross1099) return 'Enter business expenses no larger than the 1099 income.';
      if (hours === null) return 'Enter billable hours between 1 and 8,760.';
      return { salary, benefits, gross1099, expenses, hours, sstb: out('c-sstb').checked };
    }`,
    guide: ({ view }) => {
      const v = view({ salary: D(75000), benefits: D(10000), gross1099: D(90000), expenses: D(2000), hours: 2080, sstb: false, year: '2027' });
      const bare = view({ salary: D(75000), benefits: 0n, gross1099: D(75000), expenses: 0n, hours: 2080, sstb: false, year: '2027' });
      return `
      <h2>Why a 1099 offer needs to be higher</h2>
      <p>An employee pays 7.65% Social Security and Medicare and the employer pays the other 7.65%. A contractor pays both, as self-employment tax of about 15.3% on 92.35% of profit. Contractors also lose employer benefits: health insurance contributions, a 401(k) match, paid holidays and unemployment cover. Against that, half of self-employment tax and business expenses are deductible, and most contractors get a 20% qualified business income deduction.</p>
      <h3>Worked example, 2027</h3>
      <p>A $75,000 W-2 salary takes home ${v['w2-net']} after federal tax, and with $10,000 of benefits is worth ${v['w2-value']}. A $90,000 contract with $2,000 of expenses takes home ${v['c-net']} after ${v['c-se']} of self-employment tax and ${v['c-tax']} of income tax. To match the salary and benefits, the contract has to pay ${v['c-even']} a year, ${v['c-even-hour']}.</p>
      <p>Even with no benefits at all, a $75,000 contract keeps less than a $75,000 salary: ${bare['c-net']} against ${bare['w2-net']}.</p>
      <h3>Is it a 1099 or a W-2 job?</h3>
      <p>The label is not up to the employer. The IRS looks at behavioural control, financial control and the relationship; a worker the company directs like an employee is an employee. The <a href="/self-employment-tax-calculator">self-employment tax calculator</a> shows the contractor side in detail.</p>`;
    },
    leavesOut: [
      'State income tax, which applies to both but can differ in how it treats self-employment income.',
      'Retirement plan differences: a solo 401(k) or SEP-IRA can shelter more than an employee 401(k).',
      'Unpaid time between contracts; billable hours are often fewer than 2,080.',
      'Filing statuses other than single, other income and tax credits.',
    ],
    sources: [
      ['IRS: Independent contractor (self-employed) or employee?', 'https://www.irs.gov/businesses/small-businesses-self-employed/independent-contractor-self-employed-or-employee'],
      TOPIC_554, SCHEDULE_SE, FORM_8995, IRS_2027, IRS_2026, SSA,
    ],
    related: [
      ['/self-employment-tax-calculator', 'Self-employment tax calculator'],
      ['/freelance-rate-calculator', 'Freelance rate calculator'],
      ['/compare-job-offers', 'Compare job offers'],
      ['/us-take-home-pay-calculator', 'US take-home pay calculator'],
    ],
    examples: ({ view }) => {
      const salaries = [40000, 50000, 60000, 75000, 90000, 100000, 125000, 150000, 200000];
      return {
        title: 'The 1099 income that matches a W-2 salary, 2027',
        lede: 'For a single filer with no business expenses and no other income, federal tax only. With benefits, the contract also has to replace what the employer paid for them.',
        head: ['W-2 salary', 'W-2 take-home', '1099 to match, no benefits', 'Per hour (2,080 hours)', '1099 to match, $10,000 benefits'],
        rows: salaries.map((s) => {
          const bare = view({ salary: D(s), benefits: 0n, gross1099: D(s), expenses: 0n, hours: 2080, sstb: false, year: '2027' });
          const withBenefits = view({ salary: D(s), benefits: D(10000), gross1099: D(s), expenses: 0n, hours: 2080, sstb: false, year: '2027' });
          return [`$${s.toLocaleString('en-US')}`, bare['w2-net'], bare['c-even'], bare['c-even-hour'].split(' an hour')[0], withBenefits['c-even']];
        }),
      };
    },
  },
  {
    slug: 'pro-rata-salary-calculator',
    name: 'Pro-rata salary calculator',
    menuNote: 'Part-time pay and holiday',
    noTaxYear: true,
    chip: 'UK holiday rules',
    currency: { code: 'GBP', symbol: '£' },
    title: 'Pro Rata Salary Calculator: Part-Time & Term-Time',
    description: 'Pro rata salary calculator for part-time and term-time hours: yearly, monthly and weekly pay, the hourly rate, and statutory holiday.',
    h1: 'Pro rata and part-time salary calculator',
    intro: 'Work out a pro rata salary from the full-time pay and the hours you work, including a term-time week count, and see the monthly pay, hourly rate and statutory holiday.',
    faqTitle: 'Pro rata and part-time pay',
    faq: ({ view }) => {
      const v = view({ salary: D(30000), ftHours: 3750n, ptHours: 2250n, days: 300n, weeks: 5200n });
      const term = view({ salary: D(24000), ftHours: 3700n, ptHours: 3000n, days: 500n, weeks: 4500n });
      return [
        ['How do you work out a pro rata salary?',
          `Multiply the full-time salary by your hours, divide by the full-time hours, then scale by paid weeks over 52. A £30,000 salary at 22.5 hours of a 37.5-hour week, paid all year, comes to ${v['pr-pay']} (${v['pr-share']}), ${v['pr-month']} a month and ${v['pr-hourly']} an hour.`],
        ['What is the part-time salary on a £30,000 job?',
          `At 22.5 hours against a 37.5-hour full-time week, worked all year, the part-time salary is ${v['pr-pay']} a year, or ${v['pr-week']} a week.`],
        ['How does a term-time pro rata salary work?',
          `Use the weeks the employer pays, not 52. A £24,000 full-time role at 30 hours of a 37-hour week, paid for 45 weeks, comes to ${term['pr-pay']} a year.`],
        ['How much paid holiday does part-time work get?',
          `The calculator uses 5.6 weeks of statutory holiday, capped at 28 days. Three days a week on the £30,000 example is ${v['pr-holiday']}.`],
      ];
    },
    formTitle: 'The job',
    fields: () => [
      field('pr-salary', 'Full-time salary (£)', '30000', 'The salary advertised for full-time hours, sometimes shown as “FTE”.'),
      `          <label class="field">Full-time hours per week
            <input id="pr-ft" type="number" step="any" min="1" max="100" value="37.5">
          </label>`,
      `          <label class="field">Your hours per week
            <input id="pr-pt" type="number" step="any" min="0.5" max="100" value="22.5">
          </label>`,
      `          <label class="field">Days you work per week
            <input id="pr-days" type="number" step="any" min="0.5" max="7" value="3">
          </label>`,
      `          <label class="field wide">Paid weeks per year
            <input id="pr-weeks" type="number" step="any" min="1" max="52" value="52">
            <small>Leave at 52 for a year-round job. For term-time pay, use the weeks your employer pays, usually the weeks worked plus holiday weeks (often 43 to 46).</small>
          </label>`,
    ].join('\n'),
    defaults: { salary: D(30000), ftHours: 3750n, ptHours: 2250n, days: 300n, weeks: 5200n },
    view: 'proRataView',
    results: `        <div class="hero-out" aria-live="polite">
          <div>
            <div class="lbl">Pro-rata salary</div>
            <div class="sub" id="pr-share">__V_pr-share__</div>
          </div>
          <div class="val" id="pr-pay">__V_pr-pay__</div>
        </div>
        <table class="breakdown" aria-label="Pro-rata pay">
          <tbody>
${row('Per month', 'pr-month')}
${row('Per week (over the year)', 'pr-week')}
${row('Hourly rate', 'pr-hourly')}
${row('Statutory holiday a year', 'pr-holiday', 'net')}
          </tbody>
        </table>`,
    script: `    const TOOL_VIEW = (inputs) => proRataView(inputs);
    const hundredths = (value) => BigInt(Math.round(value * 100));
    function readInputs() {
      const salary = readCents(out('pr-salary'), { allowZero: false });
      const ft = readNumber(out('pr-ft'), { min: 1, max: 100 });
      const pt = readNumber(out('pr-pt'), { min: 0.5, max: 100 });
      const days = readNumber(out('pr-days'), { min: 0.5, max: 7 });
      const weeks = readNumber(out('pr-weeks'), { min: 1, max: 52 });
      if (salary === null) return 'Enter the full-time salary, such as 30000.';
      if (ft === null || pt === null) return 'Enter the full-time hours and your hours.';
      if (days === null) return 'Enter the days you work, from 0.5 to 7.';
      if (weeks === null) return 'Enter paid weeks between 1 and 52.';
      return { salary, ftHours: hundredths(ft), ptHours: hundredths(pt), days: hundredths(days), weeks: hundredths(weeks) };
    }`,
    guide: ({ view }) => {
      const v = view({ salary: D(30000), ftHours: 3750n, ptHours: 2250n, days: 300n, weeks: 5200n });
      const term = view({ salary: D(24000), ftHours: 3700n, ptHours: 3000n, days: 500n, weeks: 4500n });
      return `
      <h2>How pro-rata pay is worked out</h2>
      <p>“Pro rata” means in proportion. A part-time job advertised at a full-time salary pays that salary multiplied by your hours divided by the full-time hours. The hourly rate stays the same; only the hours change.</p>
      <p><strong>Pro-rata salary = full-time salary × your hours ÷ full-time hours × paid weeks ÷ 52</strong></p>
      <h3>Worked example</h3>
      <p>A £30,000 job with a 37.5-hour week, worked for 22.5 hours over 3 days, pays ${v['pr-pay']} a year (${v['pr-share']}): ${v['pr-month']} a month at the same hourly rate of ${v['pr-hourly']}.</p>
      <h3>Term-time contracts</h3>
      <p>School and college roles are often paid for part of the year, spread over 12 monthly payments. Employers use different week counts, so check the number of paid weeks in your contract. A £24,000 full-time role on 30 of 37 hours, paid for 45 weeks, comes to ${term['pr-pay']} a year.</p>
      <h3>Holiday entitlement</h3>
      <p>Almost every worker in Great Britain is entitled to 5.6 weeks of paid holiday a year. For someone working a fixed number of days, that is 5.6 times the days worked each week, capped at 28 days, and bank holidays can count towards it. Working 3 days a week gives ${v['pr-holiday']}.</p>`;
    },
    leavesOut: [
      'Income tax, National Insurance and pension contributions: see the UK take-home pay calculator for what the pro-rata salary leaves you.',
      'Holiday for irregular-hours and part-year workers, which is worked out as 12.07% of hours worked in each pay period.',
      'Contractual holiday above the statutory minimum.',
    ],
    sources: [
      ['GOV.UK: Holiday entitlement', 'https://www.gov.uk/holiday-entitlement-rights'],
      ['GOV.UK: Calculate holiday entitlement', 'https://www.gov.uk/calculate-your-holiday-entitlement'],
      ['GOV.UK: Part-time workers’ rights', 'https://www.gov.uk/part-time-worker-rights'],
    ],
    related: [
      ['/uk-take-home-pay-calculator', 'UK take-home pay calculator'],
      ['/', 'Salary converter (hourly, monthly, yearly)'],
      ['/pay-raise-calculator', 'Pay raise calculator'],
      ['/compare-job-offers', 'Compare job offers'],
    ],
    examples: ({ view }) => {
      const hours = [7.5, 15, 16, 18.75, 20, 22.5, 24, 25, 30, 32];
      return {
        title: 'Pro-rata pay on a £30,000 full-time salary',
        lede: 'Against a 37.5-hour full-time week, paid all year. Every £10,000 of full-time salary scales the same way.',
        head: ['Hours a week', 'Share of full time', 'Pro-rata salary', 'Per month', 'Per week'],
        rows: hours.map((h) => {
          const days = BigInt(Math.min(5, Math.ceil(h / 7.5)) * 100);
          const v = view({ salary: D(30000), ftHours: 3750n, ptHours: BigInt(Math.round(h * 100)), days, weeks: 5200n });
          return [`${h} hours`, v['pr-share'].replace(' of full-time pay', ''), v['pr-pay'], v['pr-month'], v['pr-week']];
        }),
      };
    },
  },
  {
    slug: 'tax-refund-calculator',
    name: 'Tax refund calculator',
    menuNote: '2026 return, filed in 2027',
    noTaxYear: true,
    chip: 'Tax year 2026, filed in 2027',
    title: 'Tax Refund Calculator 2026 (Filed in 2027)',
    description: 'Estimate your 2026 federal tax refund: wages and withholding, the child tax credit, earned income credit and the new tips, overtime and senior deductions.',
    h1: 'Tax refund calculator',
    intro: 'Enter the numbers from your W-2 to estimate the refund (or the amount you owe) on the 2026 federal return you file in early 2027, with the child tax credit, earned income credit and the new deductions for tips, overtime and seniors.',
    formTitle: 'Your 2026 return',
    fields: () => [
      `          <label class="field">Filing status
            <select id="rf-status" autocomplete="off">
              <option value="single" selected>Single</option>
              <option value="joint">Married filing jointly</option>
              <option value="head">Head of household</option>
              <option value="separate">Married filing separately</option>
            </select>
          </label>`,
      field('rf-wages', 'Wages (W-2 box 1, $)', '60000', 'Add up box 1 of every W-2; for a joint return, both spouses.'),
      field('rf-withheld', 'Federal tax withheld (box 2, $)', '5500'),
      `          <label class="field">Children under 17
            <input id="rf-children" type="number" step="1" min="0" max="15" value="0">
          </label>`,
      `          <label class="field">Other dependents
            <input id="rf-others" type="number" step="1" min="0" max="15" value="0">
            <small>Such as children 17 or older, or a parent you support.</small>
          </label>`,
      `          <label class="field">People 65 or older
            <select id="rf-seniors" autocomplete="off">
              <option value="0" selected>None</option>
              <option value="1">One (you or your spouse)</option>
              <option value="2">Both of you</option>
            </select>
          </label>`,
      field('rf-tips', 'Qualified tips ($)', '0', 'W-2 box 12, code TP.'),
      field('rf-overtime', 'Qualified overtime premium ($)', '0', 'The extra half of time-and-a-half: W-2 box 12, code TT.'),
      field('rf-car', 'New car loan interest ($)', '0', 'Loans from 2025 on a new US-assembled vehicle.'),
    ].join('\n'),
    defaults: { status: 'single', wages: D(60000), withheld: D(5500), children: 0, others: 0, seniors: 0, tips: 0n, overtime: 0n, carLoan: 0n },
    view: 'refundView',
    results: `        <div class="hero-out" aria-live="polite">
          <div>
            <div class="lbl" id="rf-hero-label">__V_rf-hero-label__</div>
            <div class="sub" id="rf-hero-sub">__V_rf-hero-sub__</div>
          </div>
          <div class="val" id="rf-hero">__V_rf-hero__</div>
        </div>
        <table class="breakdown" aria-label="Your 2026 return">
          <tbody>
${row('Wages (adjusted gross income)', 'rf-agi')}
${row('Standard deduction', 'rf-standard')}
${row('Tips, overtime, senior and car loan deductions', 'rf-newded')}
${row('Taxable income', 'rf-taxable')}
${row('Income tax', 'rf-tax')}
${row('Child tax credit and credit for other dependents', 'rf-credit')}
${row('Tax after credits', 'rf-owed')}
${row('Federal tax withheld', 'rf-withheld-out')}
${row('Refundable child tax credit', 'rf-actc')}
${row('Earned income credit', 'rf-eitc')}
            <tr class="net"><th scope="row" id="rf-result-label">__V_rf-result-label__</th><td id="rf-result">__V_rf-result__</td></tr>
          </tbody>
        </table>`,
    script: `    const TOOL_VIEW = (inputs) => refundView(inputs);
    function readInputs() {
      const wages = readCents(out('rf-wages'));
      const withheld = readCents(out('rf-withheld'));
      const tips = readCents(out('rf-tips'));
      const overtime = readCents(out('rf-overtime'));
      const carLoan = readCents(out('rf-car'));
      const children = readNumber(out('rf-children'), { min: 0, max: 15, integer: true, blank: 0 });
      const others = readNumber(out('rf-others'), { min: 0, max: 15, integer: true, blank: 0 });
      if (wages === null) return 'Enter your wages from W-2 box 1, such as 60000.';
      if (withheld === null) return 'Enter the federal tax withheld (box 2), or 0.';
      if (children === null || others === null) return 'Enter the number of children and dependents (0 to 15).';
      if (tips === null || overtime === null || carLoan === null) return 'Enter the deductions as dollar amounts, or 0.';
      const status = out('rf-status').value;
      const seniorsEl = out('rf-seniors');
      if (status !== 'joint' && seniorsEl.value === '2') seniorsEl.value = '1';
      return { status, wages, withheld, children, others, seniors: Number(seniorsEl.value), tips, overtime, carLoan };
    }`,
    guide: ({ view }) => {
      const base = { status: 'single', wages: D(60000), withheld: D(5500), children: 0, others: 0, seniors: 0, tips: 0n, overtime: 0n, carLoan: 0n };
      const a = view({ ...base, status: 'joint', wages: D(80000), withheld: D(3000), children: 2 });
      const b = view({ ...base, wages: D(45000), withheld: D(3200), tips: D(8000) });
      const bNo = view({ ...base, wages: D(45000), withheld: D(3200) });
      const e = view({ ...base, status: 'head', wages: D(30000), withheld: D(1200), children: 1 });
      return `
      <h2>How your refund is worked out</h2>
      <p>A refund is the federal tax your employer withheld, plus any refundable credits, minus the tax you actually owe for the year. Start from your wages, take off the standard deduction ($16,100 single, $32,200 married filing jointly, $24,150 head of household for 2026) and any of the new deductions, work out the tax on what is left, and subtract your credits.</p>
      <h3>The new deductions for 2025 to 2028</h3>
      <p>The One Big Beautiful Bill Act added four deductions you can take without itemizing, claimed on the new Schedule 1-A: up to $25,000 of qualified tips; up to $12,500 ($25,000 for a joint return) of the overtime premium, the extra half in time-and-a-half; $6,000 for each person 65 or older; and up to $10,000 of interest on a loan for a new US-assembled car. Each shrinks at higher incomes, and the tips, overtime and senior deductions are not available when married filing separately.</p>
      <h3>Credits</h3>
      <p>The child tax credit is $2,200 for each child under 17 with a Social Security number, and $500 for other dependents. It reduces your tax first; if it is more than your tax, up to $1,700 per child can be paid to you as the refundable additional child tax credit (limited to 15% of earnings over $2,500). The earned income credit adds up to $8,231 for workers with lower pay, depending on income and children.</p>
      <h3>Examples</h3>
      <p>A married couple earning $80,000 with two children and $3,000 withheld owes ${a['rf-tax']} of tax before credits, which the ${a['rf-credit']} child tax credit cuts to ${a['rf-owed']}: a refund of ${a['rf-hero']}.</p>
      <p>A single server earning $45,000, including $8,000 of tips, with $3,200 withheld gets a refund of ${b['rf-hero']} thanks to the tips deduction; without it, ${bNo['rf-result-label'] === 'Refund' ? `the refund would be only ${bNo['rf-hero']}` : `they would owe ${bNo['rf-hero']}`}.</p>
      <p>A single parent earning $30,000 with one child and $1,200 withheld gets ${e['rf-actc']} of refundable child tax credit and a ${e['rf-eitc']} earned income credit: ${e['rf-hero']} back in all.</p>
      <h3>When refunds arrive</h3>
      <p>The IRS usually issues e-filed refunds within 21 days. By law, refunds that include the earned income credit or the additional child tax credit are held until mid-February, so the earliest of those arrive in late February or early March 2027.</p>`;
    },
    leavesOut: [
      'Income other than wages (interest, dividends, self-employment, unemployment), and itemized deductions.',
      'Other credits, such as the child and dependent care credit, education credits and the saver’s credit, and the alternative child credit for families with three or more children.',
      'Eligibility tests: valid Social Security numbers, the earned income credit’s $12,200 investment income limit, and the new rule that refundable credits are paid only to US citizens, nationals and qualified aliens.',
      'State tax refunds, and Additional Medicare Tax withheld above $200,000.',
      'Final 2026 forms: the IRS figures are final, but the 2026 forms and instructions are still drafts.',
    ],
    sources: [
      ['IRS Rev. Proc. 2025-32 (2026 brackets, standard deduction, credits)', 'https://www.irs.gov/pub/irs-drop/rp-25-32.pdf'],
      ['IRS: Schedule 1-A additional deductions (tips, overtime, seniors, car loan interest)', 'https://www.irs.gov/newsroom/schedule-1-a-additional-deductions-what-to-know-about-the-new-form'],
      ['IRS: 2026 Schedule 1-A (draft)', 'https://www.irs.gov/pub/irs-dft/f1040s1a--dft.pdf'],
      ['IRS: 2026 Form 1040 instructions with the Tax Table and EIC table (draft)', 'https://www.irs.gov/pub/irs-dft/i1040gi--dft.pdf'],
      ['Public Law 119-21 (One Big Beautiful Bill Act)', 'https://www.congress.gov/119/plaws/publ21/PLAW-119publ21.pdf'],
    ],
    related: [
      ['/w4-calculator', 'W-4 calculator: set your 2027 withholding'],
      ['/2027-tax-brackets', '2027 and 2026 tax brackets'],
      ['/us-take-home-pay-calculator', 'US paycheck calculator'],
      ['/self-employment-tax-calculator', 'Self-employment tax calculator'],
    ],
    examples: ({ view }) => {
      const base = { status: 'single', withheld: 0n, children: 0, others: 0, seniors: 0, tips: 0n, overtime: 0n, carLoan: 0n };
      const cases = [
        ['Single, $35,000, $2,400 withheld', { wages: D(35000), withheld: D(2400) }],
        ['Single, $60,000, $5,500 withheld', { wages: D(60000), withheld: D(5500) }],
        ['Single, $45,000 with $8,000 tips, $3,200 withheld', { wages: D(45000), withheld: D(3200), tips: D(8000) }],
        ['Head of household, 1 child, $30,000, $1,200 withheld', { status: 'head', wages: D(30000), withheld: D(1200), children: 1 }],
        ['Head of household, 2 children, $50,000, $2,500 withheld', { status: 'head', wages: D(50000), withheld: D(2500), children: 2 }],
        ['Married jointly, 2 children, $80,000, $3,000 withheld', { status: 'joint', wages: D(80000), withheld: D(3000), children: 2 }],
        ['Married jointly, 2 children, $150,000, $12,000 withheld', { status: 'joint', wages: D(150000), withheld: D(12000), children: 2 }],
        ['Married jointly, both 65+, $90,000, $6,000 withheld', { status: 'joint', wages: D(90000), withheld: D(6000), seniors: 2 }],
      ];
      return {
        title: 'Example 2026 refunds',
        lede: 'Wages only, with the standard deduction. A negative figure is tax still owed.',
        head: ['Situation', 'Tax after credits', 'Refundable credits', 'Refund or owed'],
        rows: cases.map(([label, inputs]) => {
          const v = view({ ...base, ...inputs });
          const owe = v['rf-result-label'] !== 'Refund';
          const refundable = (Number(v['rf-actc'].replace(/[$,]/g, '')) + Number(v['rf-eitc'].replace(/[$,]/g, ''))).toLocaleString('en-US', { minimumFractionDigits: 2 });
          return [label, v['rf-owed'], `$${refundable}`, owe ? `−${v['rf-result']}` : v['rf-result']];
        }),
      };
    },
  },
  {
    slug: 'w4-calculator',
    name: 'W-4 calculator',
    menuNote: 'Set your 2027 withholding',
    noTaxYear: true,
    chip: 'Tax year 2027',
    title: '2027 W-4 Tax Withholding Calculator',
    description: '2027 W-4 tax withholding calculator. Check federal tax on a pay stub and get the Step 3, 4(b) and 4(c) entries that bring 2027 withholding close to the tax you owe.',
    h1: '2027 W-4 tax withholding calculator',
    intro: 'This 2027 W-4 withholding calculator reads the taxable pay and federal income tax on one pay stub and estimates the refund or the bill for 2027. It shows the Step 3, Step 4(b) and Step 4(c) entries that bring withholding close to that tax.',
    // Answers below restate Publication 15-T, Rev. Proc. 2026-35 and the W-4 rules this
    // page already calculates (src/federal-return.mjs, src/us-tool-views.mjs). The IRS
    // Tax Withholding Estimator is a different tool; the second answer says so.
    faqTitle: '2027 W-4 and withholding',
    faq: [
      ['What does this 2027 W-4 withholding calculator do?',
        'This 2027 W-4 withholding calculator reads the taxable pay and federal income tax on one pay stub and estimates the refund or the bill for 2027. Withholding follows the IRS percentage method in Publication 15-T: pay is treated as a full year of income, the 2027 standard deduction for the filing status comes off ($16,600 single or married filing separately, $33,200 married filing jointly, $24,925 head of household), tax is worked out on the 2027 brackets, Step 3 credits are subtracted and any Step 4(c) amount is added. The page then shows the Step 3, Step 4(b) and Step 4(c) entries that bring withholding close to that tax.'],
      ['Is this the IRS Tax Withholding Estimator for 2027?',
        'No. The IRS Tax Withholding Estimator is the official calculator at irs.gov. This page is a separate 2027 W-4 withholding calculator. It follows Publication 15-T and the 2027 figures in Rev. Proc. 2026-35, and it prints the Form W-4 lines that match its own estimate. It leaves out Step 2, for two jobs or a spouse who also works. The IRS estimator covers that case.'],
      ['What goes on Steps 3, 4(b) and 4(c) of a 2027 Form W-4?',
        'Step 3 is $2,300 for each child under 17 and $500 for each other dependent in 2027, if income is $200,000 or less ($400,000 married filing jointly). Claiming it lowers withholding by that amount over the year. Step 4(b) is deductions beyond the standard deduction. From 2026 the W-4 deductions worksheet includes the deductions for tips, overtime, people 65 or older and car loan interest, and this calculator includes those. Step 4(c) is a fixed extra amount from every paycheck.'],
      ['When should I submit a new 2027 W-4?',
        'You can give your employer a new Form W-4 at any time, and it applies starting with the next payroll. Check at the start of 2027, after a raise or a new job, and when you marry, divorce or have a child. If part of the year has already been paid, divide any shortfall by the paychecks still to come.'],
    ],
    formTitle: 'Your paycheck',
    fields: () => [
      `          <label class="field">Filing status
            <select id="w4-status" autocomplete="off">
              <option value="single" selected>Single</option>
              <option value="joint">Married filing jointly</option>
              <option value="head">Head of household</option>
              <option value="separate">Married filing separately</option>
            </select>
          </label>`,
      `          <label class="field">Paid
            <select id="w4-frequency" autocomplete="off">
              <option value="52">Weekly</option>
              <option value="26" selected>Every two weeks</option>
              <option value="24">Twice a month</option>
              <option value="12">Monthly</option>
            </select>
          </label>`,
      field('w4-pay', 'Taxable pay per paycheck ($)', '2500', 'Federal taxable wages on your pay stub: gross pay less 401(k) and pre-tax health deductions. For a joint return, add both jobs.'),
      field('w4-withheld', 'Federal tax withheld per paycheck ($)', '230', 'From your latest pay stub. Enter 0 to see what a standard W-4 would withhold.'),
      `          <label class="field">Children under 17
            <input id="w4-children" type="number" step="1" min="0" max="15" value="0">
          </label>`,
      `          <label class="field">Other dependents
            <input id="w4-others" type="number" step="1" min="0" max="15" value="0">
          </label>`,
      `          <label class="field">People 65 or older
            <select id="w4-seniors" autocomplete="off">
              <option value="0" selected>None</option>
              <option value="1">One</option>
              <option value="2">Both of you</option>
            </select>
          </label>`,
      field('w4-target', 'Refund you would like ($)', '0', 'Leave at 0 to break even.'),
      field('w4-tips', 'Qualified tips this year ($)', '0'),
      field('w4-overtime', 'Overtime premium this year ($)', '0', 'The extra half of time-and-a-half.'),
      field('w4-car', 'New car loan interest this year ($)', '0'),
    ].join('\n'),
    defaults: { status: 'single', perPay: D(2500), periods: 26, withheldPerPay: D(230), children: 0, others: 0, seniors: 0, tips: 0n, overtime: 0n, carLoan: 0n, target: 0n },
    view: 'w4View',
    results: `        <div class="hero-out" aria-live="polite">
          <div>
            <div class="lbl" id="w4-hero-label">__V_w4-hero-label__</div>
            <div class="sub" id="w4-hero-sub">__V_w4-hero-sub__</div>
          </div>
          <div class="val" id="w4-hero">__V_w4-hero__</div>
        </div>
        <table class="breakdown" aria-label="Your 2027 tax and withholding">
          <tbody>
${row('Taxable pay for the year', 'w4-wages')}
${row('Income tax after the child tax credit', 'w4-tax')}
${row('Refundable credits', 'w4-credits')}
${row('Tax your withholding needs to cover', 'w4-net')}
${row('Withheld at your current rate', 'w4-withheld-out')}
            <tr class="net"><th scope="row" id="w4-now-label">__V_w4-now-label__</th><td id="w4-now">__V_w4-now__</td></tr>
          </tbody>
        </table>
        <div class="compare">
          <div>
            <h3>Your new Form W-4</h3>
            <table class="breakdown" aria-label="Recommended Form W-4">
              <tbody>
${row('Step 1(c) filing status', 'w4-s1')}
${row('Step 3 dependents', 'w4-s3')}
${row('Step 4(b) deductions', 'w4-s4b')}
${row('Step 4(c) extra withholding per paycheck', 'w4-s4c')}
${row('New federal withholding per check', 'w4-next')}
${row('Take-home change per check', 'w4-delta')}
            <tr class="net"><th scope="row" id="w4-after-label">__V_w4-after-label__</th><td id="w4-after">__V_w4-after__</td></tr>
              </tbody>
            </table>
          </div>
        </div>`,
    script: `    const TOOL_VIEW = (inputs) => w4View(inputs);
    function readInputs() {
      const perPay = readCents(out('w4-pay'), { allowZero: false });
      const withheldPerPay = readCents(out('w4-withheld'));
      const target = readCents(out('w4-target'));
      const tips = readCents(out('w4-tips'));
      const overtime = readCents(out('w4-overtime'));
      const carLoan = readCents(out('w4-car'));
      const children = readNumber(out('w4-children'), { min: 0, max: 15, integer: true, blank: 0 });
      const others = readNumber(out('w4-others'), { min: 0, max: 15, integer: true, blank: 0 });
      if (perPay === null) return 'Enter your taxable pay per paycheck, such as 2500.';
      if (withheldPerPay === null) return 'Enter the federal tax withheld per paycheck, or 0.';
      if (children === null || others === null) return 'Enter the number of children and dependents (0 to 15).';
      if (target === null || tips === null || overtime === null || carLoan === null) return 'Enter dollar amounts, or 0.';
      const status = out('w4-status').value;
      const seniorsEl = out('w4-seniors');
      if (status !== 'joint' && seniorsEl.value === '2') seniorsEl.value = '1';
      return { status, perPay, periods: Number(out('w4-frequency').value), withheldPerPay, children, others, seniors: Number(seniorsEl.value), tips, overtime, carLoan, target };
    }`,
    guide: ({ view }) => {
      const base = { status: 'single', perPay: D(2500), periods: 26, withheldPerPay: D(230), children: 0, others: 0, seniors: 0, tips: 0n, overtime: 0n, carLoan: 0n, target: 0n };
      const v = view(base);
      const fam = view({ ...base, status: 'joint', perPay: D(3500), withheldPerPay: D(120), children: 2 });
      const tips = view({ ...base, perPay: D(1800), withheldPerPay: D(0), tips: D(12000) });
      return `
      <h2>How the W-4 sets your withholding</h2>
      <p>For 2027, your employer works out federal withholding from your Form W-4 using the IRS method in Publication 15-T: it treats your pay as if it were your whole year’s income, takes off the standard deduction for your filing status, works out the tax, subtracts the credits you claim in Step 3 and adds any extra you ask for in Step 4(c). A W-4 with only your filing status filled in therefore withholds about the right amount for a single job with no dependents.</p>
      <h3>The steps that matter</h3>
      <ul>
        <li><strong>Step 3, dependents:</strong> $2,300 for each child under 17 and $500 for each other dependent in 2027, if your income is $200,000 or less ($400,000 married filing jointly). This lowers withholding by that amount over the year.</li>
        <li><strong>Step 4(b), deductions:</strong> deductions beyond the standard deduction. From 2026 the W-4’s deductions worksheet includes the new deductions for tips, overtime, seniors and car loan interest.</li>
        <li><strong>Step 4(c), extra withholding:</strong> a fixed extra amount from every paycheck, the simplest way to avoid a bill.</li>
      </ul>
      <h3>Examples, 2027</h3>
      <p>The paycheck comparison holds gross pay and other deductions fixed. It compares the new federal withholding with the amount you entered, or standard withholding if you left it at zero. A larger paycheck can mean a smaller refund.</p>
      <p>Someone single paid $2,500 every two weeks with $230 withheld is on track for a refund of ${v['w4-hero']}; a new W-4 with no extras would bring it to about ${v['w4-after']}.</p>
      <p>A married couple paid $3,500 every two weeks with two children and $120 withheld: ${fam['w4-hero-label'].toLowerCase()} ${fam['w4-hero']}. Claiming ${fam['w4-s3']} in Step 3 ${fam['w4-s4c'] !== '$0' ? 'and ' + fam['w4-s4c'] + ' extra in Step 4(c) ' : ''}brings the year to within a few dollars of zero (${fam['w4-after']} ${fam['w4-after-label'].startsWith('Owed') ? 'owed' : 'refunded'}).</p>
      <p>A server paid $1,800 every two weeks who expects $12,000 of tips can enter ${tips['w4-s4b']} in Step 4(b) for the tips deduction, so less is withheld from each paycheck: the year comes out at about ${tips['w4-after']}.</p>
      <h3>When to update your W-4</h3>
      <p>Check in January, after a raise or a new job, when you marry or divorce, and when you have a child. You can give your employer a new W-4 at any time; it applies from the next payroll. If part of the year has passed, divide any shortfall by the paychecks left instead.</p>`;
    },
    leavesOut: [
      'Two jobs, or both spouses working: Step 2 of the W-4. Enter your combined pay as one job here and use the IRS estimator or the Step 2 worksheet for the split.',
      'Income other than wages, itemized deductions and credits other than the child tax credit, credit for other dependents and earned income credit.',
      'State withholding, which uses each state’s own form.',
      'Exact payroll rounding: employers use per-paycheck tables, so withholding can differ by a few dollars a year.',
    ],
    sources: [
      ['IRS: Form W-4 and instructions', 'https://www.irs.gov/forms-pubs/about-form-w-4'],
      ['IRS Publication 15-T: Federal income tax withholding methods', 'https://www.irs.gov/publications/p15t'],
      ['IRS Rev. Proc. 2026-35 (2027 brackets, standard deduction, credits)', 'https://www.irs.gov/pub/irs-drop/rp-26-35.pdf'],
      ['IRS: Tax Withholding Estimator', 'https://www.irs.gov/individuals/tax-withholding-estimator'],
    ],
    related: [
      ['/tax-refund-calculator', 'Tax refund calculator (2026 return)'],
      ['/us-take-home-pay-calculator', 'US paycheck calculator'],
      ['/2027-tax-brackets', '2027 tax brackets'],
      ['/bonus-tax-calculator', 'Bonus tax calculator'],
    ],
    examples: ({ view }) => {
      const base = { status: 'single', periods: 26, withheldPerPay: 0n, children: 0, others: 0, seniors: 0, tips: 0n, overtime: 0n, carLoan: 0n, target: 0n };
      const cases = [
        ['Single, $1,500 every two weeks', { perPay: D(1500) }],
        ['Single, $3,000 every two weeks', { perPay: D(3000) }],
        ['Single, $1,800 every two weeks, $12,000 tips', { perPay: D(1800), tips: D(12000) }],
        ['Head of household, 1 child, $2,000 every two weeks', { status: 'head', perPay: D(2000), children: 1 }],
        ['Married jointly, 2 children, $3,500 every two weeks', { status: 'joint', perPay: D(3500), children: 2 }],
        ['Married jointly, both 65+, $3,000 every two weeks', { status: 'joint', perPay: D(3000), seniors: 2 }],
        ['Married jointly, 3 children, $6,000 every two weeks', { status: 'joint', perPay: D(6000), children: 3 }],
      ];
      return {
        title: 'What to put on a 2027 W-4',
        lede: 'For one job, wages only. "Standard W-4" means only Step 1 filled in; the last column is the result with the entries shown.',
        head: ['Situation', 'With a standard W-4', 'Step 3', 'Step 4(b)', 'Result'],
        rows: cases.map(([label, inputs]) => {
          const v = view({ ...base, ...inputs });
          const now = `${v['w4-hero-label'].startsWith('On track to owe') ? 'Owe ' : 'Refund '}${v['w4-hero']}`;
          const after = `${v['w4-after-label'].startsWith('Owed') ? 'Owe ' : 'Refund '}${v['w4-after']}`;
          return [label, now, v['w4-s3'], v['w4-s4b'], after];
        }),
      };
    },
  },
];
