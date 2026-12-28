import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { parseCookies, setCookie, clearCookie } from './http.js';

const scrypt = promisify(scryptCb);

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };
export const SESSION_COOKIE = 'qb_session';
export const CSRF_COOKIE = 'qb_csrf';
const SESSION_DAYS = 90;

export async function hashSecret(secret) {
  const salt = randomBytes(16);
  const key = await scrypt(secret, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifySecret(secret, stored) {
  try {
    const [scheme, N, r, p, saltB64, hashB64] = String(stored).split('$');
    if (scheme !== 'scrypt') return false;
    const salt = Buffer.from(saltB64, 'base64');
    const expected = Buffer.from(hashB64, 'base64');
    const key = await scrypt(secret, salt, expected.length, { N: Number(N), r: Number(r), p: Number(p) });
    return key.length === expected.length && timingSafeEqual(key, expected);
  } catch {
    return false;
  }
}

export function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url');
}

export function newId(prefix) {
  return `${prefix}_${randomBytes(12).toString('hex')}`;
}

// Human-typable recovery code: 4 groups of 5 base32 characters.
export function newRecoveryCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const raw = randomBytes(20);
  let out = '';
  for (let i = 0; i < 20; i++) {
    out += alphabet[raw[i] % alphabet.length];
    if (i % 5 === 4 && i < 19) out += '-';
  }
  return out;
}

export function normaliseRecovery(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export async function createSession(db, userId, req, res) {
  const token = randomToken();
  const csrf = randomToken(24);
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000);
  const ua = sha256(String(req.headers['user-agent'] || '')).slice(0, 32);
  await db.query(
    `INSERT INTO sessions (id, user_id, token_hash, csrf_hash, expires_at, ua_hash)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [newId('sess'), userId, sha256(token), sha256(csrf), expires, ua],
  );
  // Record the sign-in so "last active" is answerable.
  await db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [userId]);
  setCookie(res, SESSION_COOKIE, token, { maxAge: SESSION_DAYS * 86400 });
  setCookie(res, CSRF_COOKIE, csrf, { maxAge: SESSION_DAYS * 86400, httpOnly: false });
  return { token, csrf, expires };
}

export async function loadSession(db, req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const { rows } = await db.query(
    `SELECT s.id AS session_id, s.csrf_hash, s.expires_at, u.id, u.email, u.name, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  if (!rows.length) return null;
  const row = rows[0];
  return {
    sessionId: row.session_id,
    csrfHash: row.csrf_hash,
    user: { id: row.id, email: row.email, name: row.name, createdAt: row.created_at },
  };
}

export async function destroySession(db, req, res) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (token) await db.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
  clearCookie(res, SESSION_COOKIE);
  clearCookie(res, CSRF_COOKIE);
}

export function csrfValid(session, req) {
  const header = req.headers['x-csrf'];
  if (!header || !session?.csrfHash) return false;
  const a = Buffer.from(sha256(header));
  const b = Buffer.from(session.csrfHash);
  return a.length === b.length && timingSafeEqual(a, b);
}
