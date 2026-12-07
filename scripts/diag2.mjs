import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('node', ['scripts/dev-server.mjs'], { env: { ...process.env, PORT: '3125', PGLITE_DATA: 'memory://' }, stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { const r = await fetch('http://localhost:3125/api/health'); if (r.ok) break; } catch {} await new Promise(r => setTimeout(r, 400)); }
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 800, height: 900 } });
await p.setContent('<body style="margin:0;background:#fff"><img id="a" src="http://localhost:3125/img/002.svg" style="width:400px"><img id="b" src="http://localhost:3125/img/002.svg" style="width:400px"></body>');
await p.waitForTimeout(4000);
const info = await p.evaluate(() => Array.from(document.images).map(i => ({ w: i.naturalWidth, h: i.naturalHeight, complete: i.complete })));
console.log(JSON.stringify(info));
await p.screenshot({ path: '/downloads/qawem-v2/09-svg-standalone.png' });
await b.close(); server.kill();
