import pkg from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
const { chromium } = pkg;
const OUT = '/downloads/qawem-final';
await mkdir(OUT, { recursive: true });

const api = spawn('node', ['scripts/dev-server.mjs'], { cwd: '/workspace/qbv2', env: { ...process.env, PORT: '3123', PGLITE_DATA: 'memory://' }, stdio: 'ignore' });
const web = spawn('npx', ['vite', '--port', '3125', '--strictPort'], { cwd: '/workspace/qbv2/client', env: { ...process.env, VITE_ASSET_BASE: 'https://qawem-bgad-assets.pages.dev' }, stdio: 'ignore' });
const stop = () => { for (const p of [api, web]) { try { p.kill('SIGTERM'); } catch {} } };

for (let i = 0; i < 120; i += 1) {
  try { const r = await fetch('http://localhost:3125/'); if (r.ok) break; } catch {}
  await new Promise((r) => setTimeout(r, 400));
}

const dk = (o) => { const d = new Date(); d.setDate(d.getDate() + o); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const seed = {
  pages: { 1: { s: 10, n: '', t: 1 }, 2: { s: 9, n: '', t: 2 }, 3: { s: 7, n: 'غلطة من آية ٩ لـ١٢', t: 3 }, 4: { s: 6, n: '', t: 4 }, 5: { s: 8, n: '', t: 5 }, 6: { s: 5, n: 'محتاج تثبيت الربع الأول', t: 6 }, 7: { s: 9, n: '', t: 7 }, 8: { s: 4, n: '', t: 8 }, 9: { s: 8, n: '', t: 9 }, 10: { s: 3, n: 'الآيات الأخيرة ضايعة', t: 10 }, 11: { s: 8, n: '', t: 11 }, 12: { s: 7, n: '', t: 12 }, 13: { s: 9, n: '', t: 13 }, 14: { s: 6, n: '', t: 14 }, 15: { s: 8, n: '', t: 15 } },
  surahs: {}, dirtyPages: [], dirtySurahs: [], dirtyLogs: [], goals: { mem: 1, wird: 5 }, theme: 'dark',
  logs: { [dk(-6)]: { mem: [8], wird: { from: 1, to: 4, pages: 4 }, at: 1 }, [dk(-5)]: { mem: [9], wird: { from: 5, to: 9, pages: 5 }, at: 2 }, [dk(-3)]: { mem: [11], wird: { from: 10, to: 14, pages: 5 }, at: 3 }, [dk(-2)]: { mem: [12], wird: { from: 15, to: 19, pages: 5 }, at: 4 }, [dk(-1)]: { mem: [13], wird: { from: 20, to: 24, pages: 5 }, at: 5 } },
};

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const shot = async (width, height, name, steps) => {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: width < 800, hasTouch: width < 800, locale: 'ar-EG' });
  await ctx.addInitScript((s) => localStorage.setItem('qawem-bgad.v2', JSON.stringify(s)), seed);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  await page.goto('http://localhost:3125/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero-card', { timeout: 25000 });
  await page.waitForTimeout(800);
  if (steps) await steps(page);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await ctx.close();
};

try {
  await shot(390, 844, '01-390-dark');
  await shot(390, 844, '02-390-light', async (p) => { await p.click('.site-header .icon-btn'); await p.waitForTimeout(500); });
  await shot(360, 780, '03-360-dark');
  await shot(360, 780, '04-360-sheet', async (p) => { await p.locator('.today-row').first().locator('.log-btn').click(); await p.waitForSelector('.log-sheet'); await p.waitForTimeout(600); });
  await shot(390, 844, '05-390-wird', async (p) => { await p.locator('.today-row').nth(1).locator('.log-btn').click(); await p.waitForSelector('.log-sheet'); await p.waitForTimeout(600); });
  await shot(390, 844, '06-390-review', async (p) => { await p.goto('http://localhost:3125/#/review', { waitUntil: 'networkidle' }); await p.waitForSelector('.review-group'); await p.waitForTimeout(500); });
  await shot(1366, 768, '07-desktop', null);
  await shot(1366, 768, '08-desktop-light', async (p) => { await p.click('.site-header .icon-btn'); await p.waitForTimeout(500); });
  console.log(JSON.stringify({ errors: errors.slice(0, 8) }));
} finally {
  await browser.close();
  stop();
}
