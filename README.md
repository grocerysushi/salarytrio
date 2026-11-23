# SalaryTrio

SalaryTrio converts hourly, bi-weekly, monthly, and yearly pay across 155 ISO 4217 currencies, with progressive tax and take-home estimates, job-offer comparison, raise, overtime, and contractor rate calculators.

All calculations run in the browser through a `#![no_std]` Rust WebAssembly module (`src/converter.rs`) with no external dependencies. The site is funded by Google AdSense advertising (`src/ads.txt`); what that means for visitors is set out in `src/privacy.html`, which must be kept in step with any ad or analytics script added to the pages.

## Tools

- `/` — Gross & take-home salary converter (Hourly / Monthly / Yearly + Bi-weekly, Semi-monthly, Weekly, Daily, unpaid time-off adjustments, and progressive tax schedules for US, UK, Canada, Australia, EU, India, Japan, or custom rate)
- `/compare-job-offers` — Side-by-side job offer comparison (base, bonus, weekly hours, paid time off, effective hourly rate)
- `/pay-raise-calculator` — Percentage and flat raise calculator
- `/overtime-calculator` — Regular, 1.5× overtime, and 2× double-time calculator
- `/freelance-rate-calculator` — Target employee salary to billable contractor rate
- `/work-hours-by-country` — 31-country full-time workweek & leave reference

## Build & test

```sh
rustup target add wasm32-unknown-unknown
node build.mjs
node test.mjs
```

`build.mjs` compiles `src/converter.rs` to `src/converter.wasm` (or uses the precompiled binary if `rustc` is unavailable in a static host container) and outputs the site to `dist/`.

Currency names and decimal precision come from the September 17, 2026 [SIX ISO 4217 list](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html). Licensed under [MIT](LICENSE).
