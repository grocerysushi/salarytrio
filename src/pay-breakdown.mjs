// All money here is integer minor units from the existing converter. Only
// percentages for the diagram are converted to floating point in the UI.
export function payBreakdown({ gross, net, income, social, weeks, precision, yearly }) {
  function divided(value, n) {
    const divisor = BigInt(n);
    return (value + divisor / 2n) / divisor;
  }
  function money(value) {
    const digits = value.toString().padStart(precision + 1, '0');
    const whole = precision ? digits.slice(0, -precision) : digits;
    const fraction = precision ? '.' + digits.slice(-precision) : '';
    return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + fraction;
  }
  const period = yearly ? 1 : 12;
  // The tax engine floors net pay at zero for unusually high extra tax
  // settings. Avoid presenting a misleading 100%-stacked chart in this case.
  const capped = income + social > gross;
  const shares = [net, income, social].map(amount => {
    const basisPoints = gross ? divided(amount * 10000n, gross) : 0n;
    return {
      cash: money(divided(amount, period)),
      label: gross && !capped ? formatPercent(basisPoints) : '—',
      ratio: gross && !capped ? Number(amount) / Number(gross) : 0,
    };
  });
  function formatPercent(bp) {
    return (bp / 100n) + '.' + (bp % 100n).toString().padStart(2, '0') + '%';
  }
  return {
    gross: money(divided(gross, period)), shares, capped,
    weekly: money(divided(net, weeks)),
    daily: money(divided(net, weeks * 5)),
    semimonthly: money(divided(net, 24)),
  };
}
