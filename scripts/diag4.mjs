import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('node', ['scripts/dev-server.mjs'], { env: { ...process.env, PORT: '3128', PGLITE_DATA: 'memory://' }, stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { const r = await fetch('http://localhost:3128/api/health'); if (r.ok) break; } catch {} await new Promise(r => setTimeout(r, 400)); }
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 950 } });
await p.goto('http://localhost:3128/#/surah/2', { waitUntil: 'networkidle' });
await p.waitForTimeout(3000);
const info = await p.evaluate(() => {
  const frames = Array.from(document.querySelectorAll('.page-frame')).slice(0, 3);
  return frames.map((f) => {
    const img = f.querySelector('img');
    const r = f.getBoundingClientRect();
    const ir = img ? img.getBoundingClientRect() : null;
    return {
      frame: { w: Math.round(r.width), h: Math.round(r.height), cls: f.className },
      img: img ? { src: img.getAttribute('src'), nw: img.naturalWidth, nh: img.naturalHeight, w: Math.round(ir.width), h: Math.round(ir.height), opacity: getComputedStyle(img).opacity, objectFit: getComputedStyle(img).objectFit } : null,
      styles: { pageBlockH: Math.round(f.closest('.page-block').getBoundingClientRect().height) },
    };
  });
});
console.log(JSON.stringify(info, null, 1));
await b.close(); server.kill();
