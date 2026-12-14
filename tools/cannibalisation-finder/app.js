import { mount, byId } from '../../shared/page.js';
import { el, table } from '../../shared/ui.js';
import { findOverlaps } from './core.js';

mount(async () => {
  const f = byId('file').files[0];
  if (!f) return;
  const found = findOverlaps(await f.text());
  return [el('p', {}, `${found.length} queries where pages share impressions.`),
    table(['Query', 'Impressions', 'Strongest page', 'Also showing'], found.slice(0, 100).map(o => [o.query, o.impressions, o.keep, o.review.join(', ')]))];
});
