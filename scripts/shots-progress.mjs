import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';

const OUT = '/downloads/qawem-progress';
await mkdir(OUT, { recursive: true });

const server = spawn('node', ['scripts/dev-server.mjs'], {
  cwd: '/workspace/qbv2',
  env: { ...process.env, PORT: '3123', PGLITE_DATA: 'memory://' },
  stdio: 'inherit',
});
const stop = () => { try { server.kill('SIGTERM'); } catch {} };
for (let i = 0; i < 80; i += 1) {
  try { const r = await fetch('http://localhost:3123/api/health'); if (r.ok) break; } catch { /* wait */ }
  await new Promise((r) => setTimeout(r, 400));
}

const dayKey = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const seed = {
  pages: {
    1: { s: 10, n: '', t: Date.now() - 86400000 * 40 },
    2: { s: 9, n: '', t: Date.now() - 86400000 * 33 },
    3: { s: 7, n: 'غلطة من آية ٩ لـ١٢', t: Date.now() - 86400000 * 12 },
    4: { s: 6, n: '', t: Date.now() - 86400000 * 9 },
    5: { s: 8, n: '', t: Date.now() - 86400000 * 6 },
    6: { s: 5, n: 'محتاج تثبيت الربع الأول', t: Date.now() - 86400000 * 4 },
    7: { s: 9, n: '', t: Date.now() - 86400000 * 3 },
    8: { s: 4, n: '', t: Date.now() - 86400000 * 2 },
    9: { s: 8, n: '', t: Date.now() - 86400000 },
    10: { s: 3, n: 'الآيات الأخيرة ضايعة', t: Date.now() - 86400000 },
    11: { s: 8, n: '', t: Date.now() - 3600000 * 30 },
    12: { s: 7, n: '', t: Date.now() - 3600000 * 20 },
  },
  surahs: {},
  dirtyPages: [], dirtySurahs: [], dirtyLogs: [],
  goals: { mem: 1, wird: 5 },
  theme: 'dark',
  logs: {
    [dayKey(-6)]: { mem: [8], memNote: '', wird: { from: 1, to: 4, pages: 4, note: '' }, at: Date.now() - 86400000 * 6 },
    [dayKey(-5)]: { mem: [9], memNote: '', wird: { from: 5, to: 9, pages: 5, note: '' }, at: Date.now() - 86400000 * 5 },
    [dayKey(-3)]: { mem: [11], memNote: '', wird: { from: 10, to: 14, pages: 5, note: 'تثبيت' }, at: Date.now() - 86400000 * 3 },
    [dayKey(-2)]: { mem: [12], memNote: '', wird: { from: 15, to: 19, pages: 5, note: '' }, at: Date.now() - 86400000 * 2 },
    [dayKey(-1)]: { mem: [13], memNote: '', wird: { from: 20, to: 24, pages: 5, note: 'ورد المساء' }, at: Date.now() - 86400000 },
  },
};

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-EG' });
  await ctx.addInitScript((state) => {
    localStorage.setItem('qawem-bgad.v2', JSON.stringify(state));
  }, seed);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto('http://localhost:3123/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.dash-hero', { timeout: 20000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/01-home-dark.png` });
  await page.screenshot({ path: `${OUT}/01-home-dark-full.png`, fullPage: true });

  // memorisation sheet
  await page.locator('.today-row').first().locator('.log-btn').click();
  await page.waitForSelector('.log-sheet');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/02-memorize-sheet.png` });
  await page.locator('.log-sheet .sheet-close').click();
  await page.waitForTimeout(300);

  // wird sheet
  await page.locator('.today-row').nth(1).locator('.log-btn').click();
  await page.waitForSelector('.log-sheet');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/03-wird-sheet.png` });
  await page.locator('.log-sheet .sheet-close').click();
  await page.waitForTimeout(300);

  // review screen
  await page.locator('.tabbar .tab').nth(1).click();
  await page.waitForSelector('.review-view');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/04-review.png` });
  await page.locator('.view-head .back-btn').click();
  await page.waitForTimeout(400);

  // light theme home
  await page.click('.site-header .icon-btn');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/05-home-light.png` });
  await page.click('.site-header .icon-btn');
  await page.waitForTimeout(300);
  await ctx.close();

  // desktop
  const dctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ar-EG' });
  await dctx.addInitScript((state) => { localStorage.setItem('qawem-bgad.v2', JSON.stringify(state)); }, seed);
  const d = await dctx.newPage();
  d.on('pageerror', (e) => errors.push('desktop: ' + String(e)));
  await d.goto('http://localhost:3123/', { waitUntil: 'networkidle' });
  await d.waitForSelector('.dash-hero');
  await d.waitForTimeout(900);
  await d.screenshot({ path: `${OUT}/06-home-desktop.png` });
  await dctx.close();

  console.log(JSON.stringify({ errors: errors.slice(0, 10) }, null, 1));
} finally {
  await browser.close();
  stop();
}
