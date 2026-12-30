// Progress maths: what today is, what the wird looks like, and which page to
// review next. Pure functions with no React in them, so the screens stay small.

export const TOTAL_PAGES = 604;
export const MEMORISED_MIN = 8; // a page counts as memorised from 8/10 up
export const DEFAULT_GOALS = { mem: 1, wird: 5 };

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
export const ar = (value) => String(value).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);

// A number typed with Arabic-Indic digits comes back as a plain number.
export function fromArabic(value) {
  return String(value ?? '')
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/[^0-9]/g, '');
}

const pad2 = (n) => String(n).padStart(2, '0');

export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function dayKeyOffset(days, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return dayKey(d);
}

export const WEEKDAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
export const WEEKDAYS_SHORT = ['حد', 'اتن', 'تلا', 'أرب', 'خمي', 'جمع', 'سبت'];
export const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

const JUZ_START = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];

export function juzOfPage(page) {
  let juz = 1;
  for (let i = 0; i < JUZ_START.length; i += 1) if (page >= JUZ_START[i]) juz = i + 1;
  return juz;
}

export function surahOfPage(surahs, page) {
  return (surahs || []).find((s) => page >= s.page_from && page <= s.page_to) || null;
}

export function bandOf(score) {
  if (score >= 10) return 'perfect';
  if (score >= 8) return 'good';
  if (score >= 7) return 'near';
  if (score >= 5) return 'half';
  return 'weak';
}

export const BAND_LABEL = {
  perfect: 'متقنة تمامًا',
  good: 'قريبة من الإتقان',
  near: 'كويسة',
  half: 'نص نص',
  weak: 'محتاجة مراجعة',
};

// The headline number, on the same meaning the old app used: pages rated 8 or
// more, over the whole mushaf.
export function memorisedStats(pageRatings) {
  let rated = 0;
  let memorised = 0;
  let weak = 0;
  let perfect = 0;
  for (const entry of Object.values(pageRatings || {})) {
    const score = entry && entry.s;
    if (!score) continue;
    rated += 1;
    if (score >= MEMORISED_MIN) memorised += 1;
    else weak += 1;
    if (score >= 10) perfect += 1;
  }
  const percent = (memorised / TOTAL_PAGES) * 100;
  return {
    rated,
    memorised,
    weak,
    perfect,
    unrated: TOTAL_PAGES - rated,
    percent,
    juz: (memorised / TOTAL_PAGES) * 30,
  };
}

// Weakest first: page 7 comes before page 9. Pages at the same rating go by
// how long they have been waiting.
export function reviewQueue(pageRatings, surahs) {
  const rows = [];
  for (const [key, entry] of Object.entries(pageRatings || {})) {
    const score = entry && entry.s;
    if (!score) continue;
    const page = Number(key);
    rows.push({
      page,
      score,
      note: (entry && entry.n) || '',
      at: (entry && entry.t) || 0,
      juz: juzOfPage(page),
      surah: surahOfPage(surahs, page),
      band: bandOf(score),
    });
  }
  rows.sort((a, b) => a.score - b.score || a.at - b.at || a.page - b.page);
  return rows;
}

const hasLog = (logs, key) => {
  const log = logs && logs[key];
  if (!log) return false;
  return Boolean((log.mem && log.mem.length) || (log.wird && Number(log.wird.pages) > 0));
};

// Consecutive days that carry a log, ending today (or yesterday, so the streak
// is still alive before tonight's entry).
export function streakDays(logs, today = new Date()) {
  if (!hasLog(logs, dayKey(today)) && !hasLog(logs, dayKeyOffset(-1, today))) return 0;
  let count = 0;
  let offset = hasLog(logs, dayKey(today)) ? 0 : -1;
  while (hasLog(logs, dayKeyOffset(offset, today))) {
    count += 1;
    offset -= 1;
  }
  return count;
}

export function lastSevenDays(logs, today = new Date()) {
  return Array.from({ length: 7 }, (_, index) => {
    const offset = index - 6;
    const date = new Date(today);
    date.setDate(date.getDate() + offset);
    const key = dayKey(date);
    const log = logs && logs[key];
    return {
      key,
      offset,
      label: WEEKDAYS_SHORT[date.getDay()],
      dayNum: date.getDate(),
      mem: Boolean(log && log.mem && log.mem.length),
      wird: Boolean(log && log.wird && Number(log.wird.pages) > 0),
    };
  });
}

export function todayTotals(log, goals) {
  const mem = (log && log.mem) || [];
  const wirdPages = (log && log.wird && Number(log.wird.pages)) || 0;
  return {
    memPages: mem.length,
    memGoal: (goals && goals.mem) || DEFAULT_GOALS.mem,
    wirdPages,
    wirdGoal: (goals && goals.wird) || DEFAULT_GOALS.wird,
  };
}

export function clampPage(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 1;
  return Math.min(TOTAL_PAGES, Math.max(1, n));
}

// Where tonight's wird most likely starts: right after the last range logged.
export function nextWirdStart(logs, today = new Date()) {
  let best = 0;
  for (const [key, log] of Object.entries(logs || {})) {
    if (key > dayKey(today)) continue;
    const to = log && log.wird && Number(log.wird.to);
    if (to && to > best) best = to;
  }
  return best >= TOTAL_PAGES ? 1 : best + 1;
}
