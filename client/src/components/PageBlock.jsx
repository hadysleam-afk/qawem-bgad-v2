import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import MushafSvg from './MushafSvg.jsx';
import PageText from './PageText.jsx';
import { getPageVerses } from '../lib/quran.js';

const JUZ_START = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];

function juzOf(page) {
  let juz = 1;
  for (let i = 0; i < JUZ_START.length; i += 1) if (page >= JUZ_START[i]) juz = i + 1;
  return juz;
}

export default function PageBlock({ page, zoom, mode, meta, pick, onPickVerse, onPickWord, onOpenPage }) {
  const { pageRatings, setPageRating } = useStore();
  const entry = pageRatings[String(page)] || { s: 0, n: '' };
  const [note, setNote] = useState(entry.n || '');
  const [verses, setVerses] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const saveTimer = useRef(null);

  useEffect(() => { setNote(entry.n || ''); }, [entry.n]);

  // Ayah text for this page, for both text mode and the tafsir sheet.
  useEffect(() => {
    if (!meta) return undefined;
    let alive = true;
    setLoading(true);
    getPageVerses(meta, page)
      .then((list) => { if (alive) { setVerses(list); setLoading(false); } })
      .catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [meta, page]);

  const onNote = (value) => {
    setNote(value);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => setPageRating(page, entry.s, value), 700);
  };

  return (
    <figure className="page-block" data-page={page}>
      <div className={`page-frame ${mode === 'text' || ready ? 'ready' : 'pending'}`} style={{ width: `${zoom}%` }}>
        <div className="page-banner">
          <span className="pb-juz">الجزء {juzOf(page)}</span>
          <span className="pb-page">{page}</span>
        </div>
        <div className={`page-sheet ${mode === 'text' ? 'is-text' : ''}`}>
          {mode === 'text' ? (
            <PageText
              verses={verses}
              loading={loading}
              pick={pick}
              onPickWord={(s, a, word) => onPickWord(s, a, word, verses)}
            />
          ) : (
            <MushafSvg
              page={page}
              active={pick}
              interactive={false}
              onReady={() => setReady(true)}
              onTapPage={() => onOpenPage?.(page)}
            />
          )}
        </div>
      </div>
      <figcaption className="page-rate">
        <div className="rate-head">
          <span className="rate-label">تقييم الحفظ</span>
          <div className="segments" role="group" aria-label={`تقييم صفحة ${page}`}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                className={`seg ${entry.s >= n ? 'on' : ''} ${n >= 9 ? 'mastery' : ''}`}
                aria-label={`${n} من ١٠`}
                aria-pressed={entry.s === n}
                onClick={() => setPageRating(page, entry.s === n ? 0 : n, note)}
              >
                {n}
              </button>
            ))}
          </div>
          {entry.s > 0 && <span className="rate-value">{entry.s}/10{entry.s >= 9 ? ' · متقنة' : ''}</span>}
        </div>
        {entry.s > 0 && entry.s < 8 && (
          <input
            className="note-input"
            value={note}
            onChange={(e) => onNote(e.target.value)}
            placeholder="ملاحظة سريعة: غلطة من آية … لآية … / محتاج مراجعة"
            maxLength={400}
            aria-label={`ملاحظة صفحة ${page}`}
          />
        )}
      </figcaption>
    </figure>
  );
}
