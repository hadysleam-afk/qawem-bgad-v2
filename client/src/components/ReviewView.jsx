import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { ar, BAND_LABEL, juzOfPage } from '../lib/progress.js';

const FILTERS = [
  { id: 'all', label: 'الكل' },
  { id: 'weak', label: 'محتاجة مراجعة' },
  { id: 'near', label: 'قريبة من الإتقان' },
  { id: 'done', label: 'متقنة' },
];

export default function ReviewView({ navigate }) {
  const { review, memorised } = useStore();
  const [filter, setFilter] = useState('all');

  const rows = useMemo(() => review.filter((row) => {
    if (filter === 'weak') return row.score < 8;
    if (filter === 'near') return row.score >= 8 && row.score < 10;
    if (filter === 'done') return row.score >= 10;
    return true;
  }), [review, filter]);

  return (
    <section className="review-view">
      <header className="view-head">
        <button type="button" className="back-btn" onClick={() => navigate('#/')} aria-label="رجوع للرئيسية">→</button>
        <div className="view-title">
          <h1>المراجعة</h1>
          <p className="muted small">{ar(memorised.weak)} محتاجة مراجعة · {ar(memorised.memorised)} محفوظة</p>
        </div>
      </header>

      <div className="chips filter-chips" role="tablist" aria-label="تصفية المراجعة">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            className={`chip ${filter === item.id ? 'on' : ''}`}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {rows.length ? (
        <ul className="review-list full">
          {rows.map((row) => (
            <li key={row.page}>
              <button
                type="button"
                className="review-row"
                onClick={() => navigate(`#/surah/${row.surah ? row.surah.n : 1}/p/${row.page}`)}
              >
                <span className={`score-badge ${row.band}`}>{ar(row.score)}</span>
                <span className="rv-main">
                  <strong>صفحة {ar(row.page)}</strong>
                  <em>
                    {row.surah ? `سورة ${row.surah.name_ar} · ` : ''}الجزء {ar(juzOfPage(row.page))}
                    {row.note ? ` · ${row.note}` : ''}
                  </em>
                </span>
                <span className={`rv-band ${row.band}`}>{BAND_LABEL[row.band]}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-note">
          {review.length ? 'مفيش صفحات في الفلتر ده.' : 'لسه ما قيّمتش صفحات. قيّم صفحة من السورة، والمراجعة هتترتب لوحدها.'}
        </p>
      )}
    </section>
  );
}
