# SalaryTrio

SalaryTrio converts hourly, monthly, and yearly gross pay in 155 currencies. The work schedule defaults to 40 hours per week and 52 paid weeks per year. All calculations run in the browser through Rust WebAssembly.

## Run locally

Open `dist/index.html` in a modern browser. The page bundles its calculator and currency catalog, so the only separate asset is the illustration.

## Build

Install Rust and Node.js, then run these commands from the repository root.

```sh
rustup target add wasm32-unknown-unknown
node build.mjs
```

The build compiles `src/converter.rs` and embeds it in `dist/index.html` along with the currency selector. Currency names and decimal precision come from the September 17, 2026 current-currency list. [SIX ISO 4217 data](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html)
