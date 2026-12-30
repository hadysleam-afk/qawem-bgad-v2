// Offline text layer: QuranEnc tafsir + two English translations, split per
// word so every word in an ayah can be tapped. Files live in /public/data.
// The ayah data ships with the app itself, so it is always same-origin
// (mushaf page images may live on a separate static origin).

let metaPromise = null;

export function getMeta() {
  if (!metaPromise) {
    metaPromise = fetch(`${import.meta.env.BASE_URL}data/meta.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`meta ${r.status}`);
        return r.json();
      })
      .catch((err) => {
        metaPromise = null;
        throw err;
      });
  }
  return metaPromise;
}

const suraCache = new Map();

export function getSura(n) {
  if (!suraCache.has(n)) {
    const key = String(n).padStart(3, '0');
    const promise = fetch(`${import.meta.env.BASE_URL}data/s/${key}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`sura ${n}: ${r.status}`);
        return r.json();
      })
      .catch((err) => {
        suraCache.delete(n);
        throw err;
      });
    suraCache.set(n, promise);
  }
  return suraCache.get(n);
}

// Page -> ayah ranges ship with the app, so a page's ayahs are known before
// any surah file is fetched.
export async function getPageVerses(meta, page) {
  const segments = (meta.pages[page - 1] || []);
  const out = [];
  for (const [s, from, to] of segments) {
    const sura = await getSura(s);
    for (const v of sura.verses) {
      if (v.a >= from && v.a <= to) out.push({ ...v, s, suraName: sura.ar });
    }
  }
  return out;
}

export async function getSuraVerses(n) {
  const sura = await getSura(n);
  return sura.verses.map((v) => ({ ...v, s: n, suraName: sura.ar }));
}

// Words plus the spaces between them, from the UTF-16 offsets in the data.
export function wordsOf(verse) {
  const parts = [];
  let cursor = 0;
  verse.w.forEach(([start, end], i) => {
    if (start > cursor) parts.push({ gap: verse.t.slice(cursor, start) });
    parts.push({ text: verse.t.slice(start, end), n: i + 1 });
    cursor = end;
  });
  if (cursor < verse.t.length) parts.push({ gap: verse.t.slice(cursor) });
  return parts;
}

export function findVerse(verses, s, a) {
  return (verses || []).find((v) => v.s === s && v.a === a) || null;
}
