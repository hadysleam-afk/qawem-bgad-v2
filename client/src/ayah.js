import './ayah.css';

const KEY_INDEX = 'qb2.ayah.i';
const KEY_COUNT = 'qb2.ayah.n';
const LAST = 'qb2.last';

const readNum = (key, fallback = 0) => {
  const raw = Number(localStorage.getItem(key));
  return Number.isFinite(raw) && raw >= 0 ? raw : fallback;
};

// نفس الوضع اللي هو مختاره في التطبيق، ولو مفيش نختار حسب النظام.
try {
  const state = JSON.parse(localStorage.getItem('qawem-bgad.v2') || '{}');
  const theme = state.theme || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b1f19' : '#f6f1e6');
} catch { /* ignore */ }

const elText = document.getElementById('ayah-text');
const elRef = document.getElementById('ayah-ref');
const elCount = document.getElementById('ayah-count');
const elNext = document.getElementById('ayah-next');

const ar = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

let ayat = [];
let index = 0;

function paint(countIt) {
  const ayah = ayat[index];
  if (!ayah) return;
  elText.textContent = `﴿ ${ayah.text} ﴾`;
  elRef.textContent = `سورة ${ayah.surah} · الآية ${ar(ayah.a)}`;
  document.title = `سورة ${ayah.surah} · ${ar(ayah.a)} — آية`;
  if (countIt) {
    const n = readNum(KEY_COUNT) + 1;
    localStorage.setItem(KEY_COUNT, String(n));
  }
  const total = readNum(KEY_COUNT);
  elCount.textContent = total ? `قرأت ${ar(total)} آية` : '';
  localStorage.setItem(KEY_INDEX, String(index));
  // آخر آية اتقرأت هنا هي آخر صفحة في التطبيق كمان
  try { localStorage.setItem(LAST, JSON.stringify({ page: ayah.page, t: Date.now() })); } catch { /* ignore */ }
}

function next() {
  index = (index + 1) % ayat.length;
  paint(true);
}

elNext.addEventListener('click', next);
window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft' || event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    next();
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    index = (index - 1 + ayat.length) % ayat.length;
    paint(false);
  }
});

(async () => {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/ayat.json`, { cache: 'force-cache' });
    if (!res.ok) throw new Error(String(res.status));
    ayat = await res.json();
    index = readNum(KEY_INDEX) % ayat.length;
    paint(true);
  } catch {
    elText.textContent = 'تعذّر تحميل الآية — جرّب تحديث الصفحة.';
  }
})();
