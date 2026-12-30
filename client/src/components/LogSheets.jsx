import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { ar, clampPage, dayKey, fromArabic, juzOfPage, nextWirdStart, surahOfPage } from '../lib/progress.js';

// A sheet that rises from the bottom, on the same paper as the rest of the app.
export function Sheet({ title, subtitle, onClose, children }) {
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="sheet-backdrop" onClick={onClose} aria-label="إغلاق" />
      <div className="sheet log-sheet">
        <div className="sheet-head">
          <div>
            <div className="sheet-title">{title}</div>
            {subtitle ? <div className="sheet-sub">{subtitle}</div> : null}
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="إغلاق">✕</button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

function PageStepper({ value, onChange, label }) {
  return (
    <div className="page-stepper">
      <button type="button" className="step-btn" onClick={() => onChange(clampPage(value + 1))} aria-label="الصفحة اللي بعدها">+</button>
      <label className="step-field">
        <span>{label}</span>
        <input
          type="text"
          inputMode="numeric"
          value={ar(value)}
          onChange={(event) => {
            const typed = fromArabic(event.target.value);
            onChange(typed ? clampPage(typed) : 1);
          }}
          aria-label={label}
        />
      </label>
      <button type="button" className="step-btn" onClick={() => onChange(clampPage(value - 1))} aria-label="الصفحة اللي قبلها">−</button>
    </div>
  );
}

// Log what he memorised today: pick the page, rate it, and the log follows the
// rating so the two never disagree.
export function MemorizeSheet({ onClose }) {
  const { surahs, pageRatings, setPageRating, setLog, logs, notify } = useStore();
  const today = dayKey();
  const log = logs[today] || null;
  const loggedPages = (log && log.mem) || [];

  const [page, setPage] = useState(() => {
    if (loggedPages.length) return loggedPages[0];
    const memorised = Object.entries(pageRatings || {})
      .filter(([, entry]) => entry && entry.s >= 8)
      .map(([key]) => Number(key));
    return memorised.length ? clampPage(Math.max(...memorised) + 1) : 1;
  });
  const [score, setScore] = useState(() => (pageRatings[String(page)]?.s || 8));
  const [note, setNote] = useState(() => pageRatings[String(page)]?.n || '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setScore(pageRatings[String(page)]?.s || 8);
    setNote(pageRatings[String(page)]?.n || '');
  }, [page, pageRatings]);

  const surah = surahOfPage(surahs, page);
  const already = loggedPages.includes(page);

  const save = async () => {
    setBusy(true);
    try {
      await setPageRating(page, score, note);
      await setLog(today, { mem: Array.from(new Set([...loggedPages, page])).sort((a, b) => a - b) });
      notify(`اتسجلت صفحة ${ar(page)}`);
      onClose();
    } catch {
      notify('ماحصلش الحفظ، حاول تاني', 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await setLog(today, { mem: loggedPages.filter((p) => p !== page) });
      notify('اتشال تسجيل الصفحة من النهاردة');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title="سجّل حفظ النهاردة" subtitle={surah ? `سورة ${surah.name_ar} · الجزء ${ar(juzOfPage(page))}` : `الجزء ${ar(juzOfPage(page))}`} onClose={onClose}>
      <PageStepper value={page} onChange={setPage} label="رقم الصفحة" />

      <div className="sheet-block">
        <div className="block-head">
          <strong>تقييم الحفظ</strong>
          <span className="muted small">{score >= 10 ? 'متقنة تمامًا' : score >= 8 ? 'محفوظة' : 'محتاجة مراجعة'}</span>
        </div>
        <div className="segments" role="group" aria-label={`تقييم صفحة ${page}`}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              className={`seg ${score >= n ? 'on' : ''} ${n >= 8 ? 'mastery' : ''}`}
              aria-label={`${n} من ١٠`}
              aria-pressed={score === n}
              onClick={() => setScore(n)}
            >
              {ar(n)}
            </button>
          ))}
        </div>
      </div>

      <label className="sheet-field">
        <span>ملاحظة (اختياري)</span>
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="غلطة من آية … لآية … / محتاج مراجعة"
          maxLength={400}
        />
      </label>

      <div className="sheet-actions-row">
        <button type="button" className="primary-btn" onClick={save} disabled={busy}>{busy ? '…' : already ? 'حدّث التسجيل' : 'سجّل'}</button>
        {already ? <button type="button" className="ghost-btn" onClick={remove} disabled={busy}>شيل من النهاردة</button> : null}
      </div>
    </Sheet>
  );
}

// Log the wird: a page range, a count, and an optional note.
export function WirdSheet({ onClose }) {
  const { setLog, logs, goals, notify } = useStore();
  const today = dayKey();
  const log = logs[today] || null;
  const start = (log && log.wird && log.wird.from) || nextWirdStart(logs);
  const [from, setFrom] = useState(start);
  const [to, setTo] = useState((log && log.wird && log.wird.to) || clampPage(start + goals.wird - 1));
  const [note, setNote] = useState((log && log.wird && log.wird.note) || '');
  const [busy, setBusy] = useState(false);
  const pages = Math.abs(to - from) + 1;

  const preset = (count) => setTo(clampPage(from + count - 1));

  const save = async () => {
    setBusy(true);
    try {
      await setLog(today, { wird: { from, to, pages, note } });
      notify(`اتسجل ورد ${ar(pages)} صفحة`);
      onClose();
    } catch {
      notify('ماحصلش الحفظ، حاول تاني', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title="سجّل ورد النهاردة" subtitle={`${ar(pages)} صفحة${from !== to ? ` · من ${ar(Math.min(from, to))} لـ${ar(Math.max(from, to))}` : ''}`} onClose={onClose}>
      <div className="wird-range">
        <PageStepper value={from} onChange={setFrom} label="من صفحة" />
        <PageStepper value={to} onChange={setTo} label="لصفحة" />
      </div>
      <div className="preset-row">
        {[1, 5, 10, 20].map((n) => (
          <button key={n} type="button" className={`chip ${pages === n ? 'on' : ''}`} onClick={() => preset(n)}>{ar(n)} صفحة</button>
        ))}
      </div>
      <label className="sheet-field">
        <span>ملاحظة (اختياري)</span>
        <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="ورد المراجعة / تثبيت / تجويد" maxLength={400} />
      </label>
      <div className="sheet-actions-row">
        <button type="button" className="primary-btn" onClick={save} disabled={busy}>{busy ? '…' : 'سجّل الورد'}</button>
      </div>
    </Sheet>
  );
}

// Two numbers he sets once: how much he memorises a day and how much he reads.
export function GoalsSheet({ onClose }) {
  const { goals, setGoals, notify } = useStore();
  const [mem, setMem] = useState(goals.mem);
  const [wird, setWird] = useState(goals.wird);

  const save = () => {
    setGoals({ mem, wird });
    notify('اتحفظت الأهداف');
    onClose();
  };

  return (
    <Sheet title="أهدافك اليومية" subtitle="الأرقام دي هي اللي بتظهر في «النهاردة»" onClose={onClose}>
      <div className="goal-row">
        <div>
          <strong>الحفظ</strong>
          <span className="muted small">صفحة في اليوم</span>
        </div>
        <div className="counter">
          <button type="button" onClick={() => setMem((v) => Math.max(1, v - 1))} aria-label="أقل">−</button>
          <span>{ar(mem)}</span>
          <button type="button" onClick={() => setMem((v) => Math.min(20, v + 1))} aria-label="أكتر">+</button>
        </div>
      </div>
      <div className="goal-row">
        <div>
          <strong>الورد</strong>
          <span className="muted small">صفحة مراجعة في اليوم</span>
        </div>
        <div className="counter">
          <button type="button" onClick={() => setWird((v) => Math.max(1, v - 1))} aria-label="أقل">−</button>
          <span>{ar(wird)}</span>
          <button type="button" onClick={() => setWird((v) => Math.min(200, v + 1))} aria-label="أكتر">+</button>
        </div>
      </div>
      <div className="sheet-actions-row">
        <button type="button" className="primary-btn" onClick={save}>احفظ الأهداف</button>
      </div>
    </Sheet>
  );
}
