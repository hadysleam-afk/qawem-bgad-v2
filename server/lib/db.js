// Database access. Postgres in production (Neon), embedded Postgres (PGlite) in tests.
let cached = null;

export async function getDb() {
  if (!cached) cached = connect();
  return cached;
}

async function connect() {
  if (process.env.PGLITE_DATA) {
    const { PGlite } = await import('@electric-sql/pglite');
    const db = new PGlite(process.env.PGLITE_DATA);
    await db.waitReady;
    return {
      kind: 'pglite',
      async query(sql, params = []) {
        const res = await db.query(sql, params);
        return { rows: res.rows };
      },
      async exec(sql) { await db.exec(sql); },
      async transaction(fn) {
        await db.exec('BEGIN');
        try {
          const result = await fn({ query: async (sql, params = []) => (await db.query(sql, params)) });
          await db.exec('COMMIT');
          return result;
        } catch (err) {
          await db.exec('ROLLBACK');
          throw err;
        }
      },
      async end() { await db.close(); },
    };
  }
  const { default: pg } = await import('pg');
  const ssl = process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: true };
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl,
    max: Number(process.env.PG_POOL_MAX || 3),
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 8000,
  });
  return {
    kind: 'pg',
    async query(sql, params = []) {
      const res = await pool.query(sql, params);
      return { rows: res.rows };
    },
    async exec(sql) { await pool.query(sql); },
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn({ query: async (sql, params = []) => client.query(sql, params) });
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    async end() { await pool.end(); },
  };
}
