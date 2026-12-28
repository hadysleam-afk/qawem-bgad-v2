import { readFileSync } from 'node:fs';
import pg from 'pg';

const env = readFileSync('/tmp/v2prod.env', 'utf8');
const line = env.split('\n').find((l) => l.startsWith('DATABASE_URL='));
const url = line.slice('DATABASE_URL='.length).trim().replace(/^["']|["']$/g, '');
const c = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await c.connect();

const r = await c.query(`SELECT
  count(*)::int AS total,
  count(*) FILTER (WHERE last_login_at IS NULL)::int AS never_logged_in,
  count(*) FILTER (WHERE last_login_at > now() - interval '30 days')::int AS active30,
  count(*) FILTER (WHERE last_login_at > now() - interval '7 days')::int AS active7,
  max(last_login_at)::date AS last_login,
  min(created_at)::date AS first_signup,
  max(created_at)::date AS last_signup
FROM users`);
console.log('users:', JSON.stringify(r.rows[0], null, 0));

const perUser = await c.query(`SELECT u.created_at::date AS signed_up, (SELECT count(*) FROM page_ratings p WHERE p.user_id = u.id)::int AS ratings
FROM users u ORDER BY u.created_at`);
console.log('per user (signup date, ratings count):', JSON.stringify(perUser.rows));

const all = await c.query('SELECT (SELECT count(*) FROM page_ratings)::int AS ratings, (SELECT count(*) FROM page_ratings WHERE note <> \'\')::int AS notes, (SELECT count(*) FROM sessions)::int AS sessions');
console.log('totals:', JSON.stringify(all.rows[0]));

await c.end();
