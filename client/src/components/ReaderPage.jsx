import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

// The reader's page: the page's own words, set 15 lines to a page the way a
// printed mushaf is set — cream paper, green frame, green surah bar, ayah
// numbers in green rings — and the type is fitted so the page fills the screen
// without ever cutting a word.
const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const arabicNumber = (n) => String(n).split('').map((d) => AR_DIGITS[Number(d)] || d).join('');

const LINES = 15;
const LINE_BOX = 1.55; // line height as a multiple of the type size
const FONT = '"Amiri Quran Colored", "Amiri Quran", serif';

const cache = new Map();

function measure(fs) {
  if (!measure.ctx) measure.ctx = document.createElement('canvas').getContext('2d');
  measure.ctx.font = `${fs}px ${FONT}`;
  return measure.ctx;
}

// Greedy packing of the page's words into lines that each fill the width.
function pack(words, fs, width) {
  const ctx = measure(fs);
  const space = ctx.measureText(' ').width;
  const lines = [];
  let cur = [];
  let curW = 0;
  for (let i = 0; i < words.length; i += 1) {
    const w = ctx.measureText(words[i].t).width + (words[i].ring ? fs * 1.5 : 0);
    const add = cur.length ? space + w : w;
    if (cur.length && curW + add > width) {
      lines.push(cur);
      cur = [words[i]];
      curW = w;
    } else {
      cur.push(words[i]);
      curW += add;
    }
  }
  if (cur.length) lines.push(cur);
  return lines;
}

// The type size that fills the page: start from the size that fills the height
// at fifteen lines, then shrink only as far as needed so no word is cut.
function fit(words, availW, availH, rows) {
  let fs = Math.min(64, Math.max(9, (availH / rows) / 1.55));
  let packed = pack(words, fs, availW);
  let guard = 0;
  while (packed.length > rows + 2 && guard < 24) {
    fs *= 0.97;
    packed = pack(words, fs, availW);
    guard += 1;
  }
  return { fs: Math.max(9, fs), lines: packed };
}

export default function ReaderPage({ page, meta, onPickVerse }) {
  const [doc, setDoc] = useState(null);
  const boxRef = useRef(null);
  const [layout, setLayout] = useState(null);

  useEffect(() => {
    let alive = true;
    setDoc(null);
    setLayout(null);
    fetch(`${import.meta.env.BASE_URL}data/lines/${String(page).padStart(3, '0')}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => { if (alive) setDoc(d); })
      .catch(() => { if (alive) setDoc({ l: [] }); });
    return () => { alive = false; };
  }, [page]);

  const { words, bar, basmala } = useMemo(() => {
    const out = { words: [], bar: 0, basmala: 0 };
    if (!doc || !doc.l) return out;
    doc.l.forEach((line) => {
      if (line.length === 1 && line[0][3] === 2) { out.bar = line[0][1]; return; }
      line.forEach((w) => {
        if (w[3] === 1) out.words.push({ t: '', ring: w[2], s: w[1], a: w[2] });
        else out.words.push({ t: w[0], ring: 0, s: w[1], a: w[2] });
      });
    });
    if (out.bar && out.bar !== 9) out.basmala = 1;
    return out;
  }, [doc]);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!doc || !box || !words.length) return undefined;
    const run = () => {
      const frame = box.querySelector('.mp-frame') || box;
      const availW = frame.clientWidth - 24;
      const availH = frame.clientHeight - 24;
      if (availW <= 0 || availH <= 0) return;
      const key = `${page}:${Math.round(availW)}x${Math.round(availH)}:${bar}${basmala}`;
      const hit = cache.get(key);
      if (hit) { setLayout(hit); return; }
      const rows = LINES - (bar ? 1 : 0) - (basmala ? 1 : 0);
      const best = fit(words, availW, availH, rows);
      const out = { fs: Math.floor(best.fs * 10) / 10, lines: best.lines, rows };
      cache.set(key, out);
      setLayout(out);
    };
    let cancelled = false;
    const ready = document.fonts ? document.fonts.load(`40px ${FONT}`) : Promise.resolve();
    Promise.resolve(ready).then(() => { if (!cancelled) run(); });
    return () => { cancelled = true; };
  }, [doc, page, words, bar, basmala]);

  const surahName = (n) => {
    const s = meta && meta.surahs && meta.surahs.find((x) => x.n === n);
    return s ? s.ar : '';
  };

  return (
    <div className="mp-page" ref={boxRef}>
      <div className="mp-frame">
        {bar ? (
          <div className="mp-line mp-line-bar" style={{ fontSize: layout ? layout.fs : 16 }}>
            <span className="mp-bar">سُورَةُ {surahName(bar)}</span>
          </div>
        ) : null}
        {basmala ? (
          <div className="mp-line mp-line-basmala" style={{ fontSize: layout ? layout.fs * 0.88 : 16 }}>
            <span className="mp-basmala">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span>
          </div>
        ) : null}
        {layout ? layout.lines.map((line, i) => (
          <div className="mp-line" key={`l${i}`} style={{ fontSize: `${layout.fs}px` }}>
            {line.map((w, j) => (w.ring ? (
              <button
                key={`w${j}`}
                type="button"
                className="mp-ayah"
                onClick={() => onPickVerse(w.s, w.a)}
                aria-label={`الآية ${w.a}`}
              >
                {arabicNumber(w.ring)}
              </button>
            ) : (
              <button
                key={`w${j}`}
                type="button"
                className="mp-word"
                onClick={() => onPickVerse(w.s, w.a)}
              >
                {w.t}
              </button>
            )))}
          </div>
        )) : <div className="mp-loading">…</div>}
      </div>
    </div>
  );
}
