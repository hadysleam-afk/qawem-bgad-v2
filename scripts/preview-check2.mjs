import pkg from 'playwright-core';
import { spawn } from 'node:child_process';
const { chromium } = pkg;
const OUT = '/downloads/qawem-preview';
const BASE = 'http://localhost:3130/qawem-bgad-v2/';
const srv = spawn('python3', ['-m', 'http.server', '3130'], { cwd: '/tmp/site', stdio: 'ignore' });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const out = { errors: [], bad: [] };
const mk = async (w, h) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 800, hasTouch: w < 800, locale: 'ar-EG' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => out.errors.push(String(e).slice(0, 160)));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/')) out.bad.push(`${r.status()} ${r.url().split('/qawem-bgad-v2/')[1] || r.url()}`); });
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.hero-card');
  await page.waitForTimeout(800);
  return { ctx, page };
};
const t = async (page, sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
try {
  let { ctx, page } = await mk(390, 844);
  out.hero = await t(page, '.hero-copy h1');
  out.ring = await t(page, '.ring-label');
  out.today1 = await t(page, '.today-row');
  out.today2 = await t(page, '.today-row:nth-of-type(2)').catch(() => '');
  await page.screenshot({ path: `${OUT}/01-390-dark.png` });

  await page.locator('.today-row').nth(1).locator('.log-btn').click();
  await page.waitForSelector('.log-sheet');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/02-390-wird-sheet.png` });
  const ins = page.locator('.log-sheet input');
  await ins.nth(0).fill('٢٦');
  await ins.nth(1).fill('٣٠');
  await page.locator('.log-sheet .sheet-foot button').first().click();
  await page.waitForTimeout(1000);
  out.afterWird = await t(page, '.today-row:nth-of-type(2)');
  await page.screenshot({ path: `${OUT}/03-390-after-wird.png` });

  await page.locator('.today-row').first().locator('.log-btn').click();
  await page.waitForSelector('.log-sheet');
  await page.waitForTimeout(300);
  await page.locator('.log-sheet .rate-cell').nth(8).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/04-390-mem-sheet.png` });
  await page.locator('.log-sheet .sheet-foot button').first().click();
  await page.waitForTimeout(1000);
  out.afterMem = await t(page, '.hero-copy h1');
  out.todayAfterMem = await t(page, '.today-row');
  await page.screenshot({ path: `${OUT}/05-390-after-mem.png` });

  await page.getByRole('button', { name: /المراجعة/ }).first().click().catch(() => {});
  await page.waitForSelector('.review-group');
  await page.waitForTimeout(500);
  out.lead = await t(page, '.review-lead');
  out.groups = (await page.locator('.group-head').allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim());
  out.rows = (await page.locator('.review-row, .review-list a').allInnerTexts()).slice(0, 6).map((s) => s.replace(/\s+/g, ' ').trim());
  await page.screenshot({ path: `${OUT}/06-390-review.png` });
  await ctx.close();

  ({ ctx, page } = await mk(390, 844));
  await page.click('.site-header .icon-btn');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/07-390-light.png` });
  await ctx.close();

  ({ ctx, page } = await mk(360, 780));
  await page.screenshot({ path: `${OUT}/08-360-dark.png` });
  await page.locator('.today-row').first().locator('.log-btn').click();
  await page.waitForSelector('.log-sheet');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/09-360-sheet.png` });
  await ctx.close();

  ({ ctx, page } = await mk(1430, 804));
  await page.screenshot({ path: `${OUT}/10-desktop.png` });
  await ctx.close();
  out.bad = [...new Set(out.bad)].slice(0, 6);
  console.log(JSON.stringify(out, null, 1));
} catch (e) {
  out.fatal = String(e).slice(0, 300);
  console.log(JSON.stringify(out, null, 1));
} finally { await browser.close(); try { srv.kill('SIGTERM'); } catch {} }
