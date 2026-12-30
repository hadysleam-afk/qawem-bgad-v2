// Preview only: fills an empty browser with a believable week so the screens can
// be judged (and photographed) without touching anyone's real account. Loaded
// with a dynamic import behind VITE_PREVIEW, so the production bundle never runs it.
import { dayKeyOffset } from './progress.js';

const STORAGE_KEY = 'qawem-bgad.v2';

const PAGES = [
  [1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6, 8], [7, 9], [8, 10],
  [9, 2], [10, 4], [11, 6], [12, 8], [13, 9], [14, 10], [15, 8], [16, 9],
];

const SURAHS = [[1, 9], [2, 7], [3, 8], [4, 6], [18, 9], [36, 10], [55, 8], [67, 7], [112, 10], [114, 9]];

export function seedIfEmpty() {
  try {
    if (localStorage.getItem(STORAGE_KEY)) return false;
    const now = Date.now();
    const pages = {};
    for (const [n, s] of PAGES) pages[String(n)] = { s, n: s <= 6 ? 'محتاجة مراجعة' : '', t: now };
    const surahs = {};
    for (const [n, s] of SURAHS) surahs[String(n)] = s;

    const logs = {};
    const week = [
      [-6, [15], { from: 1, to: 5, pages: 5 }],
      [-5, [], { from: 6, to: 10, pages: 5 }],
      [-4, [16], { from: 11, to: 15, pages: 5 }],
      [-3, [], null],
      [-2, [12], { from: 16, to: 20, pages: 5 }],
      [-1, [13], { from: 21, to: 25, pages: 5 }],
    ];
    for (const [offset, mem, wird] of week) {
      if (!mem.length && !wird) continue;
      logs[dayKeyOffset(offset)] = {
        mem,
        memNote: '',
        wird: wird ? { ...wird, note: '' } : { from: 0, to: 0, pages: 0, note: '' },
        at: now,
      };
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      pages,
      surahs,
      dirtyPages: [],
      dirtySurahs: [],
      logs,
      dirtyLogs: [],
      goals: { mem: 1, wird: 5 },
      theme: 'dark',
    }));
    return true;
  } catch {
    return false;
  }
}
