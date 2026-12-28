import { useEffect, useMemo, useState } from 'react';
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
  const [fullVerses, setFullVerses] = useState(null);
  const [fsZoom, setFsZoom] = useState(1);
  const surah = surahs.find((s) => s.n === n);

  useEffect(() => { localStorage.setItem('qb2.zoom', String(zoom)); }, [zoom]);
  useEffect(() => { localStorage.setItem('qb2.mode', mode); }, [mode]);
  useEffect(() => { document.title = surah ? `${surah.name_ar} — قاوم بجد` : 'قاوم بجد'; }, [surah]);
  useEffect(() => {
    let alive = true;
    getMeta().then((m) => { if (alive) setMeta(m); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!full || !meta) return undefined;
    let alive = true;
    setFullVerses(null);
    getPageVerses(meta, full).then((list) => { if (alive) setFullVerses(list); }).catch(() => {});
    return () => { alive = false; };
  }, [full, meta]);

  if (!surah) return <p className="muted center">السورة مش موجودة.</p>;
  const summary = surahSummary(surah, pageRatings, surahRatings);
  const pages = surahPages(surah);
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
          <div className="fs-bar">
            <button type="button" className="icon-btn" onClick={() => setFull(null)} aria-label="إغلاق">✕</button>
            <span className="fs-title">صفحة {full}</span>
            <div className="fs-zoom">
              <button type="button" className="icon-btn" onClick={() => setFsZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))} aria-label="تصغير">−</button>
              <strong>{Math.round(fsZoom * 100)}%</strong>
              <button type="button" className="icon-btn" onClick={() => setFsZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))} aria-label="تكبير">+</button>
            </div>
          </div>
          <p className="fs-hint">اضغط على أي آية يطلع لك تفسيرها</p>
          <div className="fs-stage">
            <div className="fs-page" style={{ transform: `scale(${fsZoom})` }}>
              <MushafSvg
                page={full}
                active={pick}
                onPickVerse={(s, a) => setPick({ s, a, word: 0, list: fullVerses })}
              />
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
