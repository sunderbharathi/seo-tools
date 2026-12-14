import { parseCsv, num } from '../../shared/csv.js';

const BUYING = /\b(buy|price|cost|best|cheap|deal|discount|review|vs|near me|online)\b/i;
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Queries.csv or Pages.csv from a Search Console export. */
export function parseRows(text) {
  const [head, ...rows] = parseCsv(text);
  const col = w => head.findIndex(h => h.trim().toLowerCase().endsWith(w));
  const c = col('clicks'), i = col('impressions'), p = col('position');
  if (c < 0 || i < 0 || p < 0) throw new Error('Need Clicks, Impressions and Position columns (a normal, not compare, export).');
  return rows.map(r => ({ key: r[0], clicks: num(r[c]), impressions: num(r[i]), position: num(r[p]) }));
}

/**
 * Page-one rows whose click rate is below YOUR OWN median for that position.
 * No industry benchmark is assumed.
 */
export function quickWins(rows, { minImpressions = 100 } = {}) {
  const pageOne = rows.filter(r => r.position > 0 && r.position <= 10 && r.impressions >= minImpressions);
  const buckets = new Map();
  for (const r of pageOne) {
    const k = Math.round(r.position);
    buckets.set(k, [...(buckets.get(k) ?? []), r.clicks / r.impressions]);
  }
  return pageOne.flatMap(r => {
    const peers = buckets.get(Math.round(r.position));
    if (peers.length < 3) return [];
    const usual = median(peers), ctr = r.clicks / r.impressions;
    if (ctr >= usual) return [];
    return [{ ...r, ctr, usualCtr: usual, extraClicks: Math.round((usual - ctr) * r.impressions), buying: BUYING.test(r.key) }];
  }).sort((a, b) => b.extraClicks - a.extraClicks);
}
