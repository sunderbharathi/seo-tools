import { parseCsv, num } from '../../shared/csv.js';

/** Rows with query and page together (Search Console API or Looker Studio export). */
export function findOverlaps(text, { minImpressions = 50, minShare = 0.2 } = {}) {
  const [head, ...rows] = parseCsv(text);
  const col = re => head.findIndex(h => re.test(h.trim()));
  const q = col(/query/i), p = col(/page|url|landing/i), c = col(/clicks/i), i = col(/impressions/i);
  if (q < 0 || p < 0 || i < 0) throw new Error('Need columns for query, page and impressions in the same file.');
  const queries = new Map();
  for (const r of rows) {
    const pages = queries.get(r[q]) ?? queries.set(r[q], new Map()).get(r[q]);
    const s = pages.get(r[p]) ?? pages.set(r[p], { page: r[p], clicks: 0, impressions: 0 }).get(r[p]);
    s.clicks += c < 0 ? 0 : num(r[c]);
    s.impressions += num(r[i]);
  }
  const out = [];
  for (const [query, pages] of queries) {
    const total = [...pages.values()].reduce((s, x) => s + x.impressions, 0);
    if (total < minImpressions) continue;
    const rivals = [...pages.values()].filter(x => x.impressions / total >= minShare).sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
    if (rivals.length > 1) out.push({ query, impressions: total, keep: rivals[0].page, review: rivals.slice(1).map(x => x.page) });
  }
  return out.sort((a, b) => b.impressions - a.impressions);
}
