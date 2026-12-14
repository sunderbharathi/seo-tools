import { parseCsv, num } from '../../shared/csv.js';

/** Per-page CSV -> Map(page, {clicks, impressions}). */
export function parsePages(text) {
  const [head, ...rows] = parseCsv(text);
  const find = word => head.findIndex(h => h.toLowerCase().includes(word));
  const page = head.findIndex(h => /page|url|address/i.test(h));
  const imp = find('impressions'), clicks = find('clicks');
  if (page < 0 || imp < 0) throw new Error('Need a per-page CSV with a page/URL column and an "Impressions" column.');
  const out = new Map();
  for (const r of rows) out.set(r[page], { impressions: num(r[imp]), clicks: clicks < 0 ? null : num(r[clicks]) });
  return out;
}

export const DEFAULTS = {
  ctrLow: 0.005, ctrHigh: 0.03,           // share of AI impressions that become clicks today
  recoveryLow: 0, recoveryHigh: 0.02,     // share of AI impressions that would come back as classic clicks
};

/**
 * net = clicks gained back - clicks lost by opting out. Negative means opting out costs clicks.
 * Both rates are ASSUMPTIONS set by the user; nothing here is measured by Google.
 */
export function estimate(aiPages, webPages = new Map(), a = DEFAULTS) {
  for (const [k, v] of Object.entries(a)) if (!(v >= 0 && v <= 1)) throw new Error(`${k} must be between 0 and 100%`);
  if (a.ctrLow > a.ctrHigh || a.recoveryLow > a.recoveryHigh) throw new Error('Each low value must not exceed its high value.');
  const calc = (ai, measured) => {
    const lostLow = measured ?? ai * a.ctrLow;
    const lostHigh = measured ?? ai * a.ctrHigh;
    const min = ai * a.recoveryLow - lostHigh, max = ai * a.recoveryHigh - lostLow;
    const verdict = max < 0 ? 'opting out likely costs clicks' : min > 0 ? 'opting out likely gains clicks' : 'inconclusive';
    return { lostLow, lostHigh, netMin: min, netMax: max, verdict };
  };
  const pages = [...aiPages].map(([page, v]) => {
    const web = webPages.get(page);
    return { page, aiImpressions: v.impressions, webClicks: web?.clicks ?? null, ...calc(v.impressions, v.clicks) };
  }).sort((x, y) => y.aiImpressions - x.aiImpressions);
  const sum = key => pages.reduce((s, p) => s + p[key], 0);
  const netMin = sum('netMin'), netMax = sum('netMax');
  return {
    pages,
    total: {
      aiImpressions: sum('aiImpressions'), lostLow: sum('lostLow'), lostHigh: sum('lostHigh'), netMin, netMax,
      webClicks: webPages.size ? [...webPages.values()].reduce((s, p) => s + (p.clicks ?? 0), 0) : null,
      verdict: netMax < 0 ? 'opting out likely costs clicks' : netMin > 0 ? 'opting out likely gains clicks' : 'inconclusive',
    },
  };
}
