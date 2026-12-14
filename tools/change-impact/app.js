import { mount, byId } from '../../shared/page.js';
import { el } from '../../shared/ui.js';
import { parsePageDays, impact } from './core.js';

mount(async () => {
  const f = byId('file').files[0], date = byId('date').value;
  const changed = byId('pages').value.split('\n').map(s => s.trim()).filter(Boolean);
  if (!f || !date || !changed.length) return;
  const r = impact(parsePageDays(await f.text()), changed, date);
  return [el('section', { className: 'box' }, el('p', { className: 'verdict' }, r.verdict), el('p', {}, r.reason))];
});
