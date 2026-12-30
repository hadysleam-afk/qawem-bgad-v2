// Framework-free API router. Runs unchanged on Vercel Functions and in local tests.
import { json, fail, readJson, clientKey, originOk } from './lib/http.js';
import { getDb } from './lib/db.js';
import {
  hashSecret, verifySecret, loadSession, createSession, destroySession, csrfValid,
  newId, newRecoveryCode, normaliseRecovery,
} from './lib/auth.js';
import { hit } from './lib/ratelimit.js';
import { isEmail, cleanName, passwordProblem, cleanNote, intInRange } from './lib/validate.js';

const LIMITS = {
  loginPerIp: [20, 900],
  loginPerEmail: [10, 900],
  registerPerIp: [5, 3600],
  recoverPerIp: [5, 3600],
  writePerUser: [180, 60],
};

function route(path) {
  const m = path.match(/^\/ratings\/(page|surah)\/(\d{1,3})$/);
  if (m) return { name: m[1] === 'page' ? 'page-rating' : 'surah-rating', param: Number(m[2]) };
  const log = path.match(/^\/log\/(\d{4}-\d{2}-\d{2})$/);
  if (log) return { name: 'log-day', day: log[1] };
  const table = {
    '/health': 'health',
    '/auth/register': 'register',
    '/auth/login': 'login',
    '/auth/logout': 'logout',
    '/auth/me': 'me',
    '/auth/recover': 'recover',
    '/surahs': 'surahs',
    '/backup': 'backup',
    '/log': 'logs',
    '/account': 'account',
  };
  return table[path] ? { name: table[path] } : null;
}

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// A day of the log as the client reads it back.
function logRow(row) {
  return {
    day: row.day,
    mem: row.mem || [],
    memNote: row.mem_note || '',
    wird: { from: row.wird_from || 0, to: row.wird_to || 0, pages: row.wird_pages || 0, note: row.wird_note || '' },
    at: row.updated_at,
  };
}

const LOG_SELECT = `SELECT to_char(day, 'YYYY-MM-DD') AS day, mem, mem_note, wird_from, wird_to, wird_pages, wird_note, updated_at
  FROM daily_logs WHERE user_id = $1`;

// Deploying must not depend on someone remembering to run the migration: the log
// table is created the first time anything touches it. Safe to run repeatedly.
let logsTableReady = null;
function ensureLogsTable(db) {
  if (!logsTableReady) {
    logsTableReady = db
      .exec(`CREATE TABLE IF NOT EXISTS daily_logs (
        user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        day        DATE NOT NULL,
        mem        SMALLINT[] NOT NULL DEFAULT '{}',
        mem_note   TEXT NOT NULL DEFAULT '',
        wird_from  SMALLINT,
        wird_to    SMALLINT,
        wird_pages SMALLINT NOT NULL DEFAULT 0,
        wird_note  TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, day)
      )`)
      .catch((err) => { logsTableReady = null; throw err; });
  }
  return logsTableReady;
}

function cleanDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10) === value ? value : null;
}

function cleanLogBody(body) {
  const mem = Array.isArray(body.mem)
    ? Array.from(new Set(body.mem.map((v) => intInRange(v, 1, 604)).filter(Boolean))).sort((a, b) => a - b).slice(0, 60)
    : [];
  const memNote = cleanNote(body.memNote);
  const wird = body.wird && typeof body.wird === 'object' ? body.wird : {};
  const from = intInRange(wird.from, 1, 604);
  const to = intInRange(wird.to, 1, 604);
  let pages = Number(wird.pages);
  if (!Number.isInteger(pages) || pages < 0 || pages > 604) pages = from && to ? Math.abs(to - from) + 1 : 0;
  const note = cleanNote(wird.note);
  return { mem, memNote, from, to, pages, note };
}

// Writes that must work before a session exists. They are still origin-checked.
const PUBLIC_WRITES = new Set(['register', 'login', 'recover', 'logout']);

async function guardWrite(req, res, db, session, name) {
  if (!originOk(req)) {
    fail(res, 403, 'bad_origin', 'طلب من أصل غير معروف');
    return false;
  }
  if (PUBLIC_WRITES.has(name)) {
    // Logout invalidates a session, so it needs the CSRF token when one exists.
    if (name === 'logout' && session && !csrfValid(session, req)) {
      fail(res, 403, 'csrf_failed', 'الطلب غير موثّق');
      return false;
    }
    return true;
  }
  if (!session) {
    fail(res, 401, 'auth_required', 'لازم تسجل دخول الأول');
    return false;
  }
  if (!csrfValid(session, req)) {
    fail(res, 403, 'csrf_failed', 'الطلب غير موثّق');
    return false;
  }
  const rl = await hit(db, `write:${session.user.id}`, ...LIMITS.writePerUser);
  if (!rl.allowed) {
    json(res, 429, { error: 'rate_limited', message: 'استنى شوية وحاول تاني' }, { 'Retry-After': String(rl.retryAfter) });
    return false;
  }
  return true;
}

async function audit(db, userId, action, req) {
  try {
    await db.query('INSERT INTO audit_log (user_id, action, ip_hash) VALUES ($1,$2,$3)', [userId, action, clientKey(req)]);
  } catch { /* audit must never break a request */ }
}

export default async function handler(req, res) {
  let path = '/';
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    path = url.pathname.replace(/^\/api(?=\/|$)/, '') || '/';
    if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);

    const match = route(path);
    if (!match) return fail(res, 404, 'not_found', 'المسار غير موجود');

    const db = await getDb();
    const method = req.method || 'GET';
    const isWrite = WRITE_METHODS.has(method);
    const session = await loadSession(db, req);
    if (isWrite && !(await guardWrite(req, res, db, session, match.name))) return;

    switch (match.name) {
      case 'health':
        await db.query('SELECT 1');
        return json(res, 200, { ok: true, db: db.kind });

      case 'register': {
        if (method !== 'POST') return fail(res, 405, 'method_not_allowed', 'طريقة غير مسموحة');
        const rl = await hit(db, `register:${clientKey(req)}`, ...LIMITS.registerPerIp);
        if (!rl.allowed) return json(res, 429, { error: 'rate_limited', message: 'محاولات كتير، حاول بعد شوية' }, { 'Retry-After': String(rl.retryAfter) });
        const body = await readJson(req);
        if (!isEmail(body.email)) return fail(res, 400, 'invalid_email', 'الإيميل مش صحيح');
        const pwProblem = passwordProblem(body.password);
        if (pwProblem) return fail(res, 400, pwProblem, 'الباسورد لازم ٨ حروف على الأقل');
        const email = String(body.email).trim().toLowerCase();
        const name = cleanName(body.name) || email.split('@')[0];
        const existing = await db.query('SELECT 1 FROM users WHERE email = $1', [email]);
        if (existing.rows.length) return fail(res, 409, 'email_taken', 'الإيميل ده متسجل قبل كده');
        const recovery = newRecoveryCode();
        const userId = newId('usr');
        await db.query(
          'INSERT INTO users (id, email, name, pass_hash, recovery_hash) VALUES ($1,$2,$3,$4,$5)',
          [userId, email, name, await hashSecret(body.password), await hashSecret(normaliseRecovery(recovery))],
        );
        await createSession(db, userId, req, res);
        await audit(db, userId, 'register', req);
        return json(res, 201, {
          user: { id: userId, email, name },
          recoveryCode: recovery,
        });
      }

      case 'login': {
        if (method !== 'POST') return fail(res, 405, 'method_not_allowed', 'طريقة غير مسموحة');
        const ipLimit = await hit(db, `login-ip:${clientKey(req)}`, ...LIMITS.loginPerIp);
        if (!ipLimit.allowed) return json(res, 429, { error: 'rate_limited', message: 'محاولات كتير، حاول بعد شوية' }, { 'Retry-After': String(ipLimit.retryAfter) });
        const body = await readJson(req);
        if (!isEmail(body.email) || typeof body.password !== 'string') {
          return fail(res, 401, 'bad_credentials', 'الإيميل أو الباسورد غلط');
        }
        const email = String(body.email).trim().toLowerCase();
        const emailLimit = await hit(db, `login-mail:${email}`, ...LIMITS.loginPerEmail);
        if (!emailLimit.allowed) return json(res, 429, { error: 'rate_limited', message: 'محاولات كتير على الحساب ده' }, { 'Retry-After': String(emailLimit.retryAfter) });
        const { rows } = await db.query('SELECT id, email, name, pass_hash FROM users WHERE email = $1', [email]);
        const user = rows[0];
        const ok = user ? await verifySecret(body.password, user.pass_hash) : await verifySecret(body.password, 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAA');
        if (!user || !ok) return fail(res, 401, 'bad_credentials', 'الإيميل أو الباسورد غلط');
        await db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);
        await createSession(db, user.id, req, res);
        await audit(db, user.id, 'login', req);
        return json(res, 200, { user: { id: user.id, email: user.email, name: user.name } });
      }

      case 'logout': {
        if (method !== 'POST') return fail(res, 405, 'method_not_allowed', 'طريقة غير مسموحة');
        await destroySession(db, req, res);
        return json(res, 200, { ok: true });
      }

      case 'me': {
        if (!session) return json(res, 200, { user: null });
        return json(res, 200, { user: session.user });
      }

      case 'recover': {
        if (method !== 'POST') return fail(res, 405, 'method_not_allowed', 'طريقة غير مسموحة');
        const rl = await hit(db, `recover:${clientKey(req)}`, ...LIMITS.recoverPerIp);
        if (!rl.allowed) return json(res, 429, { error: 'rate_limited', message: 'محاولات كتير، حاول بعد شوية' }, { 'Retry-After': String(rl.retryAfter) });
        const body = await readJson(req);
        const pwProblem = passwordProblem(body.newPassword);
        if (!isEmail(body.email) || !body.recoveryCode || pwProblem) {
          return fail(res, 400, 'invalid_request', 'البيانات ناقصة أو مش صحيحة');
        }
        const email = String(body.email).trim().toLowerCase();
        const { rows } = await db.query('SELECT id, recovery_hash FROM users WHERE email = $1', [email]);
        const user = rows[0];
        const ok = user ? await verifySecret(normaliseRecovery(body.recoveryCode), user.recovery_hash) : false;
        if (!user || !ok) return fail(res, 401, 'bad_recovery', 'كود الاسترجاع مش صحيح');
        const recovery = newRecoveryCode();
        await db.query('UPDATE users SET pass_hash = $2, recovery_hash = $3 WHERE id = $1', [
          user.id, await hashSecret(body.newPassword), await hashSecret(normaliseRecovery(recovery)),
        ]);
        await db.query('DELETE FROM sessions WHERE user_id = $1', [user.id]);
        await createSession(db, user.id, req, res);
        await audit(db, user.id, 'recover', req);
        return json(res, 200, { ok: true, recoveryCode: recovery });
      }

      case 'surahs': {
        const { rows } = await db.query(
          'SELECT n, name_ar, name_en, ayat, page_from, page_to, place, rev_order, bismillah FROM surahs ORDER BY n',
        );
        let pages = [];
        let surahs = [];
        let logs = [];
        if (session) {
          const p = await db.query('SELECT page_n, score, note FROM page_ratings WHERE user_id = $1 ORDER BY page_n', [session.user.id]);
          const s = await db.query('SELECT surah_n, score FROM surah_ratings WHERE user_id = $1 ORDER BY surah_n', [session.user.id]);
          const l = await db.query(`${LOG_SELECT} ORDER BY day`, [session.user.id]);
          pages = p.rows;
          surahs = s.rows;
          logs = l.rows.map(logRow);
        }
        return json(res, 200, { surahs: rows, pageRatings: pages, surahRatings: surahs, logs });
      }

      case 'page-rating': {
        if (method !== 'PUT') return fail(res, 405, 'method_not_allowed', 'طريقة غير مسموحة');
        if (!session) return fail(res, 401, 'auth_required', 'لازم تسجل دخول الأول');
        const page = match.param;
        if (!intInRange(page, 1, 604)) return fail(res, 400, 'invalid_page', 'رقم الصفحة غلط');
        const body = await readJson(req);
        const score = Number(body.score);
        if (!Number.isInteger(score) || score < 0 || score > 10) return fail(res, 400, 'invalid_score', 'التقييم من ١ لـ١٠');
        const note = cleanNote(body.note);
        if (score === 0) {
          await db.query('DELETE FROM page_ratings WHERE user_id = $1 AND page_n = $2', [session.user.id, page]);
        } else {
          await db.query(
            `INSERT INTO page_ratings (user_id, page_n, score, note, updated_at)
             VALUES ($1,$2,$3,$4, now())
             ON CONFLICT (user_id, page_n) DO UPDATE SET score = EXCLUDED.score, note = EXCLUDED.note, updated_at = now()`,
            [session.user.id, page, score, note],
          );
        }
        return json(res, 200, { ok: true, page, score, note });
      }

      case 'surah-rating': {
        if (method !== 'PUT') return fail(res, 405, 'method_not_allowed', 'طريقة غير مسموحة');
        if (!session) return fail(res, 401, 'auth_required', 'لازم تسجل دخول الأول');
        const surah = match.param;
        if (!intInRange(surah, 1, 114)) return fail(res, 400, 'invalid_surah', 'رقم السورة غلط');
        const body = await readJson(req);
        const score = Number(body.score);
        if (!Number.isInteger(score) || score < 0 || score > 5) return fail(res, 400, 'invalid_score', 'التقييم من ١ لـ٥');
        if (score === 0) {
          await db.query('DELETE FROM surah_ratings WHERE user_id = $1 AND surah_n = $2', [session.user.id, surah]);
        } else {
          await db.query(
            `INSERT INTO surah_ratings (user_id, surah_n, score, updated_at)
             VALUES ($1,$2,$3, now())
             ON CONFLICT (user_id, surah_n) DO UPDATE SET score = EXCLUDED.score, updated_at = now()`,
            [session.user.id, surah, score],
          );
        }
        return json(res, 200, { ok: true, surah, score });
      }

      case 'logs': {
        if (method !== 'GET') return fail(res, 405, 'method_not_allowed', 'طريقة غير مسموحة');
        if (!session) return fail(res, 401, 'auth_required', 'لازم تسجل دخول الأول');
        await ensureLogsTable(db);
        const { rows } = await db.query(`${LOG_SELECT} ORDER BY day`, [session.user.id]);
        return json(res, 200, { logs: rows.map(logRow) });
      }

      case 'log-day': {
        if (method !== 'PUT') return fail(res, 405, 'method_not_allowed', 'طريقة غير مسموحة');
        if (!session) return fail(res, 401, 'auth_required', 'لازم تسجل دخول الأول');
        const day = cleanDay(match.day);
        if (!day) return fail(res, 400, 'invalid_day', 'التاريخ غلط');
        const body = await readJson(req);
        const clean = cleanLogBody(body);
        await ensureLogsTable(db);
        await db.query(
          `INSERT INTO daily_logs (user_id, day, mem, mem_note, wird_from, wird_to, wird_pages, wird_note, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8, now())
           ON CONFLICT (user_id, day) DO UPDATE SET
             mem = EXCLUDED.mem, mem_note = EXCLUDED.mem_note, wird_from = EXCLUDED.wird_from,
             wird_to = EXCLUDED.wird_to, wird_pages = EXCLUDED.wird_pages, wird_note = EXCLUDED.wird_note,
             updated_at = now()`,
          [session.user.id, day, clean.mem, clean.memNote, clean.from, clean.to, clean.pages, clean.note],
        );
        return json(res, 200, { ok: true, day, ...clean });
      }

      case 'backup': {
        if (!session) return fail(res, 401, 'auth_required', 'لازم تسجل دخول الأول');
        if (method === 'GET') {
          const p = await db.query('SELECT page_n, score, note FROM page_ratings WHERE user_id = $1 ORDER BY page_n', [session.user.id]);
          const s = await db.query('SELECT surah_n, score FROM surah_ratings WHERE user_id = $1 ORDER BY surah_n', [session.user.id]);
          const l = await db.query(`${LOG_SELECT} ORDER BY day`, [session.user.id]);
          return json(res, 200, {
            version: 3,
            exportedAt: new Date().toISOString(),
            pages: p.rows.map((r) => [r.page_n, r.score, r.note]),
            surahs: s.rows.map((r) => [r.surah_n, r.score]),
            logs: l.rows.map(logRow),
          });
        }
        if (method !== 'POST') return fail(res, 405, 'method_not_allowed', 'طريقة غير مسموحة');
        const body = await readJson(req, 256 * 1024);
        const pages = Array.isArray(body.pages) ? body.pages.slice(0, 604) : [];
        const surahs = Array.isArray(body.surahs) ? body.surahs.slice(0, 114) : [];
        const cleanPages = pages
          .map((row) => [intInRange(row?.[0], 1, 604), intInRange(row?.[1], 1, 10), cleanNote(row?.[2])])
          .filter((row) => row[0] && row[1]);
        const cleanSurahs = surahs
          .map((row) => [intInRange(row?.[0], 1, 114), intInRange(row?.[1], 1, 5)])
          .filter((row) => row[0] && row[1]);
        const rawLogs = Array.isArray(body.logs) ? body.logs.slice(0, 1000) : [];
        const cleanLogs = rawLogs
          .map((row) => ({ day: cleanDay(row?.day), ...cleanLogBody(row || {}) }))
          .filter((row) => row.day);
        await ensureLogsTable(db);
        await db.transaction(async (tx) => {
          await tx.query('DELETE FROM page_ratings WHERE user_id = $1', [session.user.id]);
          if (cleanPages.length) {
            await tx.query(
              `INSERT INTO page_ratings (user_id, page_n, score, note)
               SELECT $1, page, score, note FROM unnest($2::smallint[], $3::smallint[], $4::text[]) AS t(page, score, note)`,
              [session.user.id, cleanPages.map((r) => r[0]), cleanPages.map((r) => r[1]), cleanPages.map((r) => r[2])],
            );
          }
          for (const row of cleanLogs) {
            await tx.query(
              `INSERT INTO daily_logs (user_id, day, mem, mem_note, wird_from, wird_to, wird_pages, wird_note)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
               ON CONFLICT (user_id, day) DO UPDATE SET
                 mem = EXCLUDED.mem, mem_note = EXCLUDED.mem_note, wird_from = EXCLUDED.wird_from,
                 wird_to = EXCLUDED.wird_to, wird_pages = EXCLUDED.wird_pages, wird_note = EXCLUDED.wird_note`,
              [session.user.id, row.day, row.mem, row.memNote, row.from, row.to, row.pages, row.note],
            );
          }
          await tx.query('DELETE FROM surah_ratings WHERE user_id = $1', [session.user.id]);
          if (cleanSurahs.length) {
            await tx.query(
              `INSERT INTO surah_ratings (user_id, surah_n, score)
               SELECT $1, surah, score FROM unnest($2::smallint[], $3::smallint[]) AS t(surah, score)`,
              [session.user.id, cleanSurahs.map((r) => r[0]), cleanSurahs.map((r) => r[1])],
            );
          }
        });
        await audit(db, session.user.id, 'restore', req);
        return json(res, 200, { ok: true, pages: cleanPages.length, surahs: cleanSurahs.length, logs: cleanLogs.length });
      }

      case 'account': {
        if (method !== 'DELETE') return fail(res, 405, 'method_not_allowed', 'طريقة غير مسموحة');
        if (!session) return fail(res, 401, 'auth_required', 'لازم تسجل دخول الأول');
        const body = await readJson(req);
        const { rows } = await db.query('SELECT pass_hash FROM users WHERE id = $1', [session.user.id]);
        if (!rows.length || !(await verifySecret(body.password, rows[0].pass_hash))) {
          return fail(res, 401, 'bad_credentials', 'الباسورد غلط');
        }
        await db.query('DELETE FROM users WHERE id = $1', [session.user.id]);
        await destroySession(db, req, res);
        return json(res, 200, { ok: true });
      }

      default:
        return fail(res, 404, 'not_found', 'المسار غير موجود');
    }
  } catch (err) {
    const status = err?.status || 500;
    if (status >= 500) console.error('api_error', path, err?.message);
    return fail(res, status, err?.message || 'server_error', status >= 500 ? 'حصلت مشكلة، حاول تاني' : 'طلب غير صحيح');
  }
}
