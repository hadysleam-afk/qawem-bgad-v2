# Qawem Bgad v2 — Qur'an memorization reader with optional sync

![Reader home](docs/screenshots/home.png)

[![Live app](https://img.shields.io/badge/live%20app-qawem--bgad--v2.vercel.app-0f766e)](https://qawem-bgad-v2.vercel.app)
[![React](https://img.shields.io/badge/React-18-61dafb)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169e1)](https://www.postgresql.org/)

The full Madinah mushaf as vector pages, a 1–10 rating per page and a 1–5 rating per surah, with progress that works offline on one device and syncs across devices when the reader signs in.

**Live app:** [qawem-bgad-v2.vercel.app](https://qawem-bgad-v2.vercel.app)

> The official, account-free build of this product lives at [qawem-bgad.pages.dev](https://qawem-bgad.pages.dev) (source on branch `v2-look` of [mutqan](https://github.com/hadysleam-afk/mutqan)). This repository is the account-and-sync edition.

---

## The problem

A hifz student revises on a phone, a tablet and sometimes a laptop, and the record of what is solid has to follow them. Most Qur'an apps either have no memorization tracking at all, or lock progress inside one device with no way to move it.

This build keeps the reader usable without an account — ratings are stored on the device and work offline — and adds an optional account so the same progress appears on every device, with a backup/restore path for people who would rather not sign in.

---

## What it does

- **The whole mushaf** — 604 Madinah-mushaf pages as SVG vectors, sharp at any zoom, inside the mushaf frame with surah bar, juz and page number.
- **Two levels of rating** — 1–10 per page and 1–5 per surah, with an overall percentage of the Qur'an memorized.
- **Works signed out** — ratings are kept on the device and the app shell is cached, so revision works offline.
- **Optional account with sync** — email, password (scrypt) and a recovery code; sign in and the ratings follow to other devices.
- **Backup and restore** — export the whole account as JSON, import it anywhere, or delete the account after a password confirmation.
- **Arabic RTL reader** — self-hosted Cairo and Amiri Quran fonts, dark and light themes, installable as a PWA.

### Security

- Passwords hashed with scrypt; sessions in HttpOnly cookies; recovery codes stored only as hashes.
- Rate limits on register, login, recover and restore; hashed IPs in the audit log rather than raw addresses.
- Input validation on every endpoint, generic errors on login so an unknown email and a wrong password look the same.
- See [SECURITY.md](SECURITY.md) for the threat model, each control, and the test that covers it.

---

## Stack

| Layer | Choice |
| --- | --- |
| Client | React 18 + Vite, Arabic RTL, PWA with an offline shell, hash routing, no router dependency |
| API | Node.js (ESM, no framework), deployed as a Vercel serverless function |
| Database | PostgreSQL (Neon free tier), idempotent migration and a 114-surah seed |
| Pages | 604 KFGQPC Madinah mushaf SVGs fetched once and hosted on a static origin |
| Tests | Vitest against PGlite, the same handler the app uses |

---

## Run it locally

```bash
npm install
npm --prefix client install
npm run pages:fetch        # once: downloads the 604 page SVGs into assets/img
npm run build              # builds the client into client/dist
PGLITE_DATA=memory:// node scripts/dev-server.mjs   # http://localhost:3000
npm test                   # API tests against embedded Postgres
```

Point `DATABASE_URL` at a real PostgreSQL instance for persistent accounts; without it the dev server uses the embedded database.

---

## Author

**Hady Sleam** — full-stack developer (Node.js, Laravel, SQL).

- GitHub: [@hadysleam-afk](https://github.com/hadysleam-afk)
- Portfolio: [hady-portfolio.pages.dev](https://hady-portfolio.pages.dev)

---

## Credits

- Page artwork: the Madinah mushaf of the King Fahd Complex for the Printing of the Holy Qur'an, whose digital vector edition is published for use in applications and websites.
- Fonts: Cairo and Amiri Quran (SIL Open Font License).

<!-- deploy check: git auto-deploy verified 2026-12-28 -->
