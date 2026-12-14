// Internal link graph of a built static site: which pages get few or no links?
// Usage: node scripts/link-plan.mjs path/to/dist https://example.com
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const clean = p => p.replace(/index\.html$/, '').replace(/(.)\/$/, '$1');
// Keys keep the trailing slash of folder pages, so relative links resolve as a browser would.
const folder = p => p.replace(/index\.html$/, '');

export function linkGraph(pages, origin) {
  const inbound = new Map([...pages.keys()].map(k => [clean(k), new Set()]));
  const broken = [];
  for (const [base, html] of pages) {
    const from = clean(base);
    for (const [, href] of html.matchAll(/<a\s[^>]*?href\s*=\s*["']([^"']+)["']/gi)) {
      let url;
      try { url = new URL(href, origin + base); } catch { continue; }
      if (url.origin !== origin) continue;
      const to = clean(url.pathname);
      if (to === from) continue;
      if (inbound.has(to)) inbound.get(to).add(from);
      else if (!/\.[a-z0-9]+$/i.test(to)) broken.push({ from, to });
    }
  }
  const counts = [...inbound].map(([page, s]) => ({ page, inbound: s.size })).sort((a, b) => a.inbound - b.inbound || a.page.localeCompare(b.page));
  return { counts, broken };
}

export async function readSite(dir) {
  const pages = new Map();
  for (const e of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!e.isFile() || !e.name.endsWith('.html')) continue;
    const file = join(e.parentPath ?? e.path, e.name);
    pages.set(folder('/' + relative(dir, file).replace(/\\/g, '/')), await readFile(file, 'utf8'));
  }
  return pages;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [dir, site] = process.argv.slice(2);
  if (!dir || !site) { console.error('Usage: node scripts/link-plan.mjs <built-site-folder> <https://your-site>'); process.exit(1); }
  const { counts, broken } = linkGraph(await readSite(dir), new URL(site).origin);
  console.log('Pages with fewer than 3 internal links pointing in:');
  for (const c of counts.filter(c => c.inbound < 3)) console.log(`  ${c.inbound}  ${c.page}`);
  console.log(`\nLinks to pages that do not exist: ${broken.length}`);
  for (const b of broken.slice(0, 50)) console.log(`  ${b.from} -> ${b.to}`);
}
