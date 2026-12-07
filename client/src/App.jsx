import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore, surahPages, surahSummary } from './store.jsx';
import { api } from './api.js';
import { Stars, Ring, Toast, Modal, BrandMark, pageImage } from './components/ui.jsx';

function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash || '#/');
  useEffect(() => {
    const onChange = () => setHash(window.location.hash || '#/');
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const navigate = useCallback((to) => {
    window.location.hash = to;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);
  const match = hash.match(/^#\/surah\/(\d{1,3})/);
  return { route: match ? { name: 'surah', n: Number(match[1]) } : { name: 'home' }, navigate };
}

function Header({ onAccount, navigate }) {
  const { user, syncState, theme, setTheme } = useStore();
  return (
    <header className="site-header">
      <div className="header-inner">
        <button type="button" className="brand" onClick={() => navigate('#/')} aria-label="قاوم بجد — الرئيسية">
          <BrandMark />
          <span className="brand-text">
            <strong>قاوم بجد</strong>
            <em>الجنة تستاهل</em>
          </span>
        </button>
        <div className="header-side">
          <span className="signature">
            <span className="sig-name">هادي سليم</span>
            <span className="sig-ayah">يَا يَحْيَىٰ خُذِ الْكِتَابَ بِقُوَّةٍ</span>
          </span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
            title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
          >
            {theme === 'dark' ? (
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 019.5 4 8.5 8.5 0 1020 14.5z" fill="currentColor" /></svg>
            )}
          </button>
          <button type="button" className="account-btn" onClick={onAccount}>
            {user ? (
              <>
                <span className="avatar">{(user.name || user.email).trim().charAt(0).toUpperCase()}</span>
                <span className="account-label">{user.name || user.email.split('@')[0]}</span>
              </>
            ) : (
              <span className="account-label">حسابي</span>
            )}
            {syncState === 'error' && <span className="sync-dot" title="فيه تقييمات لسه ما اتزامنتش" />}
          </button>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  const { stats } = useStore();
  return (
    <section className="hero">
      <div className="hero-copy">
        <h1>كم صفحة حفظتها من المصحف؟</h1>
        <p>
          قيّم كل صفحة من ١ لـ١٠، وشوف نسبة ما حفظته من القرآن، وأي سورة محتاجة مراجعة.
          التقييم بيتحفظ على جهازك، وبيتزامن بين أجهزتك لما تسجل دخول.
        </p>
        <div className="hero-stats">
          <div><strong>{stats.juz.toFixed(1)}</strong><span>جزء مكافئ</span></div>
          <div><strong>{stats.quarters.toFixed(0)}</strong><span>ربع مكافئ</span></div>
          <div><strong>{stats.rated}</strong><span>صفحة مقيّمة</span></div>
          <div><strong>{stats.mastered}</strong><span>صفحة متقنة</span></div>
        </div>
      </div>
      <Ring percent={stats.percent}>
        <strong>{stats.percent.toFixed(1)}%</strong>
        <span>من القرآن</span>
      </Ring>
    </section>
  );
}

const FILTERS = [
  { id: 'all', label: 'كل السور' },
  { id: 'done', label: 'متقنة' },
  { id: 'started', label: 'بدأت فيها' },
  { id: 'new', label: 'لسه ما بدأتش' },
];

function Home({ navigate }) {
  const { surahs, pageRatings, surahRatings, setSurahRating, ready } = useStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const cards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return surahs
      .map((s) => ({ surah: s, summary: surahSummary(s, pageRatings, surahRatings) }))
      .filter(({ surah, summary }) => {
        if (q) {
          const hay = `${surah.name_ar} ${surah.name_en} ${surah.n}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (filter === 'done') return summary.avg >= 9;
        if (filter === 'started') return summary.rated > 0 && summary.avg < 9;
        if (filter === 'new') return summary.rated === 0;
        return true;
      });
  }, [surahs, pageRatings, surahRatings, query, filter]);

  return (
    <>
      <Hero />
      <section className="toolbar">
        <div className="search">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="دوّر باسم السورة أو رقمها" aria-label="بحث" />
        </div>
        <div className="chips" role="tablist" aria-label="تصفية">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} className={`chip ${filter === f.id ? 'on' : ''}`} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {!ready && <p className="muted center">بنحمّل السور…</p>}

      <section className="grid">
        {cards.map(({ surah, summary }) => (
          <article key={surah.n} className="card">
            <button type="button" className="card-main" onClick={() => navigate(`#/surah/${surah.n}`)}>
              <span className="card-num">{surah.n}</span>
              <span className="card-title">
                <strong>{surah.name_ar}</strong>
                <em>{surah.name_en} · {surah.ayat} آية · {surah.place === 'makkah' ? 'مكية' : 'مدنية'}</em>
              </span>
              <span className="card-pages">صفحة {surah.page_from}–{surah.page_to}</span>
            </button>
            <div className="card-foot">
              <div className="card-stars">
                <Stars value={summary.stars} onChange={(v) => setSurahRating(surah.n, v)} size={17} label={`تقييم سورة ${surah.name_ar}`} />
                <span className={`tag ${summary.manual ? 'manual' : ''}`}>{summary.manual ? 'تقييمك' : summary.rated ? 'من الصفحات' : 'لسه'}</span>
              </div>
              <div className="bar" title={`${summary.rated} من ${summary.pages} صفحة مقيّمة`}>
                <span style={{ width: `${Math.min(100, summary.percent)}%` }} />
              </div>
            </div>
          </article>
        ))}
      </section>
      {ready && !cards.length && <p className="muted center">مفيش سورة بالفلتر ده.</p>}
    </>
  );
}

const JUZ_START = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
function juzOf(page) {
  let juz = 1;
  for (let i = 0; i < JUZ_START.length; i += 1) if (page >= JUZ_START[i]) juz = i + 1;
  return juz;
}

function PageBlock({ page, zoom }) {
  const { pageRatings, setPageRating } = useStore();
  const entry = pageRatings[String(page)] || { s: 0, n: '' };
  const [note, setNote] = useState(entry.n || '');
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef(null);
  const saveTimer = useRef(null);

  // Decode before showing so a large mushaf page never flashes an empty white box.
  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    let cancelled = false;
    const mark = () => { if (!cancelled) setLoaded(true); };
    if (typeof img.decode === 'function') img.decode().then(mark).catch(mark);
    else if (img.complete) mark();
    return () => { cancelled = true; };
  }, [page]);

  useEffect(() => { setNote(entry.n || ''); }, [entry.n]);

  const onNote = (value) => {
    setNote(value);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => setPageRating(page, entry.s, value), 700);
  };

  return (
    <figure className="page-block">
      <div className={`page-frame ${loaded || broken ? 'ready' : 'pending'}`} style={{ width: `${zoom}%` }}>
        <div className="page-banner">
          <span className="pb-juz">الجزء {juzOf(page)}</span>
          <span className="pb-page">{page}</span>
        </div>
        <div className="page-sheet">
        {broken ? (
          <div className="page-broken">تعذّر تحميل الصفحة {page}. <button type="button" onClick={() => setBroken(false)}>حاول تاني</button></div>
        ) : (
          <img
            ref={imgRef}
            src={pageImage(page)}
            alt={`صفحة ${page} من مصحف المدينة`}
            loading={page <= 2 ? 'eager' : 'lazy'}
            decoding="sync"
            className={loaded ? 'ready' : 'pending'}
            onLoad={() => setLoaded(true)}
            onError={() => setBroken(true)}
          />
        )}
        </div>
      </div>
      <figcaption className="page-rate">
        <div className="rate-head">
          <span className="rate-label">تقييم الحفظ</span>
          <div className="segments" role="group" aria-label={`تقييم صفحة ${page}`}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                className={`seg ${entry.s >= n ? 'on' : ''} ${n >= 9 ? 'mastery' : ''}`}
                aria-label={`${n} من ١٠`}
                aria-pressed={entry.s === n}
                onClick={() => setPageRating(page, entry.s === n ? 0 : n, note)}
              >
                {n}
              </button>
            ))}
          </div>
          {entry.s > 0 && <span className="rate-value">{entry.s}/10{entry.s >= 9 ? ' · متقنة' : ''}</span>}
        </div>
        {entry.s > 0 && entry.s < 8 && (
          <input
            className="note-input"
            value={note}
            onChange={(e) => onNote(e.target.value)}
            placeholder="ملاحظة سريعة: غلطة من آية … لآية … / محتاج مراجعة"
            maxLength={400}
            aria-label={`ملاحظة صفحة ${page}`}
          />
        )}
      </figcaption>
    </figure>
  );
}

function SurahView({ n, navigate }) {
  const { surahs, surahRatings, pageRatings, setSurahRating } = useStore();
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem('qb2.zoom') || 100));
  const surah = surahs.find((s) => s.n === n);

  useEffect(() => { localStorage.setItem('qb2.zoom', String(zoom)); }, [zoom]);
  useEffect(() => { document.title = surah ? `${surah.name_ar} — قاوم بجد` : 'قاوم بجد'; }, [surah]);

  if (!surah) return <p className="muted center">السورة مش موجودة.</p>;
  const summary = surahSummary(surah, pageRatings, surahRatings);
  const pages = surahPages(surah);
  const prev = surahs.find((s) => s.n === n - 1);
  const next = surahs.find((s) => s.n === n + 1);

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
        <span>حجم الصفحة</span>
        <button type="button" className="icon-btn" onClick={() => setZoom((z) => Math.max(50, z - 25))} aria-label="تصغير">−</button>
        <strong>{zoom}%</strong>
        <button type="button" className="icon-btn" onClick={() => setZoom((z) => Math.min(400, z + 25))} aria-label="تكبير">+</button>
        <button type="button" className="ghost-btn small" onClick={() => setZoom(100)}>افتراضي</button>
      </div>

      <div className="pages">
        {pages.map((p) => <PageBlock key={p} page={p} zoom={zoom} />)}
      </div>

      <div className="surah-nav">
        {prev ? <button type="button" className="ghost-btn" onClick={() => navigate(`#/surah/${prev.n}`)}>→ {prev.name_ar}</button> : <span />}
        {next ? <button type="button" className="ghost-btn" onClick={() => navigate(`#/surah/${next.n}`)}>{next.name_ar} ←</button> : <span />}
      </div>
    </section>
  );
}

function AccountPanel({ onClose }) {
  const { user, logout, register, login, refresh, notify, syncState } = useStore();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [recovery, setRecovery] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [newCode, setNewCode] = useState('');
  const [confirmDelete, setConfirmDelete] = useState('');

  const run = async (fn) => {
    setBusy(true); setError('');
    try { await fn(); } finally { setBusy(false); }
  };

  const exportBackup = async () => {
    try {
      const data = user ? await api.backup() : {
        version: 2,
        exportedAt: new Date().toISOString(),
        pages: Object.entries(JSON.parse(localStorage.getItem('qawem-bgad.v2') || '{}').pages || {}).map(([p, v]) => [Number(p), v.s, v.n || '']),
        surahs: Object.entries(JSON.parse(localStorage.getItem('qawem-bgad.v2') || '{}').surahs || {}).map(([s, v]) => [Number(s), v]),
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `qawem-bgad-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('اتنزّل ملف النسخة الاحتياطية');
    } catch (e) { setError(e.message || 'تعذّر التصدير'); }
  };

  const importBackup = async (file) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!Array.isArray(data.pages) && !Array.isArray(data.surahs)) throw new Error('الملف مش نسخة احتياطية صحيحة');
      // نسخة التطبيق القديم (qawem-bgad.pages.dev) كانت بتصدّر الصفحات كـ {page, rating}
      // والملاحظات في كائن منفصل. نحوّلها للصيغة الجديدة [صفحة، تقييم، ملاحظة].
      if (Array.isArray(data.pages) && data.pages.length && data.pages[0] && !Array.isArray(data.pages[0])) {
        const notes = data.notes && typeof data.notes === 'object' ? data.notes : {};
        data.pages = data.pages.map((row) => {
          const p = Number(row?.page);
          const s = Number(row?.rating);
          const note = notes[p]?.text || '';
          return [p, s, note];
        });
        data.surahs = [];
      }
      if (user) {
        const res = await api.restore(data.pages || [], data.surahs || []);
        notify(`اترجعت ${res.pages} صفحة و${res.surahs} سورة`);
      } else {
        const state = JSON.parse(localStorage.getItem('qawem-bgad.v2') || '{}');
        state.pages = Object.fromEntries((data.pages || []).map(([p, s, n]) => [String(p), { s, n: n || '', t: Date.now() }]));
        state.surahs = Object.fromEntries((data.surahs || []).map(([s, v]) => [String(s), v]));
        state.dirtyPages = Object.keys(state.pages);
        state.dirtySurahs = Object.keys(state.surahs);
        localStorage.setItem('qawem-bgad.v2', JSON.stringify(state));
        notify('اترجعت النسخة على الجهاز');
      }
      await refresh();
    } catch (e) { setError(e.message || 'تعذّر الاستيراد'); }
  };

  return (
    <Modal title={user ? 'حسابي' : 'الحساب'} onClose={onClose}>
      {newCode ? (
        <div className="recovery-code">
          <h3>كود الاسترجاع بتاعك</h3>
          <p className="muted small">
            ده الكود الوحيد اللي يقدر يرجّعلك حسابك لو نسيت الباسورد. انسخه واحفظه في مكان آمن،
            ومش هيظهر تاني.
          </p>
          <code>{newCode}</code>
          <button type="button" className="primary-btn" onClick={() => { navigator.clipboard?.writeText(newCode); notify('اتنسخ'); }}>انسخ الكود</button>
          <button type="button" className="ghost-btn" onClick={onClose}>حفظته، تمام</button>
        </div>
      ) : user ? (
        <div className="account-body">
          <p className="muted small">
            مسجل دخول بـ <strong>{user.email}</strong>. التقييمات بتتزامن على كل أجهزتك.
            {' '}حالة المزامنة: {syncState === 'error' ? 'فيه تقييمات لسه ما اترفعتش' : 'تمام'}.
          </p>
          <div className="account-actions">
            <button type="button" className="primary-btn" onClick={exportBackup}>تنزيل نسخة احتياطية</button>
            <label className="ghost-btn file-btn">
              استيراد نسخة
              <input type="file" accept="application/json" onChange={(e) => e.target.files?.[0] && importBackup(e.target.files[0])} hidden />
            </label>
            <button type="button" className="ghost-btn" onClick={() => run(async () => { await logout(); onClose(); })}>خروج</button>
          </div>
          <hr />
          <details className="danger">
            <summary>حذف الحساب</summary>
            <p className="muted small">ده بيمسح الحساب وكل التقييمات من السيرفر. مفيش رجوع.</p>
            <input type="password" value={confirmDelete} onChange={(e) => setConfirmDelete(e.target.value)} placeholder="اكتب الباسورد للتأكيد" aria-label="باسورد التأكيد" />
            <button
              type="button"
              className="danger-btn"
              disabled={!confirmDelete || busy}
              onClick={() => run(async () => {
                await api.deleteAccount(confirmDelete);
                notify('اتمسح الحساب');
                onClose();
                await refresh();
              })}
            >امسح الحساب نهائيًا</button>
          </details>
          {error && <p className="error">{error}</p>}
        </div>
      ) : (
        <div className="account-body">
          <div className="tabs">
            {[['login', 'دخول'], ['register', 'حساب جديد'], ['recover', 'نسيت الباسورد']].map(([id, label]) => (
              <button key={id} type="button" className={`chip ${mode === id ? 'on' : ''}`} onClick={() => { setMode(id); setError(''); }}>{label}</button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                try {
                  if (mode === 'login') { await login(email, password); notify('أهلاً بيك'); onClose(); }
                  else if (mode === 'register') { const res = await register(email, name, password); setNewCode(res.recoveryCode); }
                  else { const res = await api.recover(email, recovery, newPassword); setNewCode(res.recoveryCode); await refresh(); }
                } catch (err) { setError(err.message || 'حصلت مشكلة'); }
              });
            }}
          >
            <label className="field">
              <span>الإيميل</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" dir="ltr" />
            </label>
            {mode === 'register' && (
              <label className="field">
                <span>الاسم</span>
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} />
              </label>
            )}
            {mode === 'recover' ? (
              <>
                <label className="field">
                  <span>كود الاسترجاع</span>
                  <input value={recovery} onChange={(e) => setRecovery(e.target.value)} dir="ltr" required />
                </label>
                <label className="field">
                  <span>الباسورد الجديد</span>
                  <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} autoComplete="new-password" dir="ltr" />
                </label>
              </>
            ) : (
              <label className="field">
                <span>الباسورد</span>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} dir="ltr" />
              </label>
            )}
            {error && <p className="error">{error}</p>}
            <button type="submit" className="primary-btn" disabled={busy}>{busy ? '…' : mode === 'login' ? 'دخول' : mode === 'register' ? 'اعمل حساب' : 'استرجع الحساب'}</button>
            <p className="muted small">
              مش لازم تسجل دخول عشان تستخدم التطبيق — التقييمات بتتحفظ على جهازك.
              الحساب بس بيخليها تتزامن بين الأجهزة.
            </p>
          </form>
        </div>
      )}
    </Modal>
  );
}

export default function App() {
  const { toast, ready } = useStore();
  const { route, navigate } = useHashRoute();
  const [accountOpen, setAccountOpen] = useState(false);

  return (
    <div className="app">
      <Header onAccount={() => setAccountOpen(true)} navigate={navigate} />
      <main className="container">
        {!ready && <div className="skeleton" aria-hidden="true" />}
        {ready && route.name === 'home' && <Home navigate={navigate} />}
        {ready && route.name === 'surah' && <SurahView n={route.n} navigate={navigate} />}
      </main>
      <footer className="site-footer">
        <span>صفحات مصحف المدينة النبوية — مجمع الملك فهد لطباعة المصحف الشريف.</span>
        <span>قاوم بجد · هادي سليم</span>
      </footer>
      {accountOpen && <AccountPanel onClose={() => setAccountOpen(false)} />}
      <Toast toast={toast} />
    </div>
  );
}
