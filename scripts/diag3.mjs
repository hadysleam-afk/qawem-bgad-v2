import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('node', ['scripts/dev-server.mjs'], { env: { ...process.env, PORT: '3126', PGLITE_DATA: 'memory://' }, stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { const r = await fetch('http://localhost:3126/api/health'); if (r.ok) break; } catch {} await new Promise(r => setTimeout(r, 400)); }
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
await p.goto('http://localhost:3126/#/surah/2', { waitUntil: 'networkidle' });
await p.waitForTimeout(6000);
const state = await p.evaluate(() => Array.from(document.querySelectorAll('.page-frame img')).slice(0,3).map(i => ({ src: i.getAttribute('src'), complete: i.complete, nw: i.naturalWidth, rect: i.getBoundingClientRect().height })));
console.log(JSON.stringify(state));
await p.locator('.page-frame').first().screenshot({ path: '/downloads/qawem-v2/10-first-page.png' });
await b.close(); server.kill();
