// قائمة الآيات اللي بتظهر في صفحة /ayah. النص نفسه بيتاخد من ملفات المصحف
// المرفقة مع التطبيق عن طريق scripts/gen-ayat.mjs — مفيش نص قرآني مكتوب هنا،
// بس أرقام السور والآيات. مختارة قصيرة أو متوسطة عشان تبان كاملة في الشاشة.
export const AYAT = [
  [2, 45], [2, 152], [2, 153], [2, 186],
  [3, 139], [3, 173],
  [6, 17],
  [8, 46],
  [9, 51],
  [10, 57],
  [12, 87],
  [13, 28],
  [14, 7],
  [16, 97],
  [17, 80],
  [18, 10],
  [20, 114],
  [21, 87],
  [25, 74],
  [29, 69],
  [33, 3],
  [39, 53],
  [40, 60],
  [41, 30],
  [49, 13],
  [55, 13],
  [64, 11],
  [65, 3],
  [67, 2],
  [76, 9],
  [93, 5],
  [94, 5],
  [103, 3],
];

// آخر صفحة كان فيها القارئ، عشان التطبيق يفتح عليها مش على الأول.
const LAST_KEY = 'qb2.last';

export function readLastPage() {
  try {
    const raw = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
    const page = Number(raw && raw.page);
    return page >= 1 && page <= 604 ? { page, t: Number(raw.t) || 0 } : null;
  } catch {
    return null;
  }
}

export function saveLastPage(page) {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify({ page, t: Date.now() }));
  } catch { /* private mode: the app still works, it just won't remember */ }
}
