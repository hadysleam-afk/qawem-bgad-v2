import { useMemo } from 'react';
import { useStore } from '../store.jsx';
import { ar, juzOfPage } from '../lib/progress.js';

const GROUPS = [
  { id: 'weak', title: 'محتاجة مراجعة', test: (row) => row.score < 7 },
  { id: 'near', title: 'قريبة من الإتقان', test: (row) => row.score >= 7 && row.score < 10 },
  { id: 'done', title: 'متقنة', test: (row) => row.score >= 10 },
];

export default function ReviewView({ navigate }) {
  const { review, memorised } = useStore();

  const groups = useMemo(() => GROUPS
    .map((group) => ({ ...group, rows: review.filter(group.test) }))
    .filter((group) => group.rows.length), [review]);

  // the header counts what the groups below actually show, so the two numbers agree
  const weakCount = groups.find((group) => group.id === 'weak')?.rows.length || 0;

  return (
    <section className="review-view">
      <header className="view-head">
        <button type="button" className="back-btn" onClick={() => navigate('#/')} aria-label="رجوع للرئيسية">→</button>
        <div className="view-title">
          <h1>المراجعة</h1>
          <p className="muted small">{ar(weakCount)} صفحة محتاجة مراجعة · {ar(memorised.memorised)} محفوظة</p>
        </div>
      </header>

      {groups.length ? groups.map((group) => (
        <section key={group.id} className="review-group">
          <h2 className="group-head">
            {group.title}
            <b>{ar(group.rows.length)}</b>
          </h2>
          <ul className="review-list">
            {group.rows.map((row) => (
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
                  <span className="chev" aria-hidden="true">←</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )) : (
        <p className="empty-note">لسه ما قيّمتش صفحات. قيّم صفحة من السورة، والمراجعة هتترتب لوحدها.</p>
      )}
    </section>
  );
}
