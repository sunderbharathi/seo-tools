import { mount, byId } from '../../shared/page.js';
import { el, table } from '../../shared/ui.js';
import { analyseLog, robotsFor } from './core.js';

mount(async () => {
  const f = byId('file').files[0];
  if (!f) return;
  const r = analyseLog(await f.text());
  return [
    el('p', {}, `${r.read} lines read, ${r.skipped} not in the expected format.`),
    table(['Company', 'Crawls', 'Visits sent back', 'Crawls per visit'],
      r.companies.map(c => [c.company, c.crawls, c.referrals, c.crawlsPerReferral == null ? 'no visits' : c.crawlsPerReferral.toFixed(1)])),
    el('h2', {}, 'To block AI training crawlers, add to robots.txt'),
    el('pre', {}, robotsFor(['GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot'])),
    el('p', { className: 'muted' }, 'Blocking these does not remove pages already collected. Search and user-request bots are listed separately by each company.'),
  ];
});
