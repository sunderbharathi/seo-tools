import { mount, byId, pct } from '../../shared/page.js';
import { el, table } from '../../shared/ui.js';
import { readFiles } from '../../shared/zip.js';
import { parseRows, quickWins } from './core.js';

mount(async () => {
  if (!byId('file').files.length) return;
  const files = await readFiles(byId('file').files);
  const names = Object.keys(files).filter(n => /quer|page/i.test(n));
  return (names.length ? names : Object.keys(files).slice(0, 1)).flatMap(name => {
    const wins = quickWins(parseRows(files[name]), { minImpressions: byId('min').valueAsNumber || 100 });
    return [el('h2', {}, name),
      wins.length ? table(['Query or page', 'Position', 'Impressions', 'Click rate', 'Your usual', 'Extra clicks', 'Buying intent'],
        wins.slice(0, 50).map(w => [w.key, w.position.toFixed(1), w.impressions, pct(w.ctr), pct(w.usualCtr), w.extraClicks, w.buying ? 'yes' : '']))
        : el('p', {}, 'Nothing stands out. Try a lower minimum or a longer date range.')];
  });
});
