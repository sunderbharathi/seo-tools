import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyseLog, robotsFor } from '../tools/ai-crawler-ratio/core.js';
import { parseRows, quickWins } from '../tools/quick-wins/core.js';
import { findOverlaps } from '../tools/cannibalisation-finder/core.js';
import { parsePageDays, impact } from '../tools/change-impact/core.js';
import { linkGraph } from '../scripts/link-plan.mjs';

const line = (path, ref, agent) => `1.2.3.4 - - [01/Mar/2026:10:00:00 +0000] "GET ${path} HTTP/1.1" 200 100 "${ref}" "${agent}"`;

test('crawler ratio counts bots and referred page views only', () => {
  const r = analyseLog([
    line('/a', '-', 'Mozilla/5.0 GPTBot/1.1'), line('/b', '-', 'GPTBot'),
    line('/a', 'https://chatgpt.com/', 'Mozilla/5.0'), line('/x.css', 'https://chatgpt.com/', 'Mozilla/5.0'),
    line('/a', 'https://notchatgpt.com/', 'Mozilla/5.0'), 'garbage',
  ].join('\n'));
  assert.deepEqual(r.companies, [{ company: 'OpenAI', crawls: 2, referrals: 1, crawlsPerReferral: 2 }]);
  assert.equal(r.skipped, 1);
  assert.match(robotsFor(['GPTBot']), /User-agent: GPTBot\nDisallow: \//);
});

test('quick wins uses the site median for the position', () => {
  const rows = parseRows('Top queries,Clicks,Impressions,CTR,Position\na,100,1000,10%,3\nb,90,1000,9%,3\nbuy dog bed,10,1000,1%,3\nfar,0,1000,0%,30');
  const [win, ...rest] = quickWins(rows);
  assert.equal(win.key, 'buy dog bed');
  assert.equal(win.extraClicks, 80);
  assert.ok(win.buying);
  assert.equal(rest.length, 0);
  assert.throws(() => parseRows('Query,Clicks\na,1'));
});

test('cannibalisation needs two pages with a real share', () => {
  const found = findOverlaps('query,page,clicks,impressions\nq,/a,9,60\nq,/b,1,40\nsolo,/a,5,500\nsolo,/b,0,3');
  assert.deepEqual(found, [{ query: 'q', impressions: 100, keep: '/a', review: ['/b'] }]);
});

function days(changedAfter) {
  const rows = ['date,page,clicks'];
  for (let i = -28; i < 28; i++) {
    const d = new Date(Date.UTC(2026, 2, 1) + i * 86400000).toISOString().slice(0, 10);
    rows.push(`${d},/changed,${i < 0 ? 20 : changedAfter}`, `${d},/other,20`);
  }
  return parsePageDays(rows.join('\n'));
}

test('change impact: helped, hurt and inconclusive', () => {
  assert.equal(impact(days(30), ['/changed'], '2026-03-01').verdict, 'likely helped');
  assert.equal(impact(days(10), ['/changed'], '2026-03-01').verdict, 'likely hurt');
  assert.equal(impact(days(20), ['/changed'], '2026-03-01').verdict, 'inconclusive');
  assert.equal(impact(days(30), ['/missing'], '2026-03-01').verdict, 'inconclusive');
  assert.equal(impact(days(30), ['/changed'], '2026-03-25').verdict, 'inconclusive');
});

test('link plan finds orphans and broken links', () => {
  const r = linkGraph(new Map([['/', '<a href="/a/">A</a><a class="x" href="/gone">G</a>'], ['/a', '<a href="/">home</a>'], ['/orphan', '']]), 'https://example.com');
  assert.equal(r.counts[0].page, '/orphan');
  assert.deepEqual(r.broken, [{ from: '/', to: '/gone' }]);
  const rel = linkGraph(new Map([['/blog/a/', '<a href="../b/">b</a><a href="c/">c</a>'], ['/blog/b/', ''], ['/blog/a/c/', '']]), 'https://example.com');
  assert.deepEqual(rel.broken, []);
  assert.deepEqual(rel.counts.filter(c => c.inbound === 1).map(c => c.page), ['/blog/a/c', '/blog/b']);
});
