import { parseCsv, num } from '../../shared/csv.js';

const DAY = 86400000;
const toDay = d => Math.round(Date.parse(d + 'T00:00:00Z') / DAY);

/** Rows of date,page,clicks (Search Console API or Looker Studio export). */
export function parsePageDays(text) {
  const [head, ...rows] = parseCsv(text);
  const col = re => head.findIndex(h => re.test(h.trim()));
  const d = col(/^date$/i), p = col(/page|url|landing/i), c = col(/clicks/i);
  if (d < 0 || p < 0 || c < 0) throw new Error('Need date, page and clicks columns.');
  return rows.filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r[d])).map(r => ({ day: toDay(r[d]), page: r[p], clicks: num(r[c]) }));
}

/**
 * Did the changed pages move differently from the pages you left alone?
 * Compares equal windows before and after the change date.
 */
export function impact(rows, changed, date, { window = 28 } = {}) {
  const at = toDay(date), set = new Set(changed);
  if (!Number.isFinite(at)) throw new Error('Use a date like 2026-03-01.');
  const last = Math.max(...rows.map(r => r.day)), first = Math.min(...rows.map(r => r.day));
  const days = Math.min(window, last - at + 1, at - first);
  const out = { days, verdict: 'inconclusive' };
  if (days < 14) return { ...out, reason: 'Need at least 14 days of data on both sides of the change.' };
  const sum = (isChanged, from, to) => rows.reduce((s, r) => s + (set.has(r.page) === isChanged && r.day >= from && r.day <= to ? r.clicks : 0), 0);
  const tb = sum(true, at - days, at - 1), ta = sum(true, at, at + days - 1);
  const cb = sum(false, at - days, at - 1), ca = sum(false, at, at + days - 1);
  if (tb < 50 || cb < 50) return { ...out, reason: 'Fewer than 50 clicks before the change on the changed or the unchanged pages.' };
  const effect = (ta / tb) / (ca / cb) - 1;
  // Count noise: roughly 95% range of a ratio of counts.
  const noise = Math.exp(1.96 * Math.sqrt(1 / tb + 1 / Math.max(ta, 1) + 1 / cb + 1 / Math.max(ca, 1))) - 1;
  const verdict = Math.abs(effect) <= noise ? 'inconclusive' : effect > 0 ? 'likely helped' : 'likely hurt';
  return {
    ...out, verdict, effect, noise, changedBefore: tb, changedAfter: ta, otherBefore: cb, otherAfter: ca,
    reason: `Changed pages moved ${(effect * 100).toFixed(0)}% against unchanged pages over ${days} days each side. Chance alone could explain about ${(noise * 100).toFixed(0)}%.`,
  };
}
