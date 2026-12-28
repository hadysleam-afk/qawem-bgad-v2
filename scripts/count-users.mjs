import { readFileSync } from 'node:fs';
import pg from 'pg';

const env = readFileSync('/tmp/v2preview.env', 'utf8');
const line = env.split('\n').find((l) => l.startsWith('DATABASE_URL='));
if (!line) throw new Error('no DATABASE_URL');
const url = line.slice('DATABASE_URL='.length).trim().replace(/^["']|["']$/g, '');

const c = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await c.connect();

const tables = await c.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY 1");
console.log('tables:', tables.rows.map((r) => r.table_name).join(', '));

const users = await c.query(`SELECT
  count(*)::int AS total,
  count(*) FILTER (WHERE last_login_at > now() - interval '30 days')::int AS active30,
  count(*) FILTER (WHERE last_login_at > now() - interval '7 days')::int AS active7,
  min(created_at)::date AS first,
  max(created_at)::date AS last
FROM users`);
console.log('users:', JSON.stringify(users.rows[0]));

const ratings = await c.query(`SELECT
  count(*)::int AS rows,
  count(DISTINCT user_id)::int AS users_with_ratings,
  count(*) FILTER (WHERE note <> '')::int AS notes
FROM page_ratings`);
console.log('page_ratings:', JSON.stringify(ratings.rows[0]));

const surahs = await c.query('SELECT count(*)::int AS n FROM surah_ratings').catch(() => ({ rows: [{ n: null }] }));
console.log('surah_ratings:', JSON.stringify(surahs.rows[0]));

await c.end();
