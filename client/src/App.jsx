import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore, surahPages, surahSummary } from './store.jsx';
import { surahOfPage } from './lib/progress.js';
import { api } from './api.js';
import { ar } from './lib/progress.js';
import { Stars, Toast, Modal, BrandMark } from './components/ui.jsx';
import SurahView from './components/SurahView.jsx';
import Dashboard from './components/Dashboard.jsx';
import ReviewView from './components/ReviewView.jsx';
import TabBar from './components/TabBar.jsx';
import Privacy from './components/Privacy.jsx';
import ResumeBar from './components/ResumeBar.jsx';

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
  const match = hash.match(/^#\/surah\/(\d{1,3})(?:\/p\/(\d{1,3}))?/);
  if (match) return { route: { name: 'surah', n: Number(match[1]), page: match[2] ? Number(match[2]) : null }, navigate };
  const read = hash.match(/^#\/read\/(\d{1,3})/);
  if (read) return { route: { name: 'read', page: Number(read[1]) }, navigate };
  if (/^#\/review/.test(hash)) return { route: { name: 'review' }, navigate };
  if (/^#\/privacy/.test(hash)) return { route: { name: 'privacy' }, navigate };
  return { route: { name: 'home' }, navigate };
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
      <ResumeBar navigate={navigate} surahs={surahs} />
      <Dashboard navigate={navigate} />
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
                <em>{surah.name_en} · {ar(surah.ayat)} آية · {surah.place === 'makkah' ? 'مكية' : 'مدنية'}</em>
              </span>
              <span className="card-pages">صفحة <b dir="ltr" className="num">{ar(surah.page_from)}–{ar(surah.page_to)}</b></span>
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
  const { toast, ready, surahs } = useStore();
  const { route, navigate } = useHashRoute();
  const [accountOpen, setAccountOpen] = useState(false);

  return (
    <div className="app">
      <Header onAccount={() => setAccountOpen(true)} navigate={navigate} />
      <main className="container">
        {!ready && <div className="skeleton" aria-hidden="true" />}
        {ready && route.name === 'home' && <Home navigate={navigate} />}
        {ready && route.name === 'review' && <ReviewView navigate={navigate} />}
        {ready && route.name === 'privacy' && <Privacy navigate={navigate} />}
        {ready && route.name === 'surah' && <SurahView n={route.n} focusPage={route.page} navigate={navigate} />}
        {ready && route.name === 'read' && (() => {
          const surah = surahOfPage(surahs, route.page);
          return surah
            ? <SurahView key={`read-${route.page}`} n={surah.n} startPage={route.page} navigate={navigate} />
            : <Home navigate={navigate} />;
        })()}
      </main>
      <footer className="site-footer">
        <span>صفحات مصحف المدينة النبوية — مجمع الملك فهد لطباعة المصحف الشريف.</span>
<span className="footer-links">
          <button type="button" className="link-btn" onClick={() => navigate('#/privacy')}>الخصوصية</button>
          <a
            className="portfolio-credit"
            href="https://hady-portfolio.pages.dev"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="هادي سليم — البورتفوليو"
            title="هادي سليم — البورتفوليو"
          >
            <span className="hady-credit-dot" aria-hidden="true" />
            <span>هادي سليم · Portfolio</span>
          </a>
        </span>
      </footer>
      <TabBar route={route.name === 'surah' ? 'home' : route.name} navigate={navigate} onAccount={() => setAccountOpen(true)} />
      {accountOpen && <AccountPanel onClose={() => setAccountOpen(false)} />}
      <Toast toast={toast} />
    </div>
  );
}
