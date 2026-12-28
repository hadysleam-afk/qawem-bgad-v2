import { readFileSync } from 'node:fs';
import pg from 'pg';

const url = readFileSync('/home/sandbox/.vault/neon-qawem-database-url-f5d3fc/password', 'utf8').trim();
const c = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await c.connect();
const t = await c.query("SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema') ORDER BY 1,2");
console.log('tables:', t.rows.map((r) => `${r.table_schema}.${r.table_name}`).join(', ').slice(0, 800));
const hasUsers = t.rows.some((r) => r.table_name === 'users');
if (hasUsers) {
  const cols = await c.query("SELECT column_name FROM information_schema.columns WHERE table_name='users'");
  console.log('users cols:', cols.rows.map((r) => r.column_name).join(','));
  const n = await c.query('SELECT count(*)::int AS n FROM users');
  console.log('users count:', n.rows[0].n);
}
await c.end();
