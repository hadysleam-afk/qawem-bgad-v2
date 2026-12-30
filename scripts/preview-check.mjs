// Checks the static preview build the way Hady will use it: no server, no account,
// just the built files over HTTP. Logs a wird and a memorised page, then reads back.
import pkg from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
const { chromium } = pkg;
const OUT = '/downloads/qawem-preview';
const BASE = 'http://localhost:3130/qawem-bgad-v2/';
await mkdir(OUT, { recursive: true });
const srv = spawn('python3', ['-m', 'http.server', '3130'], { cwd: '/tmp/site', stdio: 'ignore' });
const stop = () => { try { srv.kill('SIGTERM'); } catch {} };
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const bad = [];
const report = {};
const ctxFor = async (width, height) => {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: width < 800, hasTouch: width < 800, locale: 'ar-EG' });
  return ctx;
};
const open = async (ctx) => {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/')) bad.push(`${r.status()} ${r.url()}`); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero-card', { timeout: 60000 });
  await page.waitForTimeout(700);
  return page;
};
const text = async (page, sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
try {
  // 1. the seeded first screen, dark, 390
  let ctx = await ctxFor(390, 844);
  let page = await open(ctx);
  report.hero = await text(page, '.hero-copy h1');
  report.ring = await text(page, '.ring-label');
  report.todayBefore = await text(page, '.today-row');
  await page.screenshot({ path: `${OUT}/01-390-dark.png` });

  // 2. log the wird: open the sheet, fill the range, save
  await page.locator('.today-row').nth(1).locator('.log-btn').click();
  await page.waitForSelector('.log-sheet', { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/02-390-wird-sheet.png` });
  const inputs = page.locator('.log-sheet input');
  await inputs.nth(0).fill('٢٦');
  await inputs.nth(1).fill('٣٠');
  await page.locator('.log-sheet .sheet-foot button').first().click();
  await page.waitForTimeout(1200);
  report.todayAfterWird = await text(page, '.today-row:nth-child(2)');
  await page.screenshot({ path: `${OUT}/03-390-after-wird.png` });

  // 3. log a memorised page with a rating
  await page.locator('.today-row').first().locator('.log-btn').click();
  await page.waitForSelector('.log-sheet', { timeout: 15000 });
  await page.waitForTimeout(400);
  await page.locator('.log-sheet .rate-cell').nth(8).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/04-390-mem-sheet.png` });
  await page.locator('.log-sheet .sheet-foot button').first().click();
  await page.waitForTimeout(1200);
  report.heroAfterMem = await text(page, '.hero-copy h1');
  report.todayAfterMem = await text(page, '.today-row');
  await page.screenshot({ path: `${OUT}/05-390-after-mem.png` });

  // 4. the review screen and its order
  await page.locator('.tab-bar a, .tab-bar button').nth(1).click().catch(() => {});
  await page.goto(BASE + '#/review', { waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForSelector('.review-group, .review-lead', { timeout: 20000 });
  await page.waitForTimeout(600);
  report.reviewLead = await text(page, '.review-lead');
  report.reviewGroups = await page.locator('.group-head').allInnerTexts();
  await page.screenshot({ path: `${OUT}/06-390-review.png` });
  await ctx.close();

  // 5. light theme, 390
  ctx = await ctxFor(390, 844);
  page = await open(ctx);
  await page.click('.site-header .icon-btn');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/07-390-light.png` });
  await ctx.close();

  // 6. small phone 360
  ctx = await ctxFor(360, 780);
  page = await open(ctx);
  await page.screenshot({ path: `${OUT}/08-360-dark.png` });
  await page.locator('.today-row').first().locator('.log-btn').click();
  await page.waitForSelector('.log-sheet', { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/09-360-sheet.png` });
  await ctx.close();

  // 7. laptop
  ctx = await ctxFor(1430, 804);
  page = await open(ctx);
  await page.screenshot({ path: `${OUT}/10-desktop.png` });
  await ctx.close();

  console.log(JSON.stringify({ report, errors: errors.slice(0, 5), bad: [...new Set(bad)].slice(0, 6) }, null, 1));
} finally { await browser.close(); stop(); }
