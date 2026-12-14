import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { deflateRawSync } from 'node:zlib';
import { parseCsv, num } from '../shared/csv.js';
import { readZip } from '../shared/zip.js';
import { parseDaily, analyse, biggestLosses } from '../tools/did-google-hit-me/core.js';
import { parsePages, estimate } from '../tools/ai-optout-calculator/core.js';

const UPDATE = { name: 'Test update', url: 'u', begin: '2026-03-02', end: '2026-03-10' };
function series(clicksFor, from = '2025-12-01', to = '2026-03-31') {
  const rows = ['Date,Clicks,Impressions'];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86400000) {
    const date = new Date(t).toISOString().slice(0, 10);
    const c = clicksFor(date, new Date(t).getUTCDay());
    rows.push(`${date},${c},${c * 20}`);
  }
  return parseDaily(rows.join('\n'));
}
const verdict = rows => analyse(rows, [UPDATE])[0];

test('csv: quotes, commas, BOM and CRLF', () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n"x, ""y""",2\r\n'), [['a', 'b'], ['x, "y"', '2']]);
  assert.equal(num('1,234'), 1234);
  assert.equal(num('3.5%'), 3.5);
});

test('a clear drop at the update is likely', () => {
  assert.equal(verdict(series(d => (d >= '2026-03-02' ? 60 : 100))).verdict, 'likely');
});

test('flat traffic is unlikely', () => {
  assert.equal(verdict(series(() => 100)).verdict, 'unlikely');
});

test('a normal weekend dip is not read as a drop', () => {
  assert.equal(verdict(series((d, wd) => (wd === 0 || wd === 6 ? 40 : 100))).verdict, 'unlikely');
});

test('a fall that started earlier is stepped down', () => {
  const r = verdict(series(d => (d >= '2026-03-02' ? 60 : d >= '2026-02-16' ? 75 : 100)));
  assert.notEqual(r.verdict, 'likely');
  assert.ok(r.notes.some(n => n.includes('already falling')));
});

test('too few clicks is inconclusive', () => {
  assert.equal(verdict(series(() => 1)).verdict, 'inconclusive');
});

test('empty days are treated as a possible tracking problem', () => {
  assert.equal(verdict(series(d => (d === '2026-03-05' ? 0 : 100))).verdict, 'inconclusive');
});

test('update outside the data gives no result', () => {
  assert.equal(analyse(series(() => 100, '2026-01-01', '2026-02-01'), [UPDATE]).length, 0);
});

test('compare export lists the biggest losers', () => {
  const r = biggestLosses('Top pages,New Clicks,Old Clicks\n/a,10,100\n/b,50,40\n/c,5,20');
  assert.deepEqual(r.rows.map(x => x.key), ['/a', '/c']);
  assert.equal(biggestLosses('Date,Clicks\n2026-01-01,4'), null);
});

test('bundled Google update data is well formed', async () => {
  const list = JSON.parse(await readFile(new URL('../data/google-updates.json', import.meta.url)));
  assert.ok(list.length);
  for (const u of list) {
    assert.match(u.begin, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(u.url.startsWith('https://status.search.google.com/'));
  }
});

test('opt-out: all-loss, all-gain and straddling cases', () => {
  const ai = parsePages('Page,Impressions\n/a,10000');
  const base = { ctrLow: 0.01, ctrHigh: 0.02, recoveryLow: 0, recoveryHigh: 0.005 };
  assert.equal(estimate(ai, new Map(), base).total.verdict, 'opting out likely costs clicks');
  assert.equal(estimate(ai, new Map(), { ...base, recoveryLow: 0.03, recoveryHigh: 0.04 }).total.verdict, 'opting out likely gains clicks');
  assert.equal(estimate(ai, new Map(), { ...base, recoveryHigh: 0.03 }).total.verdict, 'inconclusive');
});

test('opt-out: measured clicks replace the assumed click rate', () => {
  const r = estimate(parsePages('URL,Clicks,Impressions\n/a,7,1000'));
  assert.equal(r.total.lostLow, 7);
  assert.equal(r.total.lostHigh, 7);
});

test('opt-out: rejects bad input', () => {
  assert.throws(() => parsePages('Query,Clicks\nx,1'));
  assert.throws(() => estimate(new Map(), new Map(), { ctrLow: 0.2, ctrHigh: 0.1, recoveryLow: 0, recoveryHigh: 0 }));
  assert.throws(() => estimate(new Map(), new Map(), { ctrLow: NaN, ctrHigh: 0.1, recoveryLow: 0, recoveryHigh: 0 }));
});

function zip(name, content) {
  const data = deflateRawSync(Buffer.from(content)), n = Buffer.from(name);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8);
  local.writeUInt32LE(data.length, 18); local.writeUInt32LE(content.length, 22); local.writeUInt16LE(n.length, 26);
  const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(8, 10);
  cen.writeUInt32LE(data.length, 20); cen.writeUInt32LE(content.length, 24); cen.writeUInt16LE(n.length, 28);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10);
  end.writeUInt32LE(cen.length + n.length, 12); end.writeUInt32LE(local.length + n.length + data.length, 16);
  return Buffer.concat([local, n, data, cen, n, end]);
}

test('reads a deflated CSV from a ZIP', async () => {
  const files = await readZip(zip('Chart.csv', 'Date,Clicks\n2026-01-01,4\n'));
  assert.equal(files['Chart.csv'], 'Date,Clicks\n2026-01-01,4\n');
});
