# Security report — قاوم بجد v2

Scope: the Node API in `server/`, the React client in `client/src/`, and the deployment configuration (`vercel.json`, Cloudflare Pages `_headers`). Written before delivery, as required.

## Threat model

| Threat | Control | Covered by |
| --- | --- | --- |
| Password database leak | scrypt (N=16384, r=8, p=1, 64-byte key, 16-byte random salt), constant-time comparison, never logged | `hashSecret` / `verifySecret` in `server/lib/auth.js` |
| Session theft via XSS | session token lives in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie; only its sha256 is stored | `createSession`, `loadSession` |
| CSRF on writes | double-submit token: `qb_csrf` cookie + `X-CSRF` header, compared as sha256 in constant time; plus `Origin` must match the request host; JSON-only bodies | `csrfValid`, `originOk`, tests "rejects writes without the CSRF header" / "rejects cross-origin writes" |
| Brute force | fixed-window counters per IP and per email (20/15 min per IP, 10/15 min per account, 5/hour per IP for register and recovery), shared through Postgres so every serverless instance counts | `server/lib/ratelimit.js`, test "rate limits repeated failed logins" |
| Account enumeration | login answers identically for unknown user and wrong password, and still runs a scrypt verification so timing matches | test "keeps login errors generic" |
| Horizontal privilege escalation | every rating, backup and account query is scoped by `user_id` from the session, never from the request body | test "keeps each user isolated" |
| SQL injection | every statement is parameterised; no string concatenation of user input | test "rejects SQL injection attempts" |
| Malformed / oversized input | JSON-only content type, 32 KB body cap (256 KB for restore), integer range checks, control characters stripped, notes truncated to 400 chars | tests "rejects non-JSON bodies", "validates ranges", "truncates long notes" |
| Stored XSS through notes | React escapes all text; notes are never rendered as HTML | client `PageBlock` |
| Secrets in the client | the client bundle contains no keys; the only runtime config is the public asset origin | `client/src/components/ui.jsx` |
| Transport and framing | HTTPS only on both hosts, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, CSP in the static `_headers` | `vercel.json`, `client/public/_headers` |
| Data loss | ratings are local-first, plus server copy, plus JSON export/import; restore runs in a transaction | test "round-trips ratings" |
| Account takeover via recovery | the recovery code is 100 bits of base32, shown once, stored hashed, rotated on use, and every session is dropped on recovery | test "resets the password with the recovery code" |

## Known and accepted trade-offs

- **Email enumeration on registration.** `POST /api/auth/register` answers `409` when an email is already registered. This is deliberate UX for a memorization app; login stays generic, so an attacker cannot use it to probe passwords.
- **No email verification or email password reset.** There is no free transactional email provider on this account, so the product uses a one-time recovery code instead. Verification can be added later without changing the schema.
- **Anonymous use is fully supported.** Nothing about a person's memorization is required to leave their device.
- **Rate limits are per IP as reported by the platform.** Behind Vercel, `x-forwarded-for` is set by the edge, and the raw IP is hashed before storage.

## Verification performed

- `npm test`: 22 API tests green (registration, sessions, CSRF, origin, rate limits, isolation, validation, backup/restore, recovery, deletion, security headers).
- Manual browser pass at 390 px and 1440 px: register → recovery code → rate a surah → rate a page → reload → ratings return from the server; no console errors.
- Dependency audit: `npm audit` run on both packages before delivery (see the delivery report for the current output).
