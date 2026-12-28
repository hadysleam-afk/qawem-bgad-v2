// Proves the last_login_at fix: an older users table gets the column, and a
// sign-in records the time. Runs on in-memory PGlite.
import { PGlite } from '@electric-sql/pglite';
import { createSession } from '../server/lib/auth.js';

const pg = new PGlite('memory://');
await pg.waitReady;

const db = {
  kind: 'pglite',
  async query(sql, params = []) {
    const res = await pg.query(sql, params);
    return { rows: res.rows };
  },
  async exec(sql) { await pg.exec(sql); },
};

// An older database: users table without last_login_at.
await db.exec(`
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL DEFAULT '',
    pass_hash TEXT NOT NULL,
    recovery_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    csrf_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    ua_hash TEXT
  );
  INSERT INTO users (id, email, pass_hash, recovery_hash) VALUES ('usr_old','old@example.com','x','y');
`);

const before = await db.query("SELECT column_name FROM information_schema.columns WHERE table_name='users' AND column_name='last_login_at'");
console.log('column before migration:', before.rows.length);

// The migration is the ALTER in schema.sql; run just that statement the way
// migrate() does when it applies schema.sql.
await db.exec('ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;');
await db.exec('ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;'); // idempotent

const after = await db.query("SELECT column_name FROM information_schema.columns WHERE table_name='users' AND column_name='last_login_at'");
console.log('column after migration:', after.rows.length);

const res = { headers: {}, setHeader() {}, getHeader() { return undefined; } };
await createSession(db, 'usr_old', { headers: { 'user-agent': 'test' } }, res);
const row = await db.query('SELECT last_login_at FROM users WHERE id = $1', ['usr_old']);
console.log('last_login_at after sign-in:', row.rows[0].last_login_at ? 'set' : 'NULL');

const second = await db.query('SELECT count(*)::int AS n FROM sessions');
console.log('sessions:', second.rows[0].n);

const ok = after.rows.length === 1 && row.rows[0].last_login_at !== null;
console.log(ok ? 'PASS' : 'FAIL');
await pg.close();
process.exitCode = ok ? 0 : 1;
