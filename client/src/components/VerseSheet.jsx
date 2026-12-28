import { useEffect, useRef, useState } from 'react';
import { wordsOf } from '../lib/quran.js';

export default function VerseSheet({ verse, meta, pick, onPickWord, onClose }) {
  const closeRef = useRef(null);
  const [showTr, setShowTr] = useState(false);

  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!verse) return null;
  const src = meta.sources;
  const hasWord = pick && pick.word > 0 && verse.w[pick.word - 1];
  const word = hasWord ? verse.t.slice(verse.w[pick.word - 1][0], verse.w[pick.word - 1][1]) : '';

  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={`تفسير ${verse.suraName} الآية ${verse.a}`}>
      <button type="button" className="sheet-backdrop" aria-label="إغلاق" onClick={onClose} />
      <div className="sheet">
        <header className="sheet-head">
          <div>
            <p className="sheet-title">سورة {verse.suraName} · الآية {verse.a}</p>
            <p className="sheet-sub">
              {hasWord ? <>الكلمة المختارة: <b>{word}</b></> : 'اضغط على أي كلمة في الآية تحت عشان تختارها'}
            </p>
          </div>
          <div className="sheet-actions">
            <button
              type="button"
              className={`tr-toggle ${showTr ? 'on' : ''}`}
              onClick={() => setShowTr((v) => !v)}
              aria-pressed={showTr}
            >
              ترجمة
            </button>
            <button ref={closeRef} type="button" className="sheet-close" onClick={onClose} aria-label="إغلاق">✕</button>
          </div>
        </header>

        <div className="sheet-body">
          <p className="sheet-verse">
            {wordsOf(verse).map((part, i) => (part.gap ? (
              <span key={`g${i}`}>{part.gap}</span>
            ) : (
              <button
                key={`w${part.n}`}
                type="button"
                className={`q-word${pick && pick.word === part.n ? ' is-picked' : ''}`}
                onClick={() => onPickWord(part.n)}
              >
                {part.text}
              </button>
            )))}
            <span className="q-ayah">{verse.a}</span>
          </p>

          <section className="vblock">
            <h4>التفسير</h4>
            <p className="vblock-ar">{verse.ar}</p>
            <p className="v-attr" dir="rtl">{src.arabic_yaseer.attribution}</p>
          </section>

          {showTr ? (<section className="vblock" dir="ltr">
            <h4>Rowwad Translation Center (English)</h4>
            <p className="vblock-en">{verse.rw}</p>
            <p className="v-attr" dir="ltr">{src.english_rwwad.displayName}, version {src.english_rwwad.version}. Source: QuranEnc.com</p>
          </section>) : null}

          {showTr ? (<section className="vblock" dir="ltr">
            <h4>Noor International Center (English)</h4>
            <p className="vblock-en">{verse.sh}</p>
            <p className="v-attr" dir="ltr">{src.english_saheeh.displayName}, version {src.english_saheeh.version}. Source: QuranEnc.com</p>
          </section>) : null}

          <p className="sheet-source">النصوص معروضة كما وردت في المصدر دون تعديل. المصدر: QuranEnc.com</p>
        </div>
      </div>
    </div>
  );
}
