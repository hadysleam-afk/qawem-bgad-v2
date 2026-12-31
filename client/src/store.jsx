import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';
import { DEFAULT_GOALS, memorisedStats, reviewQueue, streakDays } from './lib/progress.js';

const STORAGE_KEY = 'qawem-bgad.v2';
const TOTAL_PAGES = 604;

const emptyState = () => ({
  pages: {},
  surahs: {},
  dirtyPages: [],
  dirtySurahs: [],
  logs: {},
  dirtyLogs: [],
  goals: { ...DEFAULT_GOALS },
  theme: 'dark',
});

// One day of the log: the pages memorised that day and the wird he read.
function normaliseLog(row) {
  if (!row) return null;
  return {
    mem: Array.isArray(row.mem) ? row.mem.map(Number).filter((n) => n >= 1 && n <= TOTAL_PAGES) : [],
    memNote: row.memNote || '',
    wird: {
      from: Number(row.wird && row.wird.from) || 0,
      to: Number(row.wird && row.wird.to) || 0,
      pages: Number(row.wird && row.wird.pages) || 0,
      note: (row.wird && row.wird.note) || '',
    },
    at: Number(row.at) || Date.now(),
  };
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    return { ...emptyState(), ...parsed };
  } catch {
    return emptyState();
  }
}

function saveLocal(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* storage full or blocked: ratings still live in memory */ }
}

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [local, setLocal] = useState(loadLocal);
  const [surahs, setSurahs] = useState([]);
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [syncState, setSyncState] = useState('idle'); // idle | syncing | offline | error
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const notify = useCallback((message, tone = 'ok') => {
    setToast({ message, tone, id: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3600);
  }, []);

  const persist = useCallback((next) => {
    setLocal(next);
    saveLocal(next);
  }, []);

  const applyTheme = useCallback((theme) => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0d2b22' : '#f6f1e6');
  }, []);

  useEffect(() => { applyTheme(local.theme || 'dark'); }, [local.theme, applyTheme]);

  const mergeServer = useCallback((data, current) => {
    const pages = { ...current.pages };
    const surahsMap = { ...current.surahs };
    const logs = { ...(current.logs || {}) };
    const dirtyLogs = current.dirtyLogs || [];
    for (const row of data.logs || []) {
      const key = String(row.day || '');
      if (!key || dirtyLogs.includes(key)) continue;
      const entry = normaliseLog(row);
      if (entry) logs[key] = entry;
    }
    for (const row of data.pageRatings || []) {
      const key = String(row.page_n);
      if (!current.dirtyPages.includes(key)) pages[key] = { s: row.score, n: row.note || '', t: Date.now() };
    }
    for (const row of data.surahs || []) {
      const key = String(row.surah_n);
      if (!current.dirtySurahs.includes(key)) surahsMap[key] = row.score;
    }
    return { ...current, pages, surahs: surahsMap, logs };
  }, []);

  const pushDirty = useCallback(async (state) => {
    const dirtyLogs = state.dirtyLogs || [];
    if (!state.dirtyPages.length && !state.dirtySurahs.length && !dirtyLogs.length) return state;
    setSyncState('syncing');
    const next = { ...state, pages: { ...state.pages }, surahs: { ...state.surahs } };
    const pagesDone = [];
    const surahsDone = [];
    for (const key of state.dirtyPages) {
      const entry = state.pages[key];
      if (!entry) { pagesDone.push(key); continue; }
      try {
        await api.ratePage(Number(key), entry.s, entry.n || '');
        pagesDone.push(key);
      } catch { break; }
    }
    for (const key of state.dirtySurahs) {
      const score = state.surahs[key];
      if (!score) { surahsDone.push(key); continue; }
      try {
        await api.rateSurah(Number(key), score);
        surahsDone.push(key);
      } catch { break; }
    }
    const logsDone = [];
    for (const day of dirtyLogs) {
      const entry = state.logs && state.logs[day];
      if (!entry) { logsDone.push(day); continue; }
      try {
        await api.setLog(day, entry);
        logsDone.push(day);
      } catch { break; }
    }
    next.dirtyPages = state.dirtyPages.filter((k) => !pagesDone.includes(k));
    next.dirtySurahs = state.dirtySurahs.filter((k) => !surahsDone.includes(k));
    next.dirtyLogs = dirtyLogs.filter((k) => !logsDone.includes(k));
    setSyncState(next.dirtyPages.length || next.dirtySurahs.length || next.dirtyLogs.length ? 'error' : 'idle');
    return next;
  }, []);

  const refresh = useCallback(async () => {
    try {
      // The surah list is static: a failed session check must never hide it.
      let me = { user: null };
      try { me = await api.me(); } catch { me = { user: null }; }
      const data = await api.surahs();
      setUser(me.user || null);
      setSurahs(data.surahs || []);
      let next = mergeServer(data, loadLocal());
      if (me.user) next = await pushDirty(next);
      persist(next);
      setSyncState((s) => (s === 'syncing' ? 'idle' : s));
      setReady(true);
    } catch {
      setSyncState('offline');
      setReady(true);
    }
  }, [mergeServer, persist, pushDirty]);

  useEffect(() => { refresh(); }, [refresh]);

  const setPageRating = useCallback(async (page, score, note = '') => {
    const key = String(page);
    const base = loadLocal();
    const next = { ...base, pages: { ...base.pages }, dirtyPages: Array.from(new Set([...(base.dirtyPages || []), key])) };
    if (score > 0) next.pages[key] = { s: score, n: note, t: Date.now() };
    else delete next.pages[key];
    persist(next);
    if (user) {
      setSyncState('syncing');
      try {
        await api.ratePage(page, score, note);
        const cleaned = { ...next, dirtyPages: next.dirtyPages.filter((k) => k !== key) };
        persist(cleaned);
        setSyncState('idle');
      } catch {
        setSyncState('error');
      }
    }
  }, [persist, user]);

  const setSurahRating = useCallback(async (surah, score) => {
    const key = String(surah);
    const base = loadLocal();
    const next = { ...base, surahs: { ...base.surahs }, dirtySurahs: Array.from(new Set([...(base.dirtySurahs || []), key])) };
    if (score > 0) next.surahs[key] = score;
    else delete next.surahs[key];
    persist(next);
    if (user) {
      setSyncState('syncing');
      try {
        await api.rateSurah(surah, score);
        const cleaned = { ...next, dirtySurahs: next.dirtySurahs.filter((k) => k !== key) };
        persist(cleaned);
        setSyncState('idle');
      } catch {
        setSyncState('error');
      }
    }
  }, [persist, user]);

  // Write one day of the log. The page ratings themselves go through
  // setPageRating, so the memorisation and the rating never disagree.
  const setLog = useCallback(async (day, patch) => {
    const current = loadLocal();
    const before = normaliseLog(current.logs && current.logs[day]) || {
      mem: [], memNote: '', wird: { from: 0, to: 0, pages: 0, note: '' }, at: 0,
    };
    const merged = normaliseLog({
      mem: patch.mem !== undefined ? patch.mem : before.mem,
      memNote: patch.memNote !== undefined ? patch.memNote : before.memNote,
      wird: patch.wird !== undefined ? patch.wird : before.wird,
      at: Date.now(),
    });
    const next = {
      ...current,
      logs: { ...(current.logs || {}), [day]: merged },
      dirtyLogs: Array.from(new Set([...(current.dirtyLogs || []), day])),
    };
    persist(next);
    if (user) {
      setSyncState('syncing');
      try {
        await api.setLog(day, merged);
        persist({ ...next, dirtyLogs: (next.dirtyLogs || []).filter((k) => k !== day) });
        setSyncState('idle');
      } catch {
        setSyncState('error');
      }
    }
    return merged;
  }, [persist, user]);

  const setGoals = useCallback((patch) => {
    const current = loadLocal();
    const goals = {
      mem: Math.min(20, Math.max(1, Number(patch.mem) || DEFAULT_GOALS.mem)),
      wird: Math.min(200, Math.max(1, Number(patch.wird) || DEFAULT_GOALS.wird)),
    };
    persist({ ...current, goals });
  }, [persist]);

  const setTheme = useCallback((theme) => {
    persist({ ...loadLocal(), theme });
  }, [persist]);

  const login = useCallback(async (email, password) => {
    const res = await api.login(email, password);
    setUser(res.user);
    await refresh();
    return res.user;
  }, [refresh]);

  const register = useCallback(async (email, name, password) => {
    const res = await api.register(email, name, password);
    setUser(res.user);
    await refresh();
    return res;
  }, [refresh]);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
    await refresh();
  }, [refresh]);

  const stats = useMemo(() => {
    let score = 0;
    let rated = 0;
    let mastered = 0;
    for (const entry of Object.values(local.pages)) {
      if (!entry?.s) continue;
      rated += 1;
      score += entry.s / 10;
      if (entry.s >= 9) mastered += 1;
    }
    const pct = (score / TOTAL_PAGES) * 100;
    return {
      percent: pct,
      juz: (score / TOTAL_PAGES) * 30,
      quarters: (score / TOTAL_PAGES) * 240,
      rated,
      mastered,
      total: TOTAL_PAGES,
      remaining: TOTAL_PAGES - rated,
    };
  }, [local.pages]);

  const memorised = useMemo(() => memorisedStats(local.pages), [local.pages]);
  const review = useMemo(() => reviewQueue(local.pages, surahs), [local.pages, surahs]);
  const streak = useMemo(() => streakDays(local.logs), [local.logs]);

  const value = useMemo(() => ({
    surahs, user, ready, syncState, toast, stats, memorised, review, streak,
    pageRatings: local.pages, surahRatings: local.surahs, theme: local.theme || 'dark',
    logs: local.logs || {}, goals: local.goals || DEFAULT_GOALS,
    setPageRating, setSurahRating, setLog, setGoals, setTheme, login, register, logout, refresh, notify,
  }), [surahs, user, ready, syncState, toast, stats, memorised, review, streak, local, setPageRating, setSurahRating, setLog, setGoals, setTheme, login, register, logout, refresh, notify]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore outside provider');
  return ctx;
}

// Derived helpers shared by the pages.
export function surahPages(surah) {
  const out = [];
  for (let p = surah.page_from; p <= surah.page_to; p++) out.push(p);
  return out;
}

export function surahSummary(surah, pageRatings, surahRatings) {
  const pages = surahPages(surah);
  let sum = 0;
  let rated = 0;
  let mastered = 0;
  for (const p of pages) {
    const entry = pageRatings[String(p)];
    if (entry?.s) {
      rated += 1;
      sum += entry.s;
      if (entry.s >= 9) mastered += 1;
    }
  }
  const avg = rated ? sum / rated : 0;
  const autoStars = avg ? Math.max(1, Math.round(avg / 2)) : 0;
  const manual = surahRatings[String(surah.n)] || 0;
  return {
    pages: pages.length,
    rated,
    mastered,
    avg,
    autoStars,
    stars: manual || autoStars,
    manual: Boolean(manual),
    percent: pages.length ? (sum / (pages.length * 10)) * 100 : 0,
  };
}
