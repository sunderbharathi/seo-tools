// Refreshes data/google-updates.json from Google's official Search Status Dashboard.
import { readFile, writeFile } from 'node:fs/promises';

const BASE = 'https://status.search.google.com/';
const file = new URL('../data/google-updates.json', import.meta.url);
const res = await fetch(BASE + 'incidents.json');
if (!res.ok) throw new Error(`Dashboard returned ${res.status}`);
const old = JSON.parse(await readFile(file, 'utf8').catch(() => '[]'));
const byUrl = new Map(old.map(u => [u.url, u])); // keep entries that drop out of the feed
for (const i of await res.json()) {
  if (i.service_name !== 'Ranking') continue;
  byUrl.set(BASE + i.uri, { name: i.external_desc, begin: i.begin.slice(0, 10), end: i.end?.slice(0, 10) ?? null, url: BASE + i.uri });
}
const list = [...byUrl.values()].sort((a, b) => a.begin.localeCompare(b.begin));
if (!list.length) throw new Error('No ranking updates found; not overwriting.');
await writeFile(file, JSON.stringify(list, null, 2) + '\n');
console.log(`${list.length} ranking updates written`);

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const newest = [...list].reverse();
await writeFile(new URL('../feed.xml', import.meta.url), `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>Google ranking updates</title>
<id>https://sunderbharathi.github.io/seo-tools/feed.xml</id>
<author><name>seo-tools</name></author>
<updated>${newest[0].end ?? newest[0].begin}T00:00:00Z</updated>
${newest.map(u => `<entry><title>${esc(u.name)}${u.end ? ' (finished)' : ' (rolling out)'}</title><id>${esc(u.url)}</id><link href="${esc(u.url)}"/><updated>${u.end ?? u.begin}T00:00:00Z</updated><summary>Started ${u.begin}${u.end ? `, ended ${u.end}` : ''}. Check the effect on your site two weeks after it ends.</summary></entry>`).join('\n')}
</feed>
`);
