import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';

const STORAGE_KEY = 'qawem-bgad.v2';
const TOTAL_PAGES = 604;

const emptyState = () => ({ pages: {}, surahs: {}, dirtyPages: [], dirtySurahs: [], theme: 'dark' });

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
    for (const row of data.pageRatings || []) {
      const key = String(row.page_n);
      if (!current.dirtyPages.includes(key)) pages[key] = { s: row.score, n: row.note || '', t: Date.now() };
    }
    for (const row of data.surahs || []) {
      const key = String(row.surah_n);
      if (!current.dirtySurahs.includes(key)) surahsMap[key] = row.score;
    }
    return { ...current, pages, surahs: surahsMap };
  }, []);

  const pushDirty = useCallback(async (state) => {
    if (!state.dirtyPages.length && !state.dirtySurahs.length) return state;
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
    next.dirtyPages = state.dirtyPages.filter((k) => !pagesDone.includes(k));
    next.dirtySurahs = state.dirtySurahs.filter((k) => !surahsDone.includes(k));
    setSyncState(next.dirtyPages.length || next.dirtySurahs.length ? 'error' : 'idle');
    return next;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [me, data] = await Promise.all([api.me(), api.surahs()]);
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
    const next = { ...local, pages: { ...local.pages }, dirtyPages: Array.from(new Set([...local.dirtyPages, key])) };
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
  }, [local, persist, user]);

  const setSurahRating = useCallback(async (surah, score) => {
    const key = String(surah);
    const next = { ...local, surahs: { ...local.surahs }, dirtySurahs: Array.from(new Set([...local.dirtySurahs, key])) };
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
  }, [local, persist, user]);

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

  const value = useMemo(() => ({
    surahs, user, ready, syncState, toast, stats,
    pageRatings: local.pages, surahRatings: local.surahs, theme: local.theme || 'dark',
    setPageRating, setSurahRating, setTheme, login, register, logout, refresh, notify,
  }), [surahs, user, ready, syncState, toast, stats, local, setPageRating, setSurahRating, setTheme, login, register, logout, refresh, notify]);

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
