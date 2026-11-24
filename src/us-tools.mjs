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
    h1: 'Bonus tax calculator.',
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
    h1: 'Self-employment tax calculator.',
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
    h1: '1099 vs W-2 calculator.',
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
];
