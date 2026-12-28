import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, surahPages, surahSummary } from '../store.jsx';
import { Stars } from './ui.jsx';
import PageBlock from './PageBlock.jsx';
import MushafSvg from './MushafSvg.jsx';
import VerseSheet from './VerseSheet.jsx';
import { findVerse, getMeta, getPageVerses } from '../lib/quran.js';

export default function SurahView({ n, navigate }) {
  const { surahs, surahRatings, pageRatings, setSurahRating } = useStore();
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem('qb2.zoom') || 100));
  const [mode, setMode] = useState(() => localStorage.getItem('qb2.mode') || 'mushaf');
  const [meta, setMeta] = useState(null);
  const [pick, setPick] = useState(null);
  const [full, setFull] = useState(null);
  const [fsZoom, setFsZoom] = useState(1);
  const [fsDir, setFsDir] = useState(0);
  const swipe = useRef({ x: 0, y: 0, t: 0 });
  const surah = surahs.find((s) => s.n === n);

  useEffect(() => { localStorage.setItem('qb2.zoom', String(zoom)); }, [zoom]);
  useEffect(() => { localStorage.setItem('qb2.mode', mode); }, [mode]);
  useEffect(() => { document.title = surah ? `${surah.name_ar} — قاوم بجد` : 'قاوم بجد'; }, [surah]);
  useEffect(() => {
    let alive = true;
    getMeta().then((m) => { if (alive) setMeta(m); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  // Only the current page and its two neighbours are ever in the DOM.
  const onSwipeStart = (event) => {
    const point = event.touches ? event.touches[0] : event;
    swipe.current = { x: point.clientX, y: point.clientY, t: Date.now() };
  };

  const onSwipeEnd = (event) => {
    const point = event.changedTouches ? event.changedTouches[0] : event;
    const dx = point.clientX - swipe.current.x;
    const dy = point.clientY - swipe.current.y;
    if (fsZoom > 1) return;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    turnPage(dx < 0 ? 1 : -1);
  };

  const turnPage = (dir) => {
    if (!full) return;
    const idx = pages.indexOf(full);
    const nextPage = pages[idx + dir];
    if (!nextPage) return;
    setFsDir(dir);
    window.setTimeout(() => { setFull(nextPage); setFsDir(0); }, 170);
  };

  useEffect(() => {
    if (!full) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setFull(null);
      if (event.key === 'ArrowLeft') turnPage(1);
      if (event.key === 'ArrowRight') turnPage(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full]);

  if (!surah) return <p className="muted center">السورة مش موجودة.</p>;
  const summary = surahSummary(surah, pageRatings, surahRatings);
  const pages = surahPages(surah);
  const fsIdx = full ? pages.indexOf(full) : -1;
  const fsWindow = fsIdx < 0 ? [] : [pages[fsIdx - 1] || null, pages[fsIdx], pages[fsIdx + 1] || null];
  const prev = surahs.find((s) => s.n === n - 1);
  const next = surahs.find((s) => s.n === n + 1);
  const verse = pick && meta ? findVerse(pick.list, pick.s, pick.a) : null;

  return (
    <section className="surah-view">
      <div className="surah-head">
        <button type="button" className="ghost-btn" onClick={() => navigate('#/')}>→ كل السور</button>
        <div className="surah-title">
          <h1>سورة {surah.name_ar}</h1>
          <p>{surah.name_en} · {surah.ayat} آية · صفحة {surah.page_from}–{surah.page_to}</p>
        </div>
        <div className="surah-rate">
          <Stars value={summary.stars} onChange={(v) => setSurahRating(surah.n, v)} size={22} label={`تقييم سورة ${surah.name_ar}`} />
          <span className="muted small">
            {summary.manual ? 'تقييم يدوي' : summary.rated ? `متوسط الصفحات ${summary.avg.toFixed(1)}/10` : 'لسه ما قيّمتش'}
          </span>
        </div>
      </div>

      <div className="zoom-bar">
        <div className="mode-toggle" role="group" aria-label="طريقة العرض">
          <button type="button" className={`ghost-btn small ${mode === 'mushaf' ? 'on' : ''}`} onClick={() => setMode('mushaf')}>صفحة المصحف</button>
          <button type="button" className={`ghost-btn small ${mode === 'text' ? 'on' : ''}`} onClick={() => setMode('text')}>وضع النص</button>
        </div>
        <span>حجم الصفحة</span>
        <button type="button" className="icon-btn" onClick={() => setZoom((z) => Math.max(50, z - 25))} aria-label="تصغير">−</button>
        <strong>{zoom}%</strong>
        <button type="button" className="icon-btn" onClick={() => setZoom((z) => Math.min(400, z + 25))} aria-label="تكبير">+</button>
        <button type="button" className="ghost-btn small" onClick={() => setZoom(100)}>افتراضي</button>
      </div>

      {mode === 'text' ? (
        <p className="mode-hint">اضغط على أي كلمة في الآية يطلع لك تفسيرها، والكلمة تتظلل.</p>
      ) : (
        <p className="mode-hint">اضغط على الصفحة تفتحها ملء الشاشة، وجوّاها اضغط على أي آية يطلع لك تفسيرها.</p>
      )}

      <div className="pages">
        {pages.map((p) => (
          <PageBlock
            key={`${p}-${mode}`}
            page={p}
            zoom={zoom}
            mode={mode}
            meta={meta}
            pick={pick}
            onPickVerse={(s, a, list) => setPick({ s, a, word: 0, list })}
            onPickWord={(s, a, word, list) => setPick({ s, a, word, list })}
            onOpenPage={(p) => { setFsZoom(1); setFull(p); }}
          />
        ))}
      </div>

      <div className="surah-nav">
        {prev ? <button type="button" className="ghost-btn" onClick={() => navigate(`#/surah/${prev.n}`)}>→ {prev.name_ar}</button> : <span />}
        {next ? <button type="button" className="ghost-btn" onClick={() => navigate(`#/surah/${next.n}`)}>{next.name_ar} ←</button> : <span />}
      </div>

      {full ? (
        <div className="fs-wrap" role="dialog" aria-modal="true" aria-label={`صفحة ${full} ملء الشاشة`}>
          <button type="button" className="fs-close" onClick={() => setFull(null)} aria-label="إغلاق">✕</button>
          <p className="fs-hint" key={`hint-${full}`}>اضغط على أي آية يطلع تفسيرها · اسحب لتقليب الصفحات</p>
          <span className="fs-pos">{full}</span>
          <div
            className="fs-pager"
            onTouchStart={onSwipeStart}
            onTouchEnd={onSwipeEnd}
            onMouseDown={onSwipeStart}
            onMouseUp={onSwipeEnd}
          >
            <div className={`fs-track ${fsDir > 0 ? 'to-next' : fsDir < 0 ? 'to-prev' : ''} ${fsZoom > 1 ? 'zoomed' : ''}`}>
              {fsWindow.map((p, i) => (
                <div className="fs-slide" key={`fs-${i}-${p || 'none'}`}>
                  {p ? (
                    <FsPage
                      page={p}
                      meta={meta}
                      active={pick}
                      zoom={fsZoom}
                      onPickVerse={(s2, a2, list) => setPick({ s: s2, a: a2, word: 0, list })}
                      onDoubleTap={() => setFsZoom((z) => (z > 1 ? 1 : 1.8))}
                    />
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {verse ? (
        <VerseSheet
          verse={verse}
          meta={meta}
          pick={pick}
          onPickWord={(word) => setPick({ ...pick, word })}
          onClose={() => setPick(null)}
        />
      ) : null}
    </section>
  );
}

// One page inside the immersive reader: the real mushaf page, full bleed,
// with its ayahs tappable and a double tap to zoom.
function FsPage({ page, meta, active, onPickVerse, onDoubleTap }) {
  const [verses, setVerses] = useState(null);
  useEffect(() => {
    if (!meta) return undefined;
    let alive = true;
    getPageVerses(meta, page).then((list) => { if (alive) setVerses(list); }).catch(() => {});
    return () => { alive = false; };
  }, [meta, page]);
  return (
    <div
      className="fs-page"
      onDoubleClick={onDoubleTap}
    >
      <MushafSvg page={page} active={active} onPickVerse={(s, a) => onPickVerse(s, a, verses)} />
    </div>
  );
}
