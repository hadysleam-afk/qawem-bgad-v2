import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setupTestApp, makeClient } from './helpers.js';

let ctx;
let base;

beforeAll(async () => {
  ctx = await setupTestApp();
  base = ctx.base;
}, 120000);

afterAll(async () => {
  await new Promise((r) => ctx.server.close(r));
  await ctx.db.end();
});

function client(ip = '10.0.0.1') {
  const c = makeClient(base);
  c.setIp(ip);
  return c;
}

let counter = 0;
const uniqueEmail = () => `user${++counter}-${Date.now()}@example.com`;

describe('health and validation', () => {
  it('reports health', async () => {
    const res = await client().request('/api/health');
    expect(res.status).toBe(200);
    expect(res.data.ok).toBe(true);
  });

  it('rejects non-JSON bodies on writes', async () => {
    const res = await client().request('/api/auth/register', {
      method: 'POST', rawBody: 'email=x', headers: { 'content-type': 'text/plain' },
    });
    expect(res.status).toBe(415);
  });

  it('rejects malformed JSON', async () => {
    const res = await client().request('/api/auth/login', { method: 'POST', rawBody: '{bad' });
    expect(res.status).toBe(400);
  });

  it('rejects SQL injection attempts in the email field without crashing', async () => {
    const res = await client().request('/api/auth/login', {
      method: 'POST', body: { email: "' OR 1=1 --@x.com", password: 'whatever12' },
    });
    expect([400, 401]).toContain(res.status);
    const health = await client().request('/api/health');
    expect(health.status).toBe(200);
  });
});

describe('registration and sessions', () => {
  it('registers a user, sets cookies and returns a recovery code', async () => {
    const c = client('10.1.0.1');
    const email = uniqueEmail();
    const res = await c.request('/api/auth/register', { method: 'POST', body: { email, name: 'هادي', password: 'secret123' } });
    expect(res.status).toBe(201);
    expect(res.data.user.email).toBe(email);
    expect(res.data.recoveryCode).toMatch(/^[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}$/);
    expect(c.cookies()).toContain('qb_session=');
    const me = await c.request('/api/auth/me');
    expect(me.data.user.email).toBe(email);
  });

  it('refuses a duplicate email', async () => {
    const c = client('10.1.0.2');
    const email = uniqueEmail();
    await c.request('/api/auth/register', { method: 'POST', body: { email, password: 'secret123' } });
    const dup = await client('10.1.0.3').request('/api/auth/register', { method: 'POST', body: { email, password: 'secret123' } });
    expect(dup.status).toBe(409);
  });

  it('rejects short passwords and invalid emails', async () => {
    const c = client('10.1.0.4');
    expect((await c.request('/api/auth/register', { method: 'POST', body: { email: 'a@b.co', password: 'short' } })).status).toBe(400);
    expect((await c.request('/api/auth/register', { method: 'POST', body: { email: 'not-an-email', password: 'secret123' } })).status).toBe(400);
  });

  it('rejects writes without the CSRF header', async () => {
    const c = client('10.1.0.5');
    await c.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), password: 'secret123' } });
    const res = await c.request('/api/ratings/page/2', { method: 'PUT', body: { score: 5 }, withCsrf: false });
    expect(res.status).toBe(403);
    expect(res.data.error).toBe('csrf_failed');
  });

  it('rejects cross-origin writes', async () => {
    const c = client('10.1.0.6');
    await c.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), password: 'secret123' } });
    const res = await c.request('/api/ratings/page/2', {
      method: 'PUT', body: { score: 5 }, headers: { origin: 'https://evil.example' },
    });
    expect(res.status).toBe(403);
    expect(res.data.error).toBe('bad_origin');
  });

  it('keeps login errors generic for unknown users and wrong passwords', async () => {
    const email = uniqueEmail();
    const c = client('10.2.0.1');
    await c.request('/api/auth/register', { method: 'POST', body: { email, password: 'secret123' } });
    const wrong = await client('10.2.0.2').request('/api/auth/login', { method: 'POST', body: { email, password: 'wrongpass1' } });
    const unknown = await client('10.2.0.3').request('/api/auth/login', { method: 'POST', body: { email: 'nobody@example.com', password: 'wrongpass1' } });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.data.error).toBe(unknown.data.error);
  });

  it('rate limits repeated failed logins for one account', async () => {
    const email = uniqueEmail();
    const c = client('10.3.0.1');
    await c.request('/api/auth/register', { method: 'POST', body: { email, password: 'secret123' } });
    let last;
    for (let i = 0; i < 12; i++) {
      last = await client(`10.3.1.${i}`).request('/api/auth/login', { method: 'POST', body: { email, password: 'wrongpass1' } });
    }
    expect(last.status).toBe(429);
  });
});

describe('ratings', () => {
  it('stores page and surah ratings and returns them with the surah list', async () => {
    const c = client('10.4.0.1');
    await c.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), password: 'secret123' } });
    expect((await c.request('/api/ratings/page/2', { method: 'PUT', body: { score: 9, note: 'تمام' } })).status).toBe(200);
    expect((await c.request('/api/ratings/surah/2', { method: 'PUT', body: { score: 4 } })).status).toBe(200);
    const list = await c.request('/api/surahs');
    expect(list.data.surahs).toHaveLength(114);
    expect(list.data.pageRatings).toEqual([{ page_n: 2, score: 9, note: 'تمام' }]);
    expect(list.data.surahRatings).toEqual([{ surah_n: 2, score: 4 }]);
  });

  it('clears a rating when score is 0', async () => {
    const c = client('10.4.0.2');
    await c.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), password: 'secret123' } });
    await c.request('/api/ratings/page/3', { method: 'PUT', body: { score: 7 } });
    await c.request('/api/ratings/page/3', { method: 'PUT', body: { score: 0 } });
    const list = await c.request('/api/surahs');
    expect(list.data.pageRatings).toHaveLength(0);
  });

  it('validates ranges', async () => {
    const c = client('10.4.0.3');
    await c.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), password: 'secret123' } });
    expect((await c.request('/api/ratings/page/2', { method: 'PUT', body: { score: 11 } })).status).toBe(400);
    expect((await c.request('/api/ratings/page/605', { method: 'PUT', body: { score: 5 } })).status).toBe(400);
    expect((await c.request('/api/ratings/page/0', { method: 'PUT', body: { score: 5 } })).status).toBe(400);
    expect((await c.request('/api/ratings/surah/115', { method: 'PUT', body: { score: 3 } })).status).toBe(400);
    expect((await c.request('/api/ratings/surah/1', { method: 'PUT', body: { score: 6 } })).status).toBe(400);
  });

  it('requires a session for ratings', async () => {
    const res = await client('10.4.0.4').request('/api/ratings/page/2', { method: 'PUT', body: { score: 5 }, withCsrf: false });
    expect(res.status).toBe(401);
    expect(res.data.error).toBe('auth_required');
    const anon = await client('10.4.0.5').request('/api/surahs');
    expect(anon.status).toBe(200);
    expect(anon.data.pageRatings).toEqual([]);
  });

  it('keeps each user isolated', async () => {
    const a = client('10.5.0.1');
    const b = client('10.5.0.2');
    await a.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), password: 'secret123' } });
    await b.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), password: 'secret123' } });
    await a.request('/api/ratings/page/10', { method: 'PUT', body: { score: 10 } });
    const bList = await b.request('/api/surahs');
    expect(bList.data.pageRatings).toHaveLength(0);
    const aList = await a.request('/api/surahs');
    expect(aList.data.pageRatings).toHaveLength(1);
  });

  it('truncates long notes', async () => {
    const c = client('10.5.0.3');
    await c.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), password: 'secret123' } });
    const long = 'ا'.repeat(900);
    await c.request('/api/ratings/page/4', { method: 'PUT', body: { score: 5, note: long } });
    const list = await c.request('/api/surahs');
    expect(list.data.pageRatings[0].note.length).toBe(400);
  });
});

describe('backup and restore', () => {
  it('round-trips ratings', async () => {
    const c = client('10.6.0.1');
    await c.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), password: 'secret123' } });
    await c.request('/api/ratings/page/5', { method: 'PUT', body: { score: 8, note: 'x' } });
    await c.request('/api/ratings/surah/3', { method: 'PUT', body: { score: 5 } });
    const backup = await c.request('/api/backup');
    expect(backup.data.pages).toEqual([[5, 8, 'x']]);
    expect(backup.data.surahs).toEqual([[3, 5]]);

    await c.request('/api/ratings/page/5', { method: 'PUT', body: { score: 0 } });
    expect((await c.request('/api/backup')).data.pages).toHaveLength(0);

    const restore = await c.request('/api/backup', { method: 'POST', body: backup.data });
    expect(restore.status).toBe(200);
    expect(restore.data.pages).toBe(1);
    expect((await c.request('/api/backup')).data.pages).toEqual([[5, 8, 'x']]);
  });

  it('drops invalid rows instead of failing', async () => {
    const c = client('10.6.0.2');
    await c.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), password: 'secret123' } });
    const res = await c.request('/api/backup', {
      method: 'POST',
      body: { pages: [[0, 5, ''], [2, 99, ''], [3, 6, 'ok'], ['x', 'y', 'z']], surahs: [[0, 3], [1, 9], [2, 3]] },
    });
    expect(res.status).toBe(200);
    expect(res.data.pages).toBe(1);
    expect(res.data.surahs).toBe(1);
  });
});

describe('recovery and deletion', () => {
  it('resets the password with the recovery code and rotates the code', async () => {
    const email = uniqueEmail();
    const c = client('10.7.0.1');
    const reg = await c.request('/api/auth/register', { method: 'POST', body: { email, password: 'secret123' } });
    const code = reg.data.recoveryCode;

    const wrong = await client('10.7.0.2').request('/api/auth/recover', { method: 'POST', body: { email, recoveryCode: 'AAAAA-AAAAA-AAAAA-AAAAA', newPassword: 'newsecret1' } });
    expect(wrong.status).toBe(401);

    const fresh = client('10.7.0.3');
    const ok = await fresh.request('/api/auth/recover', { method: 'POST', body: { email, recoveryCode: code, newPassword: 'newsecret1' } });
    expect(ok.status).toBe(200);
    expect(ok.data.recoveryCode).not.toBe(code);

    const oldLogin = await client('10.7.0.4').request('/api/auth/login', { method: 'POST', body: { email, password: 'secret123' } });
    expect(oldLogin.status).toBe(401);
    const newLogin = await client('10.7.0.5').request('/api/auth/login', { method: 'POST', body: { email, password: 'newsecret1' } });
    expect(newLogin.status).toBe(200);

    const reuse = await client('10.7.0.6').request('/api/auth/recover', { method: 'POST', body: { email, recoveryCode: code, newPassword: 'another123' } });
    expect(reuse.status).toBe(401);
  });

  it('deletes the account only with the password', async () => {
    const c = client('10.8.0.1');
    const email = uniqueEmail();
    await c.request('/api/auth/register', { method: 'POST', body: { email, password: 'secret123' } });
    expect((await c.request('/api/account', { method: 'DELETE', body: { password: 'wrongpass1' } })).status).toBe(401);
    expect((await c.request('/api/account', { method: 'DELETE', body: { password: 'secret123' } })).status).toBe(200);
    expect((await c.request('/api/auth/me')).data.user).toBeNull();
    const login = await client('10.8.0.2').request('/api/auth/login', { method: 'POST', body: { email, password: 'secret123' } });
    expect(login.status).toBe(401);
  });
});

describe('security headers', () => {
  it('sets hardened headers on API responses', async () => {
    const res = await client('10.9.0.1').request('/api/health');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
});


describe('daily log', () => {
  it('saves a day, reads it back with the surah list, and survives a backup round-trip', async () => {
    const c = client('10.7.0.1');
    await c.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), name: 'هادي', password: 'secret123' } });
    const put = await c.request('/api/log/2026-12-30', {
      method: 'PUT',
      body: { mem: [58, 58, 59], memNote: 'تثبيت', wird: { from: 10, to: 14, pages: 5, note: 'ورد المساء' } },
    });
    expect(put.status).toBe(200);
    expect(put.data.mem).toEqual([58, 59]);

    const list = await c.request('/api/surahs');
    expect(list.status).toBe(200);
    const day = list.data.logs.find((row) => row.day === '2026-12-30');
    expect(day).toBeTruthy();
    expect(day.mem).toEqual([58, 59]);
    expect(day.wird).toEqual({ from: 10, to: 14, pages: 5, note: 'ورد المساء' });

    const backup = await c.request('/api/backup');
    expect(backup.data.logs.length).toBe(1);

    const restored = await c.request('/api/backup', { method: 'POST', body: { pages: [[1, 9, '']], surahs: [], logs: backup.data.logs } });
    expect(restored.status).toBe(200);
    expect(restored.data.logs).toBe(1);
  });

  it('rejects a bad day and keeps users apart', async () => {
    const a = client('10.7.1.1');
    const b = client('10.7.1.2');
    await a.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), name: 'أ', password: 'secret123' } });
    await b.request('/api/auth/register', { method: 'POST', body: { email: uniqueEmail(), name: 'ب', password: 'secret123' } });
    const bad = await a.request('/api/log/2026-13-40', { method: 'PUT', body: { mem: [1] } });
    expect(bad.status).toBe(400);
    await a.request('/api/log/2026-12-29', { method: 'PUT', body: { mem: [3] } });
    const other = await b.request('/api/log');
    expect(other.status).toBe(200);
    expect(other.data.logs.length).toBe(0);
  });

  it('needs a session', async () => {
    const res = await client('10.7.2.1').request('/api/log/2026-12-30', { method: 'PUT', body: { mem: [1] } });
    expect(res.status).toBe(401);
  });
});
