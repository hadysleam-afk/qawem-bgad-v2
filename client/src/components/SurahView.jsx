import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore, surahPages, surahSummary } from '../store.jsx';
import { Stars, pageImage } from './ui.jsx';
import PageBlock from './PageBlock.jsx';
import MushafSvg from './MushafSvg.jsx';
import ReaderPage from './ReaderPage.jsx';
import VerseSheet from './VerseSheet.jsx';
import { findVerse, getMeta, getPageVerses, wordsOf } from '../lib/quran.js';
import { ar } from '../lib/progress.js';
import { readLastPage, saveLastPage } from '../lib/ayat.js';

export default function SurahView({ n, focusPage, startPage, navigate }) {
  const { surahs, surahRatings, pageRatings, setSurahRating } = useStore();
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem('qb2.zoom') || 100));
  const [mode, setMode] = useState(() => localStorage.getItem('qb2.mode') || 'mushaf');
  const [meta, setMeta] = useState(null);
  const [pick, setPick] = useState(null);
  const [full, setFull] = useState(null);
  const [fsZoom, setFsZoom] = useState(1);
  // The printed page is the reader; the text page is the optional second way.
  const [fsMode, setFsMode] = useState(() => localStorage.getItem('qb2.fsmode4') || 'image');
  // The how-to line is for the first visits only; once he has used the reader it
  // is just something standing between him and the page.
  const [showHint, setShowHint] = useState(() => !localStorage.getItem('qb2.hintSeen'));
  const dismissHint = () => { localStorage.setItem('qb2.hintSeen', '1'); setShowHint(false); };
  const swipe = useRef({ x: 0, y: 0, active: false, horizontal: null });
  const surah = surahs.find((s) => s.n === n);

  useEffect(() => { localStorage.setItem('qb2.zoom', String(zoom)); }, [zoom]);
  useEffect(() => { localStorage.setItem('qb2.mode', mode); }, [mode]);
  useEffect(() => { localStorage.setItem('qb2.fsmode4', fsMode); }, [fsMode]);
  useEffect(() => { document.title = surah ? `${surah.name_ar} — قاوم بجد` : 'قاوم بجد'; }, [surah]);
  useEffect(() => {
    let alive = true;
    getMeta().then((m) => { if (alive) setMeta(m); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  // Coming from the review list: land on the page itself, not the top.
  useEffect(() => {
    if (!focusPage) return undefined;
    const timers = [120, 420, 900].map((delay) => window.setTimeout(() => {
      const el = document.querySelector(`.page-block[data-page="${focusPage}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, delay));
    return () => timers.forEach((timer) => clearTimeout(timer));
  }, [focusPage, mode, meta]);

  const pages = surah ? surahPages(surah) : [];
  const totalPages = (meta && meta.totalPages) || 604;
  const fsPrevPage = full && full > 1 ? full - 1 : null;
  const fsNextPage = full && full < totalPages ? full + 1 : null;
  // A mushaf turns right-to-left: the page you are on sits in the middle of a
  // three-page strip, the NEXT page lies to its left and the previous one to its
  // right. Moving the finger right carries the current page rightward and brings
  // the next page in from the left, the way a printed page turns.
  const fsWindow = full ? [fsNextPage, full, fsPrevPage] : [];

  // The reader walks the whole mushaf; only three pages are ever mounted.
  // The strip is moved straight on the DOM while the finger is down, so a drag
  // never re-renders React and stays smooth on a mid-range phone.
  const trackRef = useRef(null);
  const drag = useRef({ active: false, x: 0, y: 0, horizontal: null });

  const vw = () => window.innerWidth;

  // Opening the reader pushes one history entry, so the phone's Back button
  // closes the reader and lands back on the surah instead of leaving the app.
  const openReader = (page) => {
    setFsZoom(1);
    setFull(page);
    dismissHint();
    try { window.history.pushState({ qbReader: 1 }, ''); } catch { /* ignore */ }
  };

  // من رابط مباشر (#/read/42) مفيش سجل نرجع له: نقفل على صفحة السورة نفسها.
  const closeFromLink = () => {
    setFull(null);
    if (window.history.state && window.history.state.qbReader) window.history.back();
    else if (startPage) navigate(`#/surah/${n}`);
  };

  // The bar over the page steps back once he stops touching the screen, so the
  // reader looks like a page in the hand rather than an app with controls.
  // كل صفحة يقف عليها بتتسجل، فالتطبيق يرجع يفتح عليها بعدين.
  useEffect(() => {
    if (full) saveLastPage(full);
  }, [full]);

  // فتح من بره (آية اليوم أو «كمّل من حيث وقفت»): المصحف يفتح على الصفحة نفسها.
  const startOpened = useRef(false);
  useEffect(() => {
    if (!startPage || startOpened.current) return;
    startOpened.current = true;
    setFsZoom(1);
    setFull(startPage);
    dismissHint();
  }, [startPage]);

  // فتح السورة نفسها من القائمة: يهبط على آخر صفحة كان فيها جوّاها، مش على أولها.
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || focusPage || startPage || !meta || !n) return undefined;
    const last = readLastPage();
    if (!last) return undefined;
    const owner = surahs.find((s) => last.page >= s.page_from && last.page <= s.page_to);
    if (!owner || owner.n !== n) return undefined;
    resumed.current = true;
    const timers = [200, 700].map((delay) => window.setTimeout(() => {
      const el = document.querySelector(`.page-block[data-page="${last.page}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, delay));
    return () => timers.forEach((timer) => clearTimeout(timer));
  }, [meta, n, focusPage, startPage, surahs]);

  const [chromeDim, setChromeDim] = useState(false);
  useEffect(() => {
    if (!full) { setChromeDim(false); return undefined; }
    let timer = window.setTimeout(() => setChromeDim(true), 3200);
    const wake = () => {
      setChromeDim(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setChromeDim(true), 3200);
    };
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [full]);

  useEffect(() => {
    const onPop = () => setFull((current) => (current ? null : current));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const placeTrack = (x, animate) => {
    const el = trackRef.current;
    if (!el) return;
    el.style.transition = animate ? 'transform .28s cubic-bezier(.22,1,.36,1)' : 'none';
    el.style.transform = `translate3d(${x}px,0,0)`;
  };

  useEffect(() => {
    if (!full) return undefined;
    const html = document.documentElement;
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    const reset = () => { window.scrollTo(0, 0); html.scrollLeft = 0; document.body.scrollLeft = 0; };
    reset();
    requestAnimationFrame(reset);
    placeTrack(-vw(), false);
    return () => { html.style.overflow = ''; document.body.style.overflow = ''; };
  }, [full]);

  useEffect(() => {
    if (!full) return;
    [fsPrevPage, fsNextPage].forEach((p) => {
      if (p) { const img = new Image(); img.src = pageImage(p); }
    });
  }, [full, fsPrevPage, fsNextPage]);

  const onSwipeStart = (event) => {
    const point = event.touches ? event.touches[0] : event;
    drag.current = { active: true, x: point.clientX, y: point.clientY, horizontal: null };
  };

  const onSwipeMove = (event) => {
    const d = drag.current;
    if (!d.active || fsZoom > 1) return;
    const point = event.touches ? event.touches[0] : event;
    const dx = point.clientX - d.x;
    const dy = point.clientY - d.y;
    if (d.horizontal === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      d.horizontal = Math.abs(dx) > Math.abs(dy);
    }
    if (!d.horizontal) return;
    const edge = (dx > 0 && !fsNextPage) || (dx < 0 && !fsPrevPage);
    placeTrack(-vw() + (edge ? dx * 0.25 : dx), false);
  };

  const onSwipeEnd = (event) => {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    const point = event.changedTouches ? event.changedTouches[0] : event;
    const dx = point.clientX - d.x;
    // A swipe that ends on an ayah must not also read as a tap on it.
    if (d.horizontal && Math.abs(dx) > 8) {
      d.suppress = true;
      window.setTimeout(() => { d.suppress = false; }, 400);
    }
    if (d.horizontal && fsZoom <= 1) {
      if (dx > 60 && fsNextPage) return commitTurn(1);
      if (dx < -60 && fsPrevPage) return commitTurn(-1);
    }
    return placeTrack(-vw(), true);
  };

  const commitTurn = (dir) => {
    const next = dir > 0 ? fsNextPage : fsPrevPage;
    if (!next) return undefined;
    const el = trackRef.current;
    const width = vw();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      placeTrack(-width, false);
      setFull(next);
    };
    if (!el) { setFull(next); return undefined; }
    el.style.transition = 'transform .34s cubic-bezier(.22,1,.36,1)';
    el.style.transform = `translate3d(${dir > 0 ? 0 : -2 * width}px,0,0)`;
    el.addEventListener('transitionend', finish, { once: true });
    window.setTimeout(finish, 380);
    return undefined;
  };

  useEffect(() => {
    if (!full) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') closeFromLink();
      if (event.key === 'ArrowRight') commitTurn(1);
      if (event.key === 'ArrowLeft') commitTurn(-1);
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
          <p>
            <span className="num" dir="ltr">{surah.name_en}</span>
            <span className="dot">·</span> {ar(surah.ayat)} آية
            <span className="dot">·</span> صفحة <b className="num" dir="ltr">{ar(surah.page_from)}–{ar(surah.page_to)}</b>
          </p>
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

      {showHint ? (
        <div className="hint-row">
          <p className="mode-hint">
            {mode === 'text'
              ? 'اضغط على أي كلمة في الآية يطلع لك تفسيرها.'
              : 'اضغط على الصفحة تفتحها ملء الشاشة، وجوّاها اضغط على أي آية يطلع لك تفسيرها.'}
          </p>
          <button type="button" className="hint-x" onClick={dismissHint} aria-label="إخفاء التلميح">✕</button>
        </div>
      ) : null}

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
            onOpenPage={openReader}
          />
        ))}
      </div>

      <div className="surah-nav">
        {prev ? <button type="button" className="ghost-btn" onClick={() => navigate(`#/surah/${prev.n}`)}>→ {prev.name_ar}</button> : <span />}
        {next ? <button type="button" className="ghost-btn" onClick={() => navigate(`#/surah/${next.n}`)}>{next.name_ar} ←</button> : <span />}
      </div>

      {full ? (
        <div className={`fs-wrap${chromeDim ? ' chrome-dim' : ''}`} role="dialog" aria-modal="true" aria-label="قراءة المصحف">
          <div className="fs-topbar">
            <button type="button" className="fs-x" onClick={closeFromLink} aria-label="إغلاق">✕</button>
            <div className="fs-zoom">
              <button type="button" onClick={() => setFsZoom((z) => Math.max(1, Math.round((z - 0.25) * 100) / 100))} aria-label="تصغير">−</button>
              <span>{Math.round(fsZoom * 100)}%</span>
              <button type="button" onClick={() => setFsZoom((z) => Math.min(3, Math.round((z + 0.25) * 100) / 100))} aria-label="تكبير">+</button>
            </div>
            <span className="fs-page-no">صفحة {full}</span>
          </div>
          <div
            className="fs-pager"
            style={{ '--fs-zoom': fsZoom }}
            onClickCapture={(event) => {
              if (drag.current.suppress) { event.stopPropagation(); event.preventDefault(); }
            }}
            onTouchStart={onSwipeStart}
            onTouchMove={onSwipeMove}
            onTouchEnd={onSwipeEnd}
            onMouseDown={onSwipeStart}
            onMouseMove={onSwipeMove}
            onMouseUp={onSwipeEnd}
            onMouseLeave={onSwipeEnd}
          >
            <div className="fs-track" ref={trackRef}>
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
  // The printed page is 345x550; size it to whichever of the two the screen
  // runs out of first, so the whole page always fits and nothing is cut.
  const fitRef = useRef(null);
  const [paperSize, setPaperSize] = useState(null);
  useLayoutEffect(() => {
    const el = fitRef.current;
    if (!el) return undefined;
    const measure = () => {
      const cs = getComputedStyle(el);
      const w = el.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0);
      const h = el.clientHeight - parseFloat(cs.paddingTop || 0) - parseFloat(cs.paddingBottom || 0);
      if (!w || !h) return;
      const s = Math.min(w / 345, h / 550);
      setPaperSize({ w: Math.round(345 * s), h: Math.round(550 * s) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const t1 = requestAnimationFrame(measure);
    const t2 = setTimeout(measure, 120);
    const t3 = setTimeout(measure, 400);
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('resize', measure);
    };
  }, []);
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
        <ReaderPage page={page} meta={meta} onPickVerse={(s, a) => onPickVerse(s, a, verses, 0)} />
      </div>
    );
  }
  const scale = Math.max(0.5, Math.min(4, Number(zoom) || 1));
  const paperStyle = paperSize
    ? { width: Math.round(paperSize.w * scale), height: Math.round(paperSize.h * scale) }
    : undefined;
  return (
    <div
      className={`fs-page ${scale > 1 ? 'zoomed' : ''}`}
      onDoubleClick={onDoubleTap}
      ref={fitRef}
    >
      <div className="fs-paper" style={paperStyle}>
        <MushafSvg page={page} active={active} onPickVerse={pickVerse} />
      </div>
    </div>
  );
}

const JUZ_START = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
function juzOfPage(page) {
  let juz = 1;
  for (let i = 0; i < JUZ_START.length; i += 1) if (page >= JUZ_START[i]) juz = i + 1;
  return juz;
}
