import { wordsOf } from '../lib/quran.js';

// Text mode for one mushaf page: every word is its own tap target.
export default function PageText({ verses, pick, onPickWord, loading }) {
  if (loading) return <div className="text-loading">بنحمّل نص الصفحة…</div>;
  if (!verses || !verses.length) return null;
  return (
    <div className="page-text">
      {verses.map((verse) => (
        <p key={`${verse.s}:${verse.a}`} className="q-verse">
          {wordsOf(verse).map((part, i) => (part.gap ? (
            <span key={`g${i}`}>{part.gap}</span>
          ) : (
            <button
              key={`w${part.n}`}
              type="button"
              className={`q-word${pick && pick.s === verse.s && pick.a === verse.a && pick.word === part.n ? ' is-picked' : ''}`}
              onClick={() => onPickWord(verse.s, verse.a, part.n)}
            >
              {part.text}
            </button>
          )))}
          <span className="q-ayah">{verse.a}</span>
        </p>
      ))}
    </div>
  );
}
