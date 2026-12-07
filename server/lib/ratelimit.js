// Fixed-window counters kept in Postgres so every serverless instance shares them.
export async function hit(db, key, limit, windowSeconds) {
  const { rows } = await db.query(
    `INSERT INTO rate_limits (key, count, window_start)
     VALUES ($1, $2::int, now())
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $3::int) THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $3::int) THEN now() ELSE rate_limits.window_start END
     RETURNING count, window_start`,
    [key, 1, String(windowSeconds)],
  );
  const row = rows[0];
  const resetAt = new Date(new Date(row.window_start).getTime() + windowSeconds * 1000);
  return {
    allowed: Number(row.count) <= limit,
    remaining: Math.max(0, limit - Number(row.count)),
    retryAfter: Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000)),
  };
}
