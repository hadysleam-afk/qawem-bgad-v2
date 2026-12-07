import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';

const OUT = '/downloads/qawem-v2';
await mkdir(OUT, { recursive: true });

const server = spawn('node', ['scripts/dev-server.mjs'], { env: { ...process.env, PORT: '3123', PGLITE_DATA: 'memory://' }, stdio: 'inherit' });
const stop = () => { try { server.kill('SIGTERM'); } catch {} };
for (let i = 0; i < 60; i++) {
  try { const r = await fetch('http://localhost:3123/api/health'); if (r.ok) break; } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch();
const errors = [];
try {
  // desktop
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, locale: 'ar-EG' });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:3123/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.card');
  await page.screenshot({ path: `${OUT}/01-home-desktop.png` });

  // register through the UI account modal
  await page.click('.account-btn');
  await page.waitForSelector('.modal');
  await page.screenshot({ path: `${OUT}/02-account-modal.png` });
  await page.click('text=حساب جديد');
  await page.fill('input[type=email]', `hady${Date.now()}@example.com`);
  await page.fill('.field:nth-of-type(2) input', 'هادي');
  await page.fill('input[type=password]', 'secret123');
  await page.screenshot({ path: `${OUT}/03-register.png` });
  await page.click('button[type=submit]');
  await page.waitForSelector('.recovery-code', { timeout: 15000 });
  await page.screenshot({ path: `${OUT}/04-recovery-code.png` });
  await page.click('text=حفظته، تمام');
  await page.waitForTimeout(400);

  // rate a surah from home
  const stars = page.locator('.card').first().locator('.star');
  await stars.nth(3).click();
  await page.waitForTimeout(600);

  // open surah 2 and rate a page
  await page.goto('http://localhost:3123/#/surah/2', { waitUntil: 'networkidle' });
  await page.waitForSelector('.page-frame img');
  await page.waitForFunction(() => {
    const img = document.querySelector('.page-frame img');
    return img && img.complete && img.naturalWidth > 0;
  }, { timeout: 20000 });
  await page.locator('.seg').nth(7).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/05-surah-desktop.png` });

  // reload: ratings must survive and come back from the server
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.page-frame img');
  const persisted = await page.evaluate(() => document.querySelectorAll('.seg.on').length);
  const homeBack = await page.evaluate(async () => (await (await fetch('/api/backup')).json()));

  // light theme home
  await page.goto('http://localhost:3123/', { waitUntil: 'networkidle' });
  await page.click('.icon-btn');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/06-home-light.png` });
  await page.click('.icon-btn');
  await ctx.close();

  // mobile
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-EG' });
  const m = await mctx.newPage();
  m.on('pageerror', (e) => errors.push('mobile: ' + String(e)));
  await m.goto('http://localhost:3123/', { waitUntil: 'networkidle' });
  await m.waitForSelector('.card');
  await m.screenshot({ path: `${OUT}/07-home-mobile.png` });
  await m.goto('http://localhost:3123/#/surah/1', { waitUntil: 'networkidle' });
  await m.waitForSelector('.page-frame img');
  await m.waitForFunction(() => { const i = document.querySelector('.page-frame img'); return i && i.complete && i.naturalWidth > 0; }, { timeout: 20000 });
  await m.screenshot({ path: `${OUT}/08-surah-mobile.png`, fullPage: false });
  await mctx.close();

  console.log(JSON.stringify({ persistedSegments: persisted, backup: homeBack, errors }, null, 1));
} finally {
  await browser.close();
  stop();
}
