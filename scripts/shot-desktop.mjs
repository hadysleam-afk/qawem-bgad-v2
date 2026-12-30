import pkg from 'playwright-core';
import { spawn } from 'node:child_process';
const { chromium } = pkg;
const OUT = '/downloads/qawem-progress';
const server = spawn('node', ['scripts/dev-server.mjs'], { cwd: '/workspace/qbv2', env: { ...process.env, PORT: '3124', PGLITE_DATA: 'memory://' }, stdio: 'ignore' });
const stop = () => { try { server.kill('SIGTERM'); } catch {} };
for (let i = 0; i < 80; i += 1) { try { const r = await fetch('http://localhost:3124/api/health'); if (r.ok) break; } catch {} await new Promise((r) => setTimeout(r, 300)); }
const dk = (o) => { const d = new Date(); d.setDate(d.getDate() + o); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const seed = { pages: { 1: { s: 10, n: '', t: 1 }, 2: { s: 9, n: '', t: 2 }, 3: { s: 7, n: 'غلطة من آية ٩ لـ١٢', t: 3 }, 4: { s: 6, n: '', t: 4 }, 5: { s: 8, n: '', t: 5 }, 6: { s: 5, n: 'محتاج تثبيت الربع الأول', t: 6 }, 7: { s: 9, n: '', t: 7 }, 8: { s: 4, n: '', t: 8 }, 9: { s: 8, n: '', t: 9 }, 10: { s: 3, n: 'الآيات الأخيرة ضايعة', t: 10 }, 11: { s: 8, n: '', t: 11 }, 12: { s: 7, n: '', t: 12 } }, surahs: {}, dirtyPages: [], dirtySurahs: [], dirtyLogs: [], goals: { mem: 1, wird: 5 }, theme: 'dark', logs: { [dk(-6)]: { mem: [8], wird: { from: 1, to: 4, pages: 4 }, at: 1 }, [dk(-5)]: { mem: [9], wird: { from: 5, to: 9, pages: 5 }, at: 2 }, [dk(-3)]: { mem: [11], wird: { from: 10, to: 14, pages: 5 }, at: 3 }, [dk(-2)]: { mem: [12], wird: { from: 15, to: 19, pages: 5 }, at: 4 }, [dk(-1)]: { mem: [13], wird: { from: 20, to: 24, pages: 5 }, at: 5 } } };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
try {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, locale: 'ar-EG' });
  await ctx.addInitScript((s) => localStorage.setItem('qawem-bgad.v2', JSON.stringify(s)), seed);
  const p = await ctx.newPage();
  await p.goto('http://localhost:3124/', { waitUntil: 'networkidle' });
  await p.waitForSelector('.dash-hero');
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${OUT}/06-home-desktop.png` });
  await p.locator('.signature').screenshot({ path: `${OUT}/07-signature.png` });
  await p.locator('.tabbar').count();
  await ctx.close();
} finally { await b.close(); stop(); }
