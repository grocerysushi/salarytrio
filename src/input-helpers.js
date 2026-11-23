    // Shared input handling for the specialty calculators. build.mjs inlines this file
    // wherever a page's script contains the input-helpers placeholder, so there is one
    // copy of the parsing rules instead of one per page.

    // Prepare an amount for the Wasm engine: drop whitespace, the selected currency's
    // code or symbol, and rewrite "1.250,50" as "1250.50". Anything else that is not
    // part of a number ("65k", "-85000") is deliberately left in place so the engine
    // rejects it, rather than the page computing with a different number than the one
    // on screen.
    function cleanAmount(raw, curr) {
      let text = String(raw ?? '').replace(/[\s  ]+/g, '');
      const tokens = [curr.code, curr.symbol.replace(/[\s  ]+/g, '')];
      for (const token of tokens) {
        if (!token) continue;
        const upper = text.toUpperCase();
        const match = token.toUpperCase();
        if (upper.startsWith(match)) text = text.slice(token.length);
        else if (upper.endsWith(match)) text = text.slice(0, -token.length);
      }
      text = text.replace(/^\p{Sc}+|\p{Sc}+$/gu, '');
      const lastDot = text.lastIndexOf('.');
      const lastComma = text.lastIndexOf(',');
      if (lastDot !== -1 && lastComma > lastDot) {
        text = text.replaceAll('.', '').replace(',', '.');
      }
      return text;
    }

    function markValidity(el, valid) {
      if (valid) el.removeAttribute('aria-invalid');
      else el.setAttribute('aria-invalid', 'true');
    }

    // Read a numeric field. Returns null and flags the field when the value is not a
    // number or is out of range, so the caller can show an error instead of quietly
    // clamping it or substituting a default. `blank` is the value an empty field
    // stands for; leave it unset for fields that have no natural empty meaning.
    function readNumber(el, { min, max, integer = false, blank = null }) {
      const raw = el.value.trim();
      const value = raw === '' ? blank : Number(raw);
      const valid = value !== null && Number.isFinite(value) && value >= min && value <= max
        && (!integer || Number.isInteger(value));
      markValidity(el, valid);
      return valid ? value : null;
    }

    // Parse a percentage typed as "5", "5%", "5.5" or "5,5". Empty means 0.
    // Returns null for anything else, including negative values.
    function parsePercent(raw) {
      const text = String(raw ?? '').replace(/[\s  ]+/g, '').replace(/%$/, '').replace(',', '.');
      if (text === '') return 0;
      return /^(\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : null;
    }
