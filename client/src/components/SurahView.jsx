import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, surahPages, surahSummary } from '../store.jsx';
import { Stars } from './ui.jsx';
import PageBlock from './PageBlock.jsx';
import MushafSvg from './MushafSvg.jsx';
import VerseSheet from './VerseSheet.jsx';
import { findVerse, getMeta, getPageVerses, wordsOf } from '../lib/quran.js';

export default function SurahView({ n, navigate }) {
  const { surahs, surahRatings, pageRatings, setSurahRating } = useStore();
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem('qb2.zoom') || 100));
  const [mode, setMode] = useState(() => localStorage.getItem('qb2.mode') || 'mushaf');
  const [meta, setMeta] = useState(null);
  const [pick, setPick] = useState(null);
  const [full, setFull] = useState(null);
  const [fsZoom, setFsZoom] = useState(1);
  const [fsMode, setFsMode] = useState(() => localStorage.getItem('qb2.fsmode') || 'text');
  const [fsDrag, setFsDrag] = useState(0);
  const [fsAnim, setFsAnim] = useState(false);
  const swipe = useRef({ x: 0, y: 0, active: false, horizontal: null });
  const surah = surahs.find((s) => s.n === n);

  useEffect(() => { localStorage.setItem('qb2.zoom', String(zoom)); }, [zoom]);
  useEffect(() => { localStorage.setItem('qb2.mode', mode); }, [mode]);
  useEffect(() => { localStorage.setItem('qb2.fsmode', fsMode); }, [fsMode]);
  useEffect(() => { document.title = surah ? `${surah.name_ar} — قاوم بجد` : 'قاوم بجد'; }, [surah]);
  useEffect(() => {
    let alive = true;
    getMeta().then((m) => { if (alive) setMeta(m); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const pages = surah ? surahPages(surah) : [];
  const totalPages = (meta && meta.totalPages) || 604;
  const fsPrevPage = full && full > 1 ? full - 1 : null;
  const fsNextPage = full && full < totalPages ? full + 1 : null;
  // Slides laid out left-to-right as [previous, current, next]. A finger that
  // moves right pulls the next page in from the right; a finger that moves left
  // pulls the previous page in from the left. The page always follows the hand.
  const fsWindow = full ? [fsPrevPage, full, fsNextPage] : [];

  // The reader walks the whole mushaf; only three pages are ever mounted.
  const onSwipeStart = (event) => {
    const point = event.touches ? event.touches[0] : event;
    swipe.current = { x: point.clientX, y: point.clientY, active: true, horizontal: null };
    setFsAnim(false);
  };

  const onSwipeMove = (event) => {
    if (!swipe.current.active || fsZoom > 1) return;
    const point = event.touches ? event.touches[0] : event;
    const dx = point.clientX - swipe.current.x;
    const dy = point.clientY - swipe.current.y;
    if (swipe.current.horizontal === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      swipe.current.horizontal = Math.abs(dx) > Math.abs(dy);
    }
    if (swipe.current.horizontal) {
      const edge = (dx > 0 && !fsNextPage) || (dx < 0 && !fsPrevPage);
      setFsDrag(edge ? dx * 0.25 : dx);
    }
  };

  const onSwipeEnd = (event) => {
    if (!swipe.current.active) return;
    const point = event.changedTouches ? event.changedTouches[0] : event;
    const dx = point.clientX - swipe.current.x;
    const horizontal = swipe.current.horizontal;
    swipe.current.active = false;
    if (!horizontal || fsZoom > 1) { setFsDrag(0); return; }
    if (dx > 60 && fsNextPage) return commitTurn(1);
    if (dx < -60 && fsPrevPage) return commitTurn(-1);
    setFsAnim(true);
    setFsDrag(0);
  };

  const commitTurn = (dir) => {
    const next = dir > 0 ? fsNextPage : fsPrevPage;
    if (!next) return;
    setFsAnim(true);
    setFsDrag(dir > 0 ? window.innerWidth : -window.innerWidth);
    window.setTimeout(() => { setFull(next); setFsDrag(0); setFsAnim(false); }, 300);
  };

  useEffect(() => {
    if (!full) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') { setFull(null); navigate('#/'); }
      if (event.key === 'ArrowLeft') commitTurn(1);
      if (event.key === 'ArrowRight') commitTurn(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full, fsNextPage, fsPrevPage]);

  if (!surah) return <p className="muted center">السورة مش موجودة.</p>;
  const summary = surahSummary(surah, pageRatings, surahRatings);
  const prev = surahs.find((s) => s.n === n - 1);
  const next = surahs.find((s) => s.n === n + 1);
  const verse = pick && meta ? findVerse(pick.list, pick.s, pick.a) : null;

  const pageSurahName = (page) => {
    const seg = meta && meta.pages && meta.pages[page - 1];
    const num = seg && seg[0] ? seg[0][0] : null;
    const found = num ? surahs.find((x) => x.n === num) : null;
    return found ? found.name_ar : '';
  };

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
        <div className="segmented" role="group" aria-label="طريقة العرض">
          <button type="button" className={mode === 'mushaf' ? 'on' : ''} onClick={() => setMode('mushaf')}>صفحة المصحف</button>
          <button type="button" className={mode === 'text' ? 'on' : ''} onClick={() => setMode('text')}>وضع النص</button>
        </div>
        <div className="zoom-group">
          <button type="button" className="zoom-btn" onClick={() => setZoom((z) => Math.max(50, z - 25))} aria-label="تصغير">−</button>
          <span className="zoom-val">{zoom}%</span>
          <button type="button" className="zoom-btn" onClick={() => setZoom((z) => Math.min(400, z + 25))} aria-label="تكبير">+</button>
        </div>
        <button type="button" className="reset-btn" onClick={() => setZoom(100)} aria-label="حجم افتراضي">⟲</button>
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
        <div className="fs-wrap" role="dialog" aria-modal="true" aria-label="قراءة المصحف">
          <button type="button" className="fs-close" onClick={() => { setFull(null); navigate('#/'); }} aria-label="إغلاق">✕</button>
          <button
            type="button"
            className="fs-mode"
            onClick={() => setFsMode((m) => (m === 'text' ? 'image' : 'text'))}
            aria-label={fsMode === 'text' ? 'اعرض صورة الصفحة' : 'اعرض نص الصفحة'}
          >
            {fsMode === 'text' ? 'صورة' : 'نص'}
          </button>
          <div className="fs-info">
            <span>الجزء {juzOfPage(full)}</span>
            <span>{full}</span>
            <span>{pageSurahName(full)}</span>
          </div>
          <div
            className="fs-pager"
            onTouchStart={onSwipeStart}
            onTouchMove={onSwipeMove}
            onTouchEnd={onSwipeEnd}
            onMouseDown={onSwipeStart}
            onMouseMove={onSwipeMove}
            onMouseUp={onSwipeEnd}
            onMouseLeave={onSwipeEnd}
          >
            <div
              className={`fs-track ${fsAnim ? 'animating' : ''}`}
              style={{ transform: `translateX(calc(-100vw - ${fsDrag}px))` }}
            >
              {fsWindow.map((p, i) => (
                <div className="fs-slide" key={`fs-${i}-${p || 'none'}`}>
                  {p ? (
                    <FsPage
                      page={p}
                      meta={meta}
                      active={pick}
                      onPickVerse={(s2, a2, list) => setPick({ s: s2, a: a2, word: 0, list })}
                      onDoubleTap={() => setFsZoom((z) => (z > 1 ? 1 : 1.6))}
                      zoom={fsZoom}
                      mode={fsMode}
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
function FsPage({ page, meta, active, onPickVerse, onDoubleTap, zoom, mode }) {
  const [verses, setVerses] = useState(null);
  useEffect(() => {
    if (!meta) return undefined;
    let alive = true;
    setVerses(null);
    getPageVerses(meta, page).then((list) => { if (alive) setVerses(list); }).catch(() => {});
    return () => { alive = false; };
  }, [meta, page]);

  // Never open an empty sheet: if this page's ayah text is not loaded yet,
  // fetch it first and open with the real list.
  const pickVerse = (s, a) => {
    if (verses) { onPickVerse(s, a, verses); return; }
    if (!meta) return;
    getPageVerses(meta, page).then((list) => onPickVerse(s, a, list)).catch(() => {});
  };
  if (mode === 'text') {
    return (
      <div className="fs-page fs-page-text">
        <FsText
          verses={verses}
          active={active}
          onPickWord={(s, a, word) => onPickVerse(s, a, verses, word)}
        />
      </div>
    );
  }
  return (
    <div
      className={`fs-page ${zoom > 1 ? 'zoomed' : ''}`}
      onDoubleClick={onDoubleTap}
    >
      <MushafSvg page={page} active={active} onPickVerse={pickVerse} />
    </div>
  );
}

// The reader's text page: the same words as the printed page, set large enough
// to read from a phone at arm's length, filling the screen from top to bottom.
function FsText({ verses, active, onPickWord }) {
  if (!verses) return <div className="fs-text-loading">…</div>;
  if (!verses.length) return <div className="fs-text-loading">الصفحة مش موجودة.</div>;
  return (
    <div className="fs-text">
      {verses.map((verse) => (
        <p key={`${verse.s}:${verse.a}`} className="q-verse fs-verse">
          {verse.a === 1 ? <span className="fs-surah">{verse.suraName}</span> : null}
          {wordsOf(verse).map((part, i) => (part.gap ? (
            <span key={`g${i}`}>{part.gap}</span>
          ) : (
            <button
              key={`w${part.n}`}
              type="button"
              className={`q-word${active && active.s === verse.s && active.a === verse.a && active.word === part.n ? ' is-picked' : ''}`}
              onClick={() => onPickWord(verse.s, verse.a, part.n)}
            >
              {part.text}
            </button>
          )))}
          {'\u00a0'}
          <span className="q-ayah">{verse.a}</span>
        </p>
      ))}
    </div>
  );
}

const JUZ_START = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
function juzOfPage(page) {
  let juz = 1;
  for (let i = 0; i < JUZ_START.length; i += 1) if (page >= JUZ_START[i]) juz = i + 1;
  return juz;
}
