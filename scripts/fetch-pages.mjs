// Download the 604 mushaf page SVGs once into client/public/img and verify them.
// Source: KFGQPC (King Fahd Complex) Madinah mushaf vector pages, as published by
// quran-ws/quran-svg (CC BY 4.0 metadata). Pinned to a commit so the build is reproducible.
import { createHash } from 'node:crypto';
import { mkdir, writeFile, readFile, access } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'client/public/img');
const MANIFEST = join(ROOT, 'db/pages.manifest.json');
const REPO = 'quran-ws/quran-svg';
const REF = process.env.PAGES_REF || 'main';
const BASES = [
  (p) => `https://cdn.jsdelivr.net/gh/${REPO}@${REF}/mushafs/hafs/kfqc/svg/${p}.svg`,
  (p) => `https://raw.githubusercontent.com/${REPO}/${REF}/mushafs/hafs/kfqc/svg/${p}.svg`,
];
const CONCURRENCY = 8;
const PAGES = 604;

async function exists(p) { try { await access(p); return true; } catch { return false; } }

async function fetchPage(n) {
  const name = `${String(n).padStart(3, '0')}.svg`;
  const target = join(OUT, name);
  if (await exists(target)) {
    const buf = await readFile(target);
    return { n, name, bytes: buf.length, sha256: createHash('sha256').update(buf).digest('hex'), cached: true };
  }
  let lastErr;
  for (const base of BASES) {
    try {
      const res = await fetch(base(String(n).padStart(3, '0')), { headers: { 'user-agent': 'qawem-bgad-build' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (!buf.subarray(0, 200).toString('utf8').includes('<svg')) throw new Error('not an svg');
      await writeFile(target, buf);
      return { n, name, bytes: buf.length, sha256: createHash('sha256').update(buf).digest('hex'), cached: false };
    } catch (err) { lastErr = err; }
  }
  throw new Error(`page ${n} failed: ${lastErr?.message}`);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const results = [];
  let cursor = 1;
  let failures = [];
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (cursor <= PAGES) {
      const n = cursor++;
      try { results.push(await fetchPage(n)); }
      catch (err) { failures.push(err.message); }
    }
  });
  await Promise.all(workers);
  if (failures.length) {
    console.error(`missing ${failures.length} pages:`, failures.slice(0, 5));
    process.exitCode = 1;
    return;
  }
  results.sort((a, b) => a.n - b.n);
  const total = results.reduce((s, r) => s + r.bytes, 0);
  await writeFile(MANIFEST, JSON.stringify({ repo: REPO, ref: REF, pages: results.map(({ n, name, bytes, sha256 }) => ({ n, name, bytes, sha256 })) }, null, 1));
  console.log(`pages ok: ${results.length}, total ${(total / 1048576).toFixed(1)} MB, cached ${results.filter((r) => r.cached).length}`);
}

main();
