# SalaryTrio

SalaryTrio converts hourly, daily, weekly, bi-weekly, semi-monthly, monthly, and yearly gross pay in 155 currencies. All calculations run in the browser through Rust WebAssembly with no tracking scripts.

## Run locally

Open `dist/index.html` in a modern browser, or serve `dist/` with any static file server for clean URLs (`/hourly-to-salary`, `/uk-salary-calculator`, `/embed`, etc.).

## Build & test

Install Rust and Node.js, then run these commands from the repository root:

```sh
rustup target add wasm32-unknown-unknown
node build.mjs
node test.mjs
```

`build.mjs` compiles `src/converter.rs`, embeds the WebAssembly module across the main calculator, 4 intent pages, 10 localized country/currency pages, and the embeddable widget (`dist/embed.html`), regenerates `sitemap.xml`, and copies all static assets from `src/` into `dist/`.

Currency names and decimal precision come from the September 17, 2026 current-currency list: [SIX ISO 4217 data](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html).
