// Reads the CSV files out of a Search Console export ZIP with no dependencies.
// Uses the built-in DecompressionStream (all current browsers, Node 18+).
export async function readZip(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= 0; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error('Not a ZIP file');
  const count = view.getUint16(end + 10, true);
  let p = view.getUint32(end + 16, true);
  const files = {};
  const text = new TextDecoder();
  let total = 0;
  for (let i = 0; i < count; i++) {
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const fullSize = view.getUint32(p + 24, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = text.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!name.toLowerCase().endsWith('.csv')) continue;
    total += fullSize;
    if (total > 100e6) throw new Error('ZIP is too large to open safely');
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + size);
    if (method === 0) files[name] = text.decode(data);
    else if (method === 8) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      files[name] = await new Response(stream).text();
    } else throw new Error(`Unsupported ZIP compression in ${name}`);
  }
  return files;
}

// File list from an <input type=file> -> { name: csvText }
export async function readFiles(list) {
  const out = {};
  for (const f of list) {
    if (f.name.toLowerCase().endsWith('.zip')) Object.assign(out, await readZip(await f.arrayBuffer()));
    else out[f.name] = await f.text();
  }
  return out;
}
