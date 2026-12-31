// يبني client/public/data/ayat.json من نفس ملفات المصحف المرفقة مع التطبيق:
// النص بيتاخد زي ما هو من data/s/NNN.json، والصفحة من data/meta.json.
// الأرقام بس هي اللي في client/src/lib/ayat.js.
import { readFile, writeFile } from 'node:fs/promises';
import { AYAT } from '../client/src/lib/ayat.js';

const root = new URL('../client/public/data/', import.meta.url);
const meta = JSON.parse(await readFile(new URL('meta.json', root), 'utf8'));

const pageOf = (s, a) => {
  for (let i = 0; i < meta.pages.length; i += 1) {
    for (const [ss, from, to] of meta.pages[i] || []) {
      if (ss === s && a >= from && a <= to) return i + 1;
    }
  }
  return null;
};

const suraCache = new Map();
const out = [];
for (const [s, a] of AYAT) {
  if (!suraCache.has(s)) {
    suraCache.set(s, JSON.parse(await readFile(new URL(`s/${String(s).padStart(3, '0')}.json`, root), 'utf8')));
  }
  const sura = suraCache.get(s);
  const verse = (sura.verses || []).find((v) => v.a === a);
  const page = pageOf(s, a);
  if (!verse || !page) {
    console.warn('skip', s, a);
    continue;
  }
  out.push({ s, a, page, surah: sura.ar, text: verse.t });
}

await writeFile(new URL('ayat.json', root), JSON.stringify(out), 'utf8');
console.log(`wrote ${out.length} ayat, ${(JSON.stringify(out).length / 1024).toFixed(1)} KB`);
