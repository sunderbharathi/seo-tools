import { el } from './ui.js';
// Re-renders on any input change and shows errors in place.
export function mount(render) {
  const out = document.getElementById('out');
  document.querySelector('main').addEventListener('change', async () => {
    try { out.replaceChildren(...((await render()) ?? [])); }
    catch (e) { out.replaceChildren(el('p', { role: 'alert' }, e.message)); }
  });
}
export const byId = id => document.getElementById(id);
export const pct = n => `${(n * 100).toFixed(1)}%`;
