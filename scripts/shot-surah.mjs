import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('node', ['scripts/dev-server.mjs'], { env: { ...process.env, PORT: '3127', PGLITE_DATA: 'memory://' }, stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { const r = await fetch('http://localhost:3127/api/health'); if (r.ok) break; } catch {} await new Promise(r => setTimeout(r, 400)); }
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 950 }, locale: 'ar-EG' });
await p.goto('http://localhost:3127/#/surah/2', { waitUntil: 'networkidle' });
await p.waitForSelector('.page-frame.ready img.ready');
await p.waitForFunction(() => {
  const img = document.querySelector('.page-frame img');
  return img && img.complete && img.naturalWidth > 0 && getComputedStyle(img).opacity === '1';
}, { timeout: 20000 });
await p.waitForTimeout(1200);
await p.locator('.seg').nth(7).click();
await p.waitForTimeout(600);
await p.evaluate(() => window.scrollTo({ top: 0 }));
await p.waitForTimeout(1500);
await p.screenshot({ path: '/downloads/qawem-v2/05-surah-desktop.png' });
await p.evaluate(() => { const f = document.querySelectorAll('.page-block')[1]; f.scrollIntoView({ block: 'start' }); });
await p.waitForTimeout(2000);
await p.screenshot({ path: '/downloads/qawem-v2/05b-surah-page3.png' });

await b.close(); server.kill();
console.log('done');
