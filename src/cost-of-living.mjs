// Cost-of-living ranking: each state's take-home pay (cents, from the same engine and
// state rules as the state pages) divided by its BEA Regional Price Parity, so every
// figure is in US-average dollars. Used by build.mjs for the prerendered table and inlined
// on the page for the salary picker, so both agree.
// states: [{ abbr, name, slug, parity (thousandths, 110720 = 110.72), net: [cents per salary] }]

// Take-home in US-average dollars, to the cent: net x 100 / parity.
export function colAdjusted(net, parity) {
  return Math.round((net * 100000) / parity);
}

// Competition ranking (ties share a rank), highest first.
function colRanks(values) {
  return values.map((v) => 1 + values.filter((w) => w > v).length);
}

export function colRanking(states, i) {
  const net = states.map((s) => s.net[i]);
  const adj = states.map((s) => colAdjusted(s.net[i], s.parity));
  const rawRank = colRanks(net);
  const rank = colRanks(adj);
  return states
    .map((s, k) => ({ ...s, take: net[k], adj: adj[k], rank: rank[k], rawRank: rawRank[k] }))
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
}

export function colDollars(cents, withCents) {
  const value = withCents ? cents / 100 : Math.round(cents / 100);
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: withCents ? 2 : 0, maximumFractionDigits: withCents ? 2 : 0 })}`;
}

export function colParity(parity) {
  return (parity / 1000).toFixed(1);
}

export function colRowsHtml(states, i) {
  return colRanking(states, i).map((r) => {
    const move = r.rawRank - r.rank;
    const moveHtml = move > 0 ? `<span class="up">up ${move}</span>` : move < 0 ? `<span class="down">down ${-move}</span>` : '<span class="same">same</span>';
    return `<tr data-state="${r.abbr}"><td class="rank">${r.rank}</td><th scope="row"><a href="/${r.slug}">${r.name}</a></th>`
      + `<td class="num">${colDollars(r.take, true)}</td><td class="num">${colParity(r.parity)}</td>`
      + `<td class="num adj">${colDollars(r.adj, false)}</td><td class="num">${r.rawRank} ${moveHtml}</td></tr>`;
  }).join('\n');
}
