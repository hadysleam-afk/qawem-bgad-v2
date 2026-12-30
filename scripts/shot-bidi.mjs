import pkg from 'playwright-core';
const { chromium } = pkg;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 520, height: 560 }, deviceScaleFactor: 2 });
await p.goto('file:///tmp/bidi.html');
await p.screenshot({ path: '/downloads/qawem-progress/bidi.png' });
await b.close();
