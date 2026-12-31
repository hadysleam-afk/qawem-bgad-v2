import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { Ring } from './ui.jsx';
import { MemorizeSheet, WirdSheet, GoalsSheet } from './LogSheets.jsx';
import { ar, dayKey, juzOfPage, lastSevenDays, MONTHS, surahOfPage, todayTotals, WEEKDAYS } from '../lib/progress.js';

const BookIcon = () => (
  <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
    <path d="M5 4.5h9.5A3.5 3.5 0 0118 8v11.5H8.5A3.5 3.5 0 015 16z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M8.5 8.5h6M8.5 12h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const WirdIcon = () => (
  <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
    <path d="M12 6.2C10 4.9 7.6 4.4 4.5 4.6v13.2c3.1-.2 5.5.3 7.5 1.6 2-1.3 4.4-1.8 7.5-1.6V4.6c-3.1-.2-5.5.3-7.5 1.6z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M12 6.2v13.2" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

function TodayRow({ kind, title, doneNow, total, detail, onLog, icon }) {
  const percent = total ? Math.min(100, (doneNow / total) * 100) : 0;
  const complete = doneNow >= total;
  return (
    <div className={`today-row ${complete ? 'complete' : ''}`}>
      <span className={`today-ico ${kind}`} aria-hidden="true">{icon}</span>
      <div className="today-body">
        <div className="today-line">
          <strong>{title}</strong>
          <span className="today-count"><b>{ar(doneNow)}</b><i>/{ar(total)}</i></span>
        </div>
        <div className="bar"><span style={{ width: `${percent}%` }} /></div>
        {detail ? <span className="today-sub">{detail}</span> : null}
      </div>
      <button type="button" className={`log-btn ${complete ? 'done' : ''}`} onClick={onLog}>
        {complete ? 'تم' : 'سجّل'}
      </button>
    </div>
  );
}

export default function Dashboard({ navigate }) {
  const { memorised, review, streak, logs, goals, pageRatings, surahs } = useStore();
  const [sheet, setSheet] = useState(null);
  const today = useMemo(() => new Date(), []);
  const key = dayKey(today);
  const log = logs[key] || null;
  const totals = todayTotals(log, goals);
  const week = useMemo(() => lastSevenDays(logs, today), [logs, today]);
  const lead = review[0] || null;
  const rest = review.slice(1, 4);
  const percentLabel = ar(Math.round(memorised.percent));
  const juzLabel = memorised.juz < 1 ? 'أقل من جزء' : `حوالي ${ar(Math.round(memorised.juz))} جزء`;

  const memDetail = (log && log.mem && log.mem.length)
    ? log.mem.slice(0, 2).map((page) => {
      const score = pageRatings[String(page)]?.s;
      return `صفحة ${ar(page)}${score ? ` · ${ar(score)}/${ar(10)}` : ''}`;
    }).join(' · ') + (log.mem.length > 2 ? ` · +${ar(log.mem.length - 2)}` : '')
    : '';

  const wirdDetail = (log && log.wird && log.wird.pages)
    ? `من ${ar(Math.min(log.wird.from, log.wird.to))} لـ${ar(Math.max(log.wird.from, log.wird.to))}`
    : '';

  return (
    <>
      <section className="hero-card">
        <div className="hero-top">
          <Ring percent={memorised.percent} size={118} stroke={9}>
            <strong>{percentLabel}٪</strong>
            <span>من القرآن</span>
          </Ring>
          <div className="hero-copy">
            <h1>{ar(memorised.memorised)} صفحة محفوظة</h1>
            <p>من {ar(604)} · {juzLabel}</p>
            <div className="hero-streak">
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                <path d="M12 2.5c2.6 3.1 1.2 4.7 2.6 6.4 1 1.2 2.6 1.6 2.6 4.1A6.2 6.2 0 016.2 13c0-2.2 1.1-3.4 2.4-4.8C10.3 6.4 11.4 4.9 12 2.5z" fill="currentColor" />
              </svg>
              {streak > 0 ? `${ar(streak)} ${streak === 1 ? 'يوم' : 'أيام'} متتابعة` : 'لسه ما بدأتش سلسلة'}
            </div>
          </div>
        </div>

        <div className="hero-figures">
          <div><b>{ar(memorised.weak)}</b><span>للمراجعة</span></div>
          <div><b>{ar(memorised.unrated)}</b><span>لسه فاضلة</span></div>
          <div><b>{ar(memorised.rated)}</b><span>مقيّمة</span></div>
        </div>

        <ol className="week-strip" aria-label="آخر سبع أيام">
          {week.map((day) => (
            <li key={day.key} className={`${day.offset === 0 ? 'today' : ''} ${day.mem ? 'mem' : day.wird ? 'wird' : ''}`}>
              <span className="wd">{day.label}</span>
              <span className="wd-dot" />
            </li>
          ))}
        </ol>
      </section>

      <div className="dash-grid">
        <section className="today-card">
          <header className="card-head">
            <div>
              <h2>النهاردة</h2>
              <span className="muted small">{WEEKDAYS[today.getDay()]} {ar(today.getDate())} {MONTHS[today.getMonth()]}</span>
            </div>
            <button type="button" className="mini-btn" onClick={() => setSheet('goals')}>الأهداف</button>
          </header>
          <TodayRow
            kind="mem"
            title="الحفظ"
            icon={<BookIcon />}
            doneNow={totals.memPages}
            total={totals.memGoal}
            detail={memDetail}
            onLog={() => setSheet('mem')}
          />
          <TodayRow
            kind="wird"
            title="الورد"
            icon={<WirdIcon />}
            doneNow={totals.wirdPages}
            total={totals.wirdGoal}
            detail={wirdDetail}
            onLog={() => setSheet('wird')}
          />
        </section>

        <section className="review-card">
          <header className="card-head">
            <div>
              <h2>المراجعة</h2>
              <span className="muted small">الأضعف تقييمًا الأول</span>
            </div>
            {review.length > 4 ? (
              <button type="button" className="mini-btn" onClick={() => navigate('#/review')}>الكل ←</button>
            ) : null}
          </header>

          {lead ? (
            <button
              type="button"
              className="review-lead"
              onClick={() => navigate(`#/surah/${lead.surah ? lead.surah.n : 1}/p/${lead.page}`)}
            >
              <span className={`score-badge ${lead.band}`}>{ar(lead.score)}</span>
              <span className="lead-body">
                <strong>ابدأ بصفحة {ar(lead.page)}</strong>
                <em>{lead.surah ? `سورة ${lead.surah.name_ar} · ` : ''}الجزء {ar(juzOfPage(lead.page))}{lead.note ? ` · ${lead.note}` : ''}</em>
              </span>
              <span className="lead-cta">افتح</span>
            </button>
          ) : (
            <div className="empty-note">
              <p>لسه ما قيّمتش صفحات. ابدأ بسورة، وقيّم كل صفحة، والمراجعة هتترتب لوحدها.</p>
              <button type="button" className="mini-btn" onClick={() => navigate('#/')}>اختار سورة</button>
            </div>
          )}

          {rest.length ? (
            <ul className="review-rest">
              {rest.map((row) => (
                <li key={row.page}>
                  <button type="button" onClick={() => navigate(`#/surah/${row.surah ? row.surah.n : 1}/p/${row.page}`)}>
                    <span className={`score-badge small ${row.band}`}>{ar(row.score)}</span>
                    <span className="rest-main">
                      <strong>صفحة {ar(row.page)}</strong>
                      <em>{row.surah ? row.surah.name_ar : ''} · الجزء {ar(juzOfPage(row.page))}</em>
                    </span>
                    <span className="chev" aria-hidden="true">←</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>

      {sheet === 'mem' ? <MemorizeSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'wird' ? <WirdSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'goals' ? <GoalsSheet onClose={() => setSheet(null)} /> : null}
    </>
  );
}
