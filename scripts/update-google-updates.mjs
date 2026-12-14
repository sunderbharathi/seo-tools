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
