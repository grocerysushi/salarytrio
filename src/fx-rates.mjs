// Exchange rates for showing visa salary thresholds in US dollars: ECB euro reference
// rates (units of each currency per 1 euro) for one day, plus the UAE dirham's fixed peg
// to the US dollar (Central Bank of the UAE: 3.6725 AED per USD).
export const FX = {
  date: '2026-11-26',
  source: 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html',
  perEuro: { EUR: 1, USD: 1.0975, GBP: 0.83755, CAD: 1.5617, AUD: 1.654, NZD: 2.0033, SGD: 1.4163, INR: 101.464, ZAR: 19.2646, JPY: 174.79, AED: 3.6725 * 1.0975 },
};

// Whole US dollars for an amount in another currency, rounded to the nearest $100.
export function toUsd(amount, currency) {
  const rate = FX.perEuro[currency];
  if (!rate) throw new Error(`No exchange rate for ${currency}`);
  return Math.round((amount / rate) * FX.perEuro.USD / 100) * 100;
}
