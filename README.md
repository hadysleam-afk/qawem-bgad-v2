# قاوم بجد v2 — Qawem Bgad

مصحف المدينة كامل كصفحات متجهات (SVG)، مع تقييم حفظ **١–١٠ لكل صفحة** و**١–٥ لكل سورة**، ونسبة ما حفظته من القرآن. الحساب اختياري: التقييمات بتتحفظ على الجهاز، وبتتزامن بين الأجهزة لما تسجل دخول.

A Qur'an memorization reader: the full Madinah mushaf as vector pages, a 1–10 rating per page, a 1–5 rating per surah, and an overall progress percentage. Ratings work offline on the device and sync across devices when you sign in.

## Stack

- **Client:** React 18 + Vite, Arabic RTL, self-hosted Cairo + Amiri Quran fonts, PWA with offline shell and cached pages. Hash routing, no router dependency.
- **API:** Node.js (ESM, no framework) in `server/app.js`, deployed as a Vercel serverless function (`api/[...all].js`). The same handler runs in the local dev server and in the test suite.
- **Database:** PostgreSQL (Neon free tier). Schema in `db/schema.sql`, idempotent migration + 114-surah seed in `db/migrate.mjs`.
- **Page images:** 604 KFGQPC Madinah mushaf pages as SVG, downloaded once by `scripts/fetch-pages.mjs` and hosted on a separate static origin (Cloudflare Pages). Not committed to git.

## Layout

```
api/[...all].js        Vercel entry point
server/app.js          router + all endpoints
server/lib/            db, auth (scrypt + sessions), http, rate limit, validation
client/src/            React app (store, pages, components)
db/                    schema.sql, surahs.json, migrate.mjs, pages.manifest.json
scripts/               fetch-pages, dev-server, screenshots
tests/                 API test suite (vitest + PGlite)
```

## Data model

| Table | Purpose |
| --- | --- |
| `users` | email (unique), name, scrypt password hash, recovery-code hash |
| `sessions` | sha256 token hash, sha256 CSRF hash, expiry, UA hash |
| `surahs` | 114 rows: Arabic/English name, ayah count, page range, place, revelation order |
| `page_ratings` | `(user_id, page_n)` → score 1–10 + free-text note |
| `surah_ratings` | `(user_id, surah_n)` → manual 1–5 override; when absent the client derives the average of the surah's pages |
| `rate_limits` | fixed-window counters shared by every serverless instance |
| `audit_log` | register / login / recover / restore events with hashed IP |

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | liveness + database check |
| POST | `/api/auth/register` | creates the user, returns the one-time recovery code |
| POST | `/api/auth/login` | generic error for unknown user or wrong password |
| POST | `/api/auth/logout` | needs the CSRF header when a session exists |
| GET | `/api/auth/me` | current user or `null` |
| POST | `/api/auth/recover` | recovery code + new password, rotates the code, kills all sessions |
| GET | `/api/surahs` | 114 surahs plus the caller's ratings |
| PUT | `/api/ratings/page/:n` | `{score: 0-10, note}`; `0` clears |
| PUT | `/api/ratings/surah/:n` | `{score: 0-5}`; `0` returns to the computed average |
| GET/POST | `/api/backup` | export / restore the whole account |
| DELETE | `/api/account` | password-confirmed account deletion |

## Local development

```bash
npm install
npm --prefix client install
npm run pages:fetch        # once: downloads the 604 page SVGs into assets/img
npm run build              # builds the client into client/dist
PGLITE_DATA=memory:// node scripts/dev-server.mjs   # http://localhost:3000
npm test                   # 22 API tests against embedded Postgres
```

## Security

See [SECURITY.md](SECURITY.md) for the threat model, the controls, and the test that covers each one.

## Credits

- Page artwork: the Madinah mushaf of the King Fahd Complex for the Printing of the Holy Qur'an, whose digital vector edition is published for use in applications and websites (<https://qurancomplex.gov.sa/mushaf-printing>). The SVG page set is distributed by `quran-ws/quran-svg` (CC BY 4.0 for the metadata and polygon layer).
- Fonts: Cairo and Amiri Quran (SIL Open Font License).
