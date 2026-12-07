// Local server: built client + /img from assets/img + the real API handler.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import handler from '../server/app.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'client/dist');
const IMG = join(ROOT, 'assets/img');
const PORT = Number(process.env.PORT || 3000);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

async function serveFile(res, path, cache) {
  try {
    const info = await stat(path);
    if (!info.isFile()) return false;
    const body = await readFile(path);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(path)] || 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': cache || 'no-cache',
    });
    res.end(body);
    return true;
  } catch {
    return false;
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith('/api/')) return handler(req, res);

  if (url.pathname.startsWith('/img/')) {
    const name = normalize(url.pathname.replace('/img/', '')).replace(/^(\.\.[/\\])+/, '');
    if (!/^\d{3}\.svg$/.test(name)) { res.writeHead(404); return res.end('not found'); }
    const ok = await serveFile(res, join(IMG, name), 'public, max-age=31536000, immutable');
    if (!ok) { res.writeHead(404); res.end('missing'); }
    return;
  }

  const safe = normalize(url.pathname).replace(/^(\.\.[/\\])+/, '');
  const file = join(DIST, safe === '/' ? 'index.html' : safe);
  if (await serveFile(res, file)) return;
  const ok = await serveFile(res, join(DIST, 'index.html'));
  if (!ok) { res.writeHead(404); res.end('build the client first: npm run build'); }
});

if (process.env.PGLITE_DATA) {
  const { migrate } = await import('../db/migrate.mjs');
  await migrate();
  console.log('local database ready');
}

server.listen(PORT, () => console.log(`qawem-bgad dev server on http://localhost:${PORT}`));
