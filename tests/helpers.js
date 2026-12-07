import http from 'node:http';

export async function setupTestApp() {
  process.env.NODE_ENV = 'test';
  process.env.PGLITE_DATA = 'memory://';
  const { migrate } = await import('../db/migrate.mjs');
  const { getDb } = await import('../server/lib/db.js');
  const db = await getDb();
  await migrate(db);
  const { default: handler } = await import('../server/app.js');
  const server = http.createServer((req, res) => handler(req, res));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { db, server, base: `http://127.0.0.1:${port}` };
}

export function makeClient(base) {
  const jar = new Map();
  let ip = '10.0.0.1';
  return {
    setIp(value) { ip = value; },
    cookies() { return Array.from(jar.entries()).map(([k, v]) => `${k}=${v}`).join('; '); },
    csrf() { return jar.get('qb_csrf') || ''; },
    clearCookies() { jar.clear(); },
    async request(path, { method = 'GET', body, headers = {}, withCsrf = true, rawBody } = {}) {
      const h = { 'x-forwarded-for': ip, 'user-agent': 'vitest', ...headers };
      if (jar.size) h.cookie = this.cookies();
      if (body !== undefined || rawBody !== undefined) h['content-type'] = h['content-type'] || 'application/json';
      if (method !== 'GET' && withCsrf && this.csrf()) h['x-csrf'] = this.csrf();
      const payload = rawBody !== undefined ? rawBody : body === undefined ? undefined : JSON.stringify(body);
      const res = await fetch(base + path, { method, headers: h, body: payload });
      for (const raw of res.headers.getSetCookie?.() || []) {
        const [pair] = raw.split(';');
        const idx = pair.indexOf('=');
        const k = pair.slice(0, idx).trim();
        const v = decodeURIComponent(pair.slice(idx + 1).trim());
        if (v === '') jar.delete(k); else jar.set(k, v);
      }
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = text; }
      return { status: res.status, data, headers: res.headers };
    },
  };
}
