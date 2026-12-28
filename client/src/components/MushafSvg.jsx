import { useEffect, useRef, useState } from 'react';
import { pageImage } from './ui.jsx';

// The real mushaf page, inlined so its own ayah areas (ayahPolygon, carrying
// surah + ayah) become tap targets. Falls back to a plain image if inlining fails.
export default function MushafSvg({ page, active, onPickVerse, onReady, onTapPage, interactive = true }) {
  const holder = useRef(null);
  const [html, setHtml] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setHtml('');
    setFailed(false);
    fetch(pageImage(page))
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.text();
      })
      .then((text) => {
        if (!alive) return;
        if (!text.startsWith('<?xml') && !text.startsWith('<svg')) throw new Error('not a page');
        setHtml(text.replace(/^<\?xml[^>]*\?>\s*/, ''));
        onReady?.();
      })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [page]);

  useEffect(() => {
    const root = holder.current;
    if (!root) return;
    root.querySelectorAll('.ayahPolygon').forEach((el) => {
      const on = !!active
        && Number(el.getAttribute('surah')) === active.s
        && Number(el.getAttribute('ayah')) === active.a;
      el.classList.toggle('is-active', on);
    });
  }, [html, active]);

  const onClick = (event) => {
    const poly = event.target.closest ? event.target.closest('.ayahPolygon') : null;
    if (poly && interactive) {
      const s = Number(poly.getAttribute('surah'));
      const a = Number(poly.getAttribute('ayah'));
      if (s && a) { onPickVerse?.(s, a); return; }
    }
    onTapPage?.();
  };

  if (failed) {
    return <img className="ready" src={pageImage(page)} alt={`صفحة ${page} من مصحف المدينة`} decoding="sync" />;
  }

  return (
    <div
      ref={holder}
      className={`page-svg ${html ? 'ready' : 'pending'}`}
      onClick={onClick}
      role="presentation"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
