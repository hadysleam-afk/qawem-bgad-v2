import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { Ring } from './ui.jsx';
import { MemorizeSheet, WirdSheet, GoalsSheet } from './LogSheets.jsx';
import {
  ar, BAND_LABEL, dayKey, juzOfPage, lastSevenDays, MEMORISED_MIN, MONTHS, surahOfPage, todayTotals, WEEKDAYS,
} from '../lib/progress.js';

function StreakFlame({ days }) {
  return (
    <span className={`streak-chip ${days > 0 ? 'on' : ''}`}>
      <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
        <path d="M12 2.5c2.6 3.1 1.2 4.7 2.6 6.4 1 1.2 2.6 1.6 2.6 4.1A6.2 6.2 0 016.2 13c0-2.2 1.1-3.4 2.4-4.8C10.3 6.4 11.4 4.9 12 2.5z" fill="currentColor" opacity=".92" />
        <path d="M12 20.5a3.4 3.4 0 01-3.4-3.4c0-2 1.9-3.2 3.4-5.4 1.5 2.2 3.4 3.4 3.4 5.4a3.4 3.4 0 01-3.4 3.4z" fill="#0b1f19" opacity=".28" />
      </svg>
      {days > 0 ? `${ar(days)} ${days === 1 ? 'يوم' : 'أيام'} ورا بعض` : 'ابدأ سلسلتك النهاردة'}
    </span>
  );
}

function TodayRow({ kind, title, done, total, doneNow, detail, onLog }) {
  const percent = total ? Math.min(100, (doneNow / total) * 100) : 0;
  const complete = doneNow >= total;
  return (
    <div className={`today-row ${complete ? 'complete' : ''}`}>
      <span className={`today-ico ${kind}`} aria-hidden="true">
        {kind === 'mem' ? (
          <svg viewBox="0 0 24 24" width="20" height="20"><path d="M5 4.5h9.5A3.5 3.5 0 0118 8v11.5H8.5A3.5 3.5 0 015 16z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="M8.5 8.5h6M8.5 12h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 6.2C10 4.9 7.6 4.4 4.5 4.6v13.2c3.1-.2 5.5.3 7.5 1.6 2-1.3 4.4-1.8 7.5-1.6V4.6c-3.1-.2-5.5.3-7.5 1.6z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="M12 6.2v13.2" stroke="currentColor" strokeWidth="1.5" /></svg>
        )}
      </span>
      <div className="today-body">
        <div className="today-line">
          <strong>{title}</strong>
          <span>{ar(doneNow)} من {ar(total)} {kind === 'mem' ? 'صفحة' : 'صفحة'}</span>
        </div>
        <div className="bar"><span style={{ width: `${percent}%` }} /></div>
        <span className={`today-sub ${detail ? '' : 'muted'}`}>{detail || done}</span>
      </div>
      <button type="button" className={`log-btn ${complete ? 'done' : ''}`} onClick={onLog}>
        {complete ? 'تم ✓' : 'سجّل'}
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
  const top = review.slice(0, 4);
  const percentLabel = ar(Math.round(memorised.percent));
  const juzLabel = memorised.juz < 1 ? 'أقل من جزء' : `حوالي ${ar(Math.round(memorised.juz))} جزء`;

  const memDetail = (log && log.mem && log.mem.length)
    ? log.mem.slice(0, 3).map((page) => {
      const score = pageRatings[String(page)]?.s;
      const surah = surahOfPage(surahs, page);
      return `صفحة ${ar(page)}${score ? ` (${ar(score)}/١٠)` : ''}${surah ? ` — ${surah.name_ar}` : ''}`;
    }).join(' · ') + (log.mem.length > 3 ? ` +${ar(log.mem.length - 3)}` : '')
    : 'لسه ما سجلتش حفظ النهاردة';

  const wirdDetail = (log && log.wird && log.wird.pages)
    ? `من ${ar(Math.min(log.wird.from, log.wird.to))} لـ${ar(Math.max(log.wird.from, log.wird.to))}${log.wird.note ? ` · ${log.wird.note}` : ''}`
    : 'لسه ما سجلتش ورد النهاردة';

  return (
    <>
      <section className="dash-hero">
        <div className="dash-hero-top">
          <Ring percent={memorised.percent} size={132} stroke={11}>
            <strong>{percentLabel}٪</strong>
            <span>من القرآن</span>
          </Ring>
          <div className="dash-hero-copy">
            <span className="eyebrow">حفظك</span>
            <h1>{ar(memorised.memorised)} صفحة محفوظة</h1>
            <p>من {ar(604)} · {juzLabel}</p>
            <StreakFlame days={streak} />
          </div>
        </div>

        <ul className="dash-figures">
          <li>
            <strong>{ar(memorised.memorised)}</strong>
            <span>محفوظة ({ar(MEMORISED_MIN)}+)</span>
          </li>
          <li>
            <strong>{ar(memorised.weak)}</strong>
            <span>محتاجة مراجعة</span>
          </li>
          <li>
            <strong>{ar(memorised.unrated)}</strong>
            <span>لسه ما بدأتش</span>
          </li>
        </ul>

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
          doneNow={totals.memPages}
          total={totals.memGoal}
          done={memDetail}
          detail={memDetail}
          onLog={() => setSheet('mem')}
        />
        <TodayRow
          kind="wird"
          title="الورد"
          doneNow={totals.wirdPages}
          total={totals.wirdGoal}
          done={wirdDetail}
          detail={wirdDetail}
          onLog={() => setSheet('wird')}
        />
      </section>

      <section className="review-card">
        <header className="card-head">
          <div>
            <h2>أولوية المراجعة</h2>
            <span className="muted small">الأقل تقييم الأول</span>
          </div>
          {review.length > 4 ? (
            <button type="button" className="mini-btn" onClick={() => navigate('#/review')}>كل المراجعة ←</button>
          ) : null}
        </header>
        {top.length ? (
          <ul className="review-list">
            {top.map((row) => (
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
          <p className="empty-note">لسه ما قيّمتش صفحات. ابدأ بسورة، وقيّم كل صفحة، والمراجعة هتترتب لوحدها.</p>
        )}
      </section>
      </div>

      {sheet === 'mem' ? <MemorizeSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'wird' ? <WirdSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'goals' ? <GoalsSheet onClose={() => setSheet(null)} /> : null}
    </>
  );
}
