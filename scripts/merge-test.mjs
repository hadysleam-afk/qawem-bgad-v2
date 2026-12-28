import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:3130';
const OUT = '/downloads/shots2';
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 200)));

async function shot(name) {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('shot', name);
}

await page.setViewport({ width: 1280, height: 950, deviceScaleFactor: 2 });
await page.goto(`${BASE}/#/surah/2`, { waitUntil: 'networkidle0' });
await page.waitForSelector('.page-svg svg', { timeout: 25000 });
await wait(800);
await shot('01-mushaf-surah');

// tap an ayah on the page
const tapped = await page.evaluate(() => {
  const polys = [...document.querySelectorAll('.page-svg .ayahPolygon')];
  const p = polys[polys.length - 1];
  if (!p) return null;
  p.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  return { surah: p.getAttribute('surah'), ayah: p.getAttribute('ayah') };
});
console.log('tapped ayah', tapped);
await page.waitForSelector('.sheet', { timeout: 8000 });
await wait(500);
await shot('02-ayah-tafsir');

const sheetInfo = await page.evaluate(() => ({
  title: document.querySelector('.sheet-title')?.textContent,
  hasTafsir: !!document.querySelector('.vblock-ar')?.textContent?.length,
  attrs: [...document.querySelectorAll('.v-attr')].map((e) => e.textContent.slice(0, 60)),
}));
console.log('sheet:', JSON.stringify(sheetInfo));
await page.evaluate(() => document.querySelector('.sheet-close')?.click());

// text mode + word tap
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('.mode-toggle button')].find((b) => b.textContent.includes('وضع النص'));
  btn?.click();
});
await page.waitForSelector('.q-word', { timeout: 20000 });
await wait(500);
await shot('03-text-mode');

const word = await page.evaluate(() => {
  const words = [...document.querySelectorAll('.q-word')];
  const target = words[Math.min(5, words.length - 1)];
  target.click();
  return target.textContent;
});
console.log('tapped word', word);
await page.waitForSelector('.sheet', { timeout: 8000 });
await wait(500);
await shot('04-word-tafsir');
await page.evaluate(() => document.querySelector('.sheet-close')?.click());

// account: register and rate a page, then reload to prove sync
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('حسابي'));
  btn?.click();
});
await wait(700);
const registered = await page.evaluate(async () => {
  const email = `test-${Date.now()}@example.com`;
  const r = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'TestPass12345', name: 'تجربة' }),
  });
  const data = await r.json().catch(() => ({}));
  return { status: r.status, email, hasUser: !!data.user, recovery: !!data.recoveryCode };
});
console.log('register:', JSON.stringify(registered));

const rated = await page.evaluate(async () => {
  const me = await fetch('/api/auth/me').then((r) => r.json());
  const csrf = document.cookie.split('; ').find((c) => c.startsWith('qb2_csrf='))?.split('=')[1] || '';
  const r = await fetch('/api/ratings/page/2', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'x-csrf-token': decodeURIComponent(csrf) },
    body: JSON.stringify({ score: 9, note: 'اختبار المزامنة' }),
  });
  const back = await fetch('/api/surahs').then((res) => res.json());
  return { user: me.user?.email, putStatus: r.status, saved: back.pageRatings?.find((x) => x.page_n === 2) };
});
console.log('rate+sync:', JSON.stringify(rated));

await page.reload({ waitUntil: 'networkidle0' });
await wait(1200);
const afterReload = await page.evaluate(() => {
  const on = [...document.querySelectorAll('.seg.on')].length;
  return { segmentsOn: on, account: document.querySelector('.account-label')?.textContent };
});
console.log('after reload:', JSON.stringify(afterReload));
await shot('05-after-reload');

// mobile
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await page.goto(`${BASE}/#/surah/2`, { waitUntil: 'networkidle0' });
await page.waitForSelector('.page-svg svg', { timeout: 25000 });
await wait(900);
await shot('06-mobile-mushaf');
await page.evaluate(() => {
  const polys = [...document.querySelectorAll('.page-svg .ayahPolygon')];
  polys[1]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
await page.waitForSelector('.sheet', { timeout: 8000 });
await wait(600);
await shot('07-mobile-tafsir');

console.log('console errors:', JSON.stringify(errors.slice(0, 8), null, 1));
await browser.close();
