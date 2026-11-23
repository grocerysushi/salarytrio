# SalaryTrio

SalaryTrio is a fast, zero-tracker, offline-capable gross salary calculator suite across 155 ISO 4217 currencies. Every calculator runs locally in the browser via a `#![no_std]` Rust WebAssembly (`u128` fixed-point) module with zero third-party scripts.

Live site: https://salarytrio.com/

## Calculators & Guides

- **Salary converter** (`/`, `/hourly-to-salary`, `/salary-to-hourly`, `/monthly-to-hourly`, `/part-time-salary-calculator`) with Bi-weekly, Semi-monthly, Weekly, Daily, and Holidays/Vacation time-off adjustment
- **Specialty Wasm calculators:** `/compare-job-offers`, `/pay-raise-calculator`, `/overtime-calculator`, `/freelance-rate-calculator`
- **Localized country calculators:** UK (GBP), Canada (CAD), Australia (AUD), Europe (EUR), India (INR), Philippines (PHP), New Zealand (NZD), Singapore (SGD), Japan (JPY), Switzerland (CHF)
- **31-country work-hours reference:** `/work-hours-by-country`
- **Embeddable iframe widget:** `/embed`

## Build, Test & IndexNow

Install Rust and Node.js, then run from the repository root:

```sh
rustup target add wasm32-unknown-unknown
node build.mjs
node test.mjs
```

After deploying updated pages, ping IndexNow (Bing, DuckDuckGo, Yahoo, Copilot):

```sh
node indexnow.mjs
```

## Data & License

Currency names and decimal precision come from the September 17, 2026 current-currency list: [SIX ISO 4217 data](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html).

Licensed under the [MIT License](LICENSE).
