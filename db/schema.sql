-- Qawem Bgad v2 — schema (Postgres 14+)
-- Every table is created if absent so the migration is idempotent.

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL DEFAULT '',
  pass_hash     TEXT NOT NULL,
  recovery_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);

-- Older databases were created before last_login_at existed; add it in place.
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_hash  TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  ua_hash    TEXT
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS surahs (
  n          SMALLINT PRIMARY KEY,
  name_ar    TEXT NOT NULL,
  name_en    TEXT NOT NULL,
  ayat       SMALLINT NOT NULL,
  page_from  SMALLINT NOT NULL,
  page_to    SMALLINT NOT NULL,
  place      TEXT NOT NULL CHECK (place IN ('makkah','madinah')),
  rev_order  SMALLINT NOT NULL,
  bismillah  BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS page_ratings (
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  page_n     SMALLINT NOT NULL CHECK (page_n BETWEEN 1 AND 604),
  score      SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 10),
  note       TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, page_n)
);

CREATE TABLE IF NOT EXISTS surah_ratings (
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  surah_n    SMALLINT NOT NULL CHECK (surah_n BETWEEN 1 AND 114),
  score      SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 5),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, surah_n)
);

-- One row per day: the pages memorised that day and the wird he read.
CREATE TABLE IF NOT EXISTS daily_logs (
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
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key          TEXT PRIMARY KEY,
  count        INTEGER NOT NULL DEFAULT 0,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id      BIGSERIAL PRIMARY KEY,
  user_id TEXT,
  action  TEXT NOT NULL,
  at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_hash TEXT
);
CREATE INDEX IF NOT EXISTS audit_user_idx ON audit_log(user_id, at DESC);
