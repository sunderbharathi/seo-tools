// Runs "Did Google hit me?" on the made-up sample file.
import { readFile } from 'node:fs/promises';
import { parseDaily, analyse } from '../tools/did-google-hit-me/core.js';

const read = p => readFile(new URL(p, import.meta.url), 'utf8');
const updates = JSON.parse(await read('../data/google-updates.json'));
for (const r of analyse(parseDaily(await read('../examples/sample-daily.csv')), updates)) {
  console.log(`\n${r.update} (${r.begin}): ${r.verdict.toUpperCase()}\n  ${r.reason}`);
  for (const n of r.notes) console.log(`  - ${n}`);
}
