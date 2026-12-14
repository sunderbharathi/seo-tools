import { readFiles } from '../../shared/zip.js';
import { el, table } from '../../shared/ui.js';
import { downloadCard } from '../../shared/card.js';
import { parseDaily, analyse, biggestLosses } from './core.js';

const out = document.getElementById('out');

document.getElementById('files').addEventListener('change', async e => {
  out.replaceChildren(el('p', {}, 'Reading...'));
  try {
    const files = await readFiles(e.target.files);
    const names = Object.keys(files);
    const daily = names.find(n => /^date[^\n]*clicks/i.test(files[n].replace(/^﻿/, '').replaceAll('"', '')));
    if (!daily) throw new Error('No daily file found. It is the CSV whose first column is "Date".');
    const updates = await (await fetch('../../data/google-updates.json')).json();
    const results = analyse(parseDaily(files[daily]), updates);
    const view = results.map(card);
    if (!results.length) view.push(el('p', {}, 'No Google ranking update starts inside the dates in this file.'));
    for (const name of names) {
      const loss = biggestLosses(files[name]);
      if (loss?.rows.length) view.push(el('h2', {}, `Biggest losses: ${loss.label}`),
        table([loss.label, loss.nowLabel, loss.beforeLabel, 'Change'], loss.rows.map(r => [r.key, r.now, r.before, r.change])));
    }
    out.replaceChildren(...view);
  } catch (err) {
    out.replaceChildren(el('p', { role: 'alert' }, err.message));
  }
});

function card(r) {
  const share = el('button', { type: 'button' }, 'Download result card');
  share.addEventListener('click', () => downloadCard({
    title: 'Did Google hit me?',
    headline: `${r.update}: ${r.verdict}`,
    lines: r.change == null ? ['Not enough clean data for a verdict.']
      : [`Clicks: ${(r.change * 100).toFixed(0)}% against the expected level`, `Normal weekly swing: ${(r.noise * 100).toFixed(0)}%`],
    filename: 'did-google-hit-me.png',
  }));
  return el('section', { className: 'box' },
    el('h2', {}, r.update),
    el('p', { className: 'verdict' }, r.verdict),
    el('p', {}, r.reason),
    el('ul', {}, ...r.notes.map(n => el('li', {}, n))),
    el('p', {}, el('a', { href: r.url }, 'Official update page')),
    share);
}
