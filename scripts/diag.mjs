import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('node', ['scripts/dev-server.mjs'], { env: { ...process.env, PORT: '3124', PGLITE_DATA: 'memory://' }, stdio: 'inherit' });
for (let i = 0; i < 60; i++) { try { const r = await fetch('http://localhost:3124/api/health'); if (r.ok) break; } catch {} await new Promise(r => setTimeout(r, 500)); }
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('http://localhost:3124/');
const out = await p.evaluate(async () => {
  const r = await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'diag' + Date.now() + '@example.com', name: 'د', password: 'secret123' }) });
  return { status: r.status, body: await r.text(), cookie: document.cookie };
});
console.log(JSON.stringify(out));
await b.close(); server.kill();
