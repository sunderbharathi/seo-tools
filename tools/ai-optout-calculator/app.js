import { readFiles } from '../../shared/zip.js';
import { el, table } from '../../shared/ui.js';
import { downloadCard } from '../../shared/card.js';
import { parsePages, estimate } from './core.js';

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en');
const signed = n => (n > 0.5 ? '+' : '') + fmt(n);

async function pagesFrom(input) {
  if (!input.files.length) return undefined;
  const files = await readFiles(input.files);
  const name = Object.keys(files).find(n => /page/i.test(n)) ?? Object.keys(files)[0];
  return parsePages(files[name]);
}

async function run() {
  const out = $('out');
  try {
    const ai = await pagesFrom($('ai'));
    if (!ai) return out.replaceChildren();
    const a = Object.fromEntries(['ctrLow', 'ctrHigh', 'recoveryLow', 'recoveryHigh'].map(k => [k, $(k).valueAsNumber / 100]));
    const { total, pages } = estimate(ai, await pagesFrom($('web')), a);
    const range = `${signed(total.netMin)} to ${signed(total.netMax)} clicks`;
    const share = el('button', { type: 'button' }, 'Download result card');
    share.addEventListener('click', () => downloadCard({
      title: 'AI opt-out estimate', headline: total.verdict,
      lines: [`Net change for the export period: ${range}`, `AI impressions: ${fmt(total.aiImpressions)}`, 'Based on assumptions set by the site owner'],
      filename: 'ai-optout.png',
    }));
    out.replaceChildren(
      el('section', { className: 'box' },
        el('p', { className: 'verdict' }, total.verdict),
        el('p', {}, `If you opt out, the estimated net change over the export period is ${range}, on ${fmt(total.aiImpressions)} AI impressions.`),
        total.webClicks == null ? null : el('p', {}, `Your normal report shows ${fmt(total.webClicks)} clicks for comparison.`),
        share),
      el('h2', {}, 'Pages with the most AI impressions'),
      table(['Page', 'AI impressions', 'Net change (low)', 'Net change (high)', 'Verdict'],
        pages.slice(0, 50).map(p => [p.page, fmt(p.aiImpressions), signed(p.netMin), signed(p.netMax), p.verdict])));
  } catch (err) {
    out.replaceChildren(el('p', { role: 'alert' }, err.message));
  }
}

document.querySelector('main').addEventListener('change', run);
