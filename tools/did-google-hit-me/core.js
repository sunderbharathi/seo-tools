import { parseCsv, num } from '../../shared/csv.js';

const DAY = 86400000;
const toDay = d => Math.round(Date.parse(d + 'T00:00:00Z') / DAY);
const fromDay = n => new Date(n * DAY).toISOString().slice(0, 10);
const BASE = 28;        // days of baseline before an update
const MIN_AFTER = 7;    // days of data needed after an update starts
const MIN_CLICKS = 100; // clicks needed in the baseline to say anything

/** Search Console "Dates"/"Chart" CSV -> [{day, clicks, impressions}] sorted by date. */
export function parseDaily(text) {
  const [head, ...rows] = parseCsv(text);
  const col = name => head.findIndex(h => h.trim().toLowerCase() === name);
  const d = col('date'), c = col('clicks'), i = col('impressions');
  if (d < 0 || c < 0) throw new Error('Need the daily file from a Search Console export (columns "Date" and "Clicks").');
  return rows
    .filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r[d]))
    .map(r => ({ day: toDay(r[d]), clicks: num(r[c]), impressions: i < 0 ? 0 : num(r[i]) }))
    .sort((a, b) => a.day - b.day);
}

const mean = a => a.reduce((s, x) => s + x, 0) / a.length;

function between(rows, from, to) {
  return rows.filter(r => r.day >= from && r.day <= to);
}

// Compare weekday with weekday, so a window with extra weekends is not read as a drop.
function expectedFrom(baseline, days) {
  const overall = mean(baseline.map(r => r.clicks));
  return mean(days.map(r => {
    const same = baseline.filter(b => (b.day - r.day) % 7 === 0).map(b => b.clicks);
    return same.length ? mean(same) : overall;
  }));
}

// Normal week-to-week swing before the update (typical absolute % change between weeks).
function noise(rows, start) {
  const weeks = [];
  for (let end = start - 1; end - 6 >= rows[0].day && weeks.length < 8; end -= 7) {
    const w = between(rows, end - 6, end);
    if (w.length === 7) weeks.unshift(mean(w.map(r => r.clicks)));
  }
  const moves = [];
  for (let i = 1; i < weeks.length; i++) if (weeks[i - 1] > 0) moves.push(Math.abs(weeks[i] / weeks[i - 1] - 1));
  return moves.length >= 2 ? Math.max(0.05, mean(moves)) : 0.15;
}

function yearAgo(rows, start, end) {
  const before = between(rows, start - 364 - BASE, start - 365);
  const after = between(rows, start - 364, end - 364);
  if (before.length < BASE - 3 || after.length < MIN_AFTER) return null;
  const e = expectedFrom(before, after);
  return e > 0 ? mean(after.map(r => r.clicks)) / e - 1 : null;
}

/** One verdict per Google update that overlaps the data. */
export function analyse(rows, updates) {
  if (!rows.length) throw new Error('No daily rows found.');
  const first = rows[0].day, last = rows.at(-1).day;
  const present = new Set(rows.map(r => r.day));
  const results = [];
  for (const u of updates) {
    const start = toDay(u.begin);
    if (start > last || start < first) continue;
    const rolledOut = u.end ? toDay(u.end) : null;
    const end = Math.min(last, (rolledOut ?? last) + 14);
    const after = between(rows, start, end);
    const baseline = between(rows, start - BASE, start - 1);
    const out = { update: u.name, url: u.url, begin: u.begin, end: u.end, notes: [] };
    results.push(out);
    if (!u.end || rolledOut > last) out.notes.push('The rollout is not finished in your data. Check again about two weeks after it ends.');

    const reasons = [];
    if (after.length < MIN_AFTER) reasons.push(`Only ${after.length} days of data after the start (need ${MIN_AFTER}).`);
    if (baseline.length < BASE - 3) reasons.push(`Only ${baseline.length} of the ${BASE} days before the update are in the file.`);
    else if (baseline.reduce((s, r) => s + r.clicks, 0) < MIN_CLICKS) reasons.push(`Fewer than ${MIN_CLICKS} clicks before the update: too little to tell signal from chance.`);
    let gaps = 0;
    for (let d = start - BASE; d <= end; d++) if (d >= first && !present.has(d)) gaps++;
    const zeros = after.filter(r => r.clicks === 0 && r.impressions === 0).length;
    if (gaps > 2 || zeros > 0) reasons.push('There are missing or completely empty days. Rule out a tracking or property problem first.');
    if (reasons.length) { out.verdict = 'inconclusive'; out.reason = reasons.join(' '); continue; }

    const expected = expectedFrom(baseline, after);
    out.change = mean(after.map(r => r.clicks)) / expected - 1;
    out.noise = noise(rows, start);
    const drop = -out.change;
    let level = drop >= Math.max(0.1, 2 * out.noise) ? 2 : drop > out.noise ? 1 : 0;

    const early = between(rows, start - BASE, start - 15), late = between(rows, start - 14, start - 1);
    if (level && early.length && late.length && expectedFrom(early, late) > 0) {
      const trend = mean(late.map(r => r.clicks)) / expectedFrom(early, late) - 1;
      if (trend < -out.noise) { level--; out.notes.push('Traffic was already falling before this update began.'); }
    }
    out.yearAgo = yearAgo(rows, start, end);
    if (level && out.yearAgo !== null && out.yearAgo < -out.noise) {
      level--; out.notes.push('The same weeks last year also fell, so season may explain part of it.');
    } else if (level && out.yearAgo === null) out.notes.push('No data for the same weeks last year, so season is not ruled out.');

    const overlapping = updates.filter(o => o !== u && toDay(o.begin) <= end && (o.end ? toDay(o.end) : last) >= start);
    if (overlapping.length) out.notes.push(`Overlaps with: ${overlapping.map(o => o.name).join(', ')}. This method cannot separate them.`);

    out.verdict = ['unlikely', 'possible', 'likely'][level];
    const pct = `${Math.abs(out.change * 100).toFixed(0)}% ${out.change < 0 ? 'below' : 'above'}`;
    out.reason = `Daily clicks from ${u.begin} to ${fromDay(end)} were ${pct} what the ${BASE} days before would predict. Your normal weekly swing is about ${(out.noise * 100).toFixed(0)}%.`;
  }
  return results.reverse();
}

/**
 * Compare-mode export (Queries.csv, Pages.csv, ...): first "... Clicks" column is the
 * later period, second is the earlier one. Returns the biggest losers.
 */
export function biggestLosses(text, limit = 10) {
  const [head, ...rows] = parseCsv(text);
  const clicks = head.map((h, i) => [h.toLowerCase(), i]).filter(([h]) => h.includes('clicks') && !h.includes('difference'));
  if (clicks.length < 2) return null;
  const [now, before] = [clicks[0][1], clicks[1][1]];
  return {
    label: head[0], nowLabel: head[now], beforeLabel: head[before],
    rows: rows
      .map(r => ({ key: r[0], now: num(r[now]), before: num(r[before]) }))
      .map(r => ({ ...r, change: r.now - r.before }))
      .filter(r => r.change < 0)
      .sort((a, b) => a.change - b.change)
      .slice(0, limit),
  };
}
