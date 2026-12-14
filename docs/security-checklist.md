# Security checklist — gates for every phase

Two things live here: the **gate** that must pass before a phase is "done", and
the **ASVS Level 2** map so we can prove coverage at Phase 7.

Rule: a phase with an open **High** finding does not proceed. Mediums get a fix
date. Lows are logged.

## 1. Gate G0 — applies to every single phase

- [ ] `git ls-files` contains no `.env`, no key, no password, no token
      (`scripts/check-secrets.sh` → gitleaks, must print `no leaks found`)
- [ ] No secret in a client bundle: `grep -r "process.env" apps/storefront/dist` returns nothing sensitive
- [ ] New dependency: pinned, justified in the PR, `pnpm audit --prod` clean of high/critical
- [ ] New endpoint: authz decision written down (public / owner-only / staff-only) **and** a test for the denial path
- [ ] New input: has a Zod schema in `packages/shared`
- [ ] New mutation: has an idempotency key and an `audit_log` entry if it touches money, stock or PII
- [ ] New page: renders without console errors, keyboard-operable, `prefers-reduced-motion` respected
- [ ] Threat model updated if a new asset/actor appeared

## 2. Phase gates

### G1 — Architecture (this phase)

- [ ] Threat model covering price tampering, IDOR, fake UPI, scraping, credential stuffing
- [ ] Schema reviewed for money-as-integer, unique UTR, append-only audit
- [ ] Hosting choices verified against current free tiers and ToS (commercial use)
- [ ] No code existed yet, therefore no scans applicable — stated explicitly
- [ ] Decisions that cost money are surfaced and confirmed by the owner

### G2 — Local dev + CI

- [ ] `docker compose up` gives Postgres + Redis with **no host port exposure** beyond app
- [ ] Postgres superuser ≠ app user; `tkm_app` has no DDL
- [ ] `.env.example` complete, `.env*` git-ignored, `gitleaks` pre-commit hook
- [ ] CI fails on: lint, typecheck, unit tests, `pnpm audit`, gitleaks, CodeQL
- [ ] Dependabot enabled; lockfile committed
- [ ] `npm audit`/OSV and Trivy (if images built) produce zero high/critical
- [ ] `/health` endpoint leaks no version/build metadata beyond necessity

### G3 — Design system + catalogue/product pages

- [x] CSP with per-request nonce; `script-src` has no `unsafe-inline`; verified in a real browser. `style-src-attr 'unsafe-inline'` remains as a documented exception for next/image's inline style attribute (no stylesheet or script exception)
- [x] HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`
- [x] All text ≥ 4.5:1 contrast (palette unit test + automated axe check in CI); orange buttons use deep-navy text
- [x] No price or stock rendered from client state; SSR value is authoritative
- [ ] Search/filter inputs: server-side validation, result caps, rate limited (validation + 100-result cap done; rate limiting deferred to Phase 4/Cloudflare)
- [x] `prefers-reduced-motion` honoured; no animation blocks interaction
- [x] Copy lint passes: zero banned manufacturing terms in seed data, messages, metadata, alt text and rendered HTML (`docs/claims-policy.md`)

### G4 — Cart, checkout, UPI (COD off at launch)

- [ ] Cart totals recomputed server-side on every read and mutation (test: forged price rejected)
- [ ] `Idempotency-Key` required on order creation; duplicate returns the same order
- [ ] Inventory decrement inside a transaction; concurrency test (two buyers, one unit)
- [ ] UPI: unique UTR enforced at DB, amount from order, proof in private bucket, admin verify writes audit
- [ ] CSRF: origin check + double-submit token on all mutations
- [ ] No card fields anywhere; no gateway keys in the repo
- [ ] COD is off in every zone and pincode; a hand-crafted COD checkout is refused. If a zone is switched on, the ceiling + phone/pincode sanity checks are enforced server-side.
- [ ] Shipping fee + free-shipping threshold read from `shipping_zone` server-side; a client-sent fee is ignored
- [ ] No tax line, no GSTIN field, no "GST" or "tax invoice" string anywhere in cart, checkout, emails or PDFs
- [ ] Turnstile verified server-side on checkout

### G5 — Accounts, wishlist, reviews, coupons, quotes

- [ ] Argon2id parameters documented; login/signup/reset/OTP rate limited + lockout
- [ ] Generic auth errors (no enumeration); reset flow constant-response
- [ ] Session rotation on login; logout invalidates server-side
- [ ] Authorization tests: user A gets 404 on user B's order/address/review/quote (one test each)
- [ ] Upload: magic bytes, size, re-encode, private bucket, signed URL — tested with a fake `.jpg` that is HTML
- [ ] Review sanitizer test with `<script>`, `onerror=`, `javascript:` and markdown image payloads
- [ ] Coupon: reuse past limit blocked, stacking blocked, brute force rate limited
- [ ] Data export + delete request flows exist and are audit-logged

### G6 — Admin, 2FA, RBAC, invoices, reports

- [ ] TOTP mandatory, enrolment recovery codes single-use, secrets encrypted at rest
- [ ] Admin host isolated; Cloudflare Access or IP allowlist active; no admin on the public host
- [ ] RBAC deny-by-default; a `packer` cannot refund or verify UPI (test)
- [ ] Every admin mutation audited with actor, before/after summary
- [ ] Invoice numbers sequential, gaps impossible inside a transaction, PDFs private
- [ ] PDF is titled "Invoice" / "Bill of Supply": no tax breakdown, no GSTIN, total = subtotal + shipping − discount (CHECK enforced)
- [ ] CSV exports neutralise formula injection
- [ ] Audit log viewer is read-only and itself audited

### G7 — Performance, SEO, full review

- [ ] Lighthouse mobile ≥ 95 across all four categories on home, catalogue, PDP, cart
- [ ] LCP < 2.0 s, INP < 200 ms, CLS < 0.1 on throttled 4G profile
- [ ] Initial JS < 150 KB gzip per route (measured, budget in CI)
- [ ] axe-core: zero critical/serious on every template
- [ ] OWASP Top 10 walkthrough signed off item by item
- [ ] Dependency + secret + container scans all clean; SBOM generated
- [ ] Authorisation test suite covers **every** endpoint (matrix in `docs/authz-matrix.md`)
- [ ] Rate limits verified by load test (k6) — expect 429s, not 500s

### G8 — Deployment and operations

- [ ] HTTPS only, HSTS preload-eligible, TLS 1.2+ with modern ciphers
- [ ] Cloudflare WAF rules + rate limit active; origin not reachable directly
- [ ] Secrets in environment/secret store only; rotation procedure documented
- [ ] Encrypted nightly backup to R2; **restore actually performed** and timed
- [ ] Monitoring: uptime, 5xx rate, checkout failure rate, UPI backlog, DB storage
- [ ] Incident runbook: who, how to contain, how to notify (DPDP timelines)
- [ ] `/.well-known/security.txt` + responsible-disclosure page live
- [ ] Launch checklist signed: no test cards, no debug endpoints, no example seeds in prod

## 3. OWASP ASVS Level 2 coverage map

| ASVS chapter | Where it is satisfied | Phase |
| --- | --- | --- |
| V1 Architecture | `docs/architecture.md`, this file, threat model | 1 |
| V2 Authentication | Argon2id, TOTP, lockout, session rotation | 5, 6 |
| V3 Session Management | Cookie flags, TTLs, server-side invalidation | 5, 6 |
| V4 Access Control | RBAC + per-endpoint ownership tests | 4–7 |
| V5 Validation & Encoding | Zod at every boundary, sanitizer, CSP | 2–6 |
| V6 Stored Cryptography | Argon2id, HMAC tokens, no custom crypto, `crypto.randomUUID` | 4–6 |
| V7 Error Handling & Logging | Allowlist logger, no PII, append-only audit | 2, 7 |
| V8 Data Protection | Paise integers, private buckets, hashed IPs, retention | 1–6 |
| V9 Communication | HTTPS everywhere, HSTS, origin isolation | 3, 8 |
| V10 Malicious Code | Lockfiles, audit, CodeQL, no unreviewed deps | 2, 7 |
| V11 Business Logic | Server-side pricing, idempotency, inventory locks, coupon limits | 4, 5 |
| V12 Files & Resources | Upload re-encode, private storage, signed URLs | 5 |
| V13 API | Zod, authz, rate limits, no mass assignment | 4–6 |
| V14 Configuration | Headers, least privilege, no debug in prod, secrets in env | 2–8 |

## 4. Automated tests required by the rules

| Test type | Scope | Phase |
| --- | --- | --- |
| Unit (vitest) | Shipping zone → fee selection at the free-shipping boundary, coupon eligibility, UTR validation, custom-size price from cm, stock decrement | 2, 4, 5 |
| Integration | checkout → order → payment → invoice; UPI verify; upload pipeline | 4, 5 |
| Authorization | two-user matrix for orders, addresses, reviews, quotes, invoices | 5, 6 |
| E2E (Playwright) | search → PDP → variant → cart → UPI checkout → order tracking; COD refused | 3, 4 |
| Load (k6) | search + checkout under 50 VU | 7 |
