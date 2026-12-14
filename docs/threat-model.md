# Threat model — THENMOZHI KORAI MATS

Method: asset inventory → actors → abuse cases (STRIDE + OWASP Top 10) →
controls → residual risk. Reviewed at the end of every phase; a new feature that
adds an asset or an actor updates this file **before** the code merges.

## 1. Assets, ranked by damage if lost

| # | Asset | Breach impact | Notes |
| --- | --- | --- | --- |
| A1 | Customer PII (name, phone, address, email) | DPDP breach notification, fraud, harassment | Lives in Medusa customer/order tables; `ip_hash` elsewhere |
| A2 | Order + payment records (UPI UTRs, amounts) | Revenue loss, payment disputes, tax exposure | Money is server-computed only |
| A3 | Admin credentials and sessions | Full store takeover, data exfiltration | TOTP + RBAC + audit + separate host |
| A4 | Invoices / bills (name, address, phone) | Privacy exposure, consumer-law claims risk | Immutable rows, signed downloads, **no tax wording at all** (not GST-registered) |
| A5 | Inventory and price integrity | Oversell, margin loss, reputation | Medusa reservations + transactions |
| A6 | Review content and customer photos | Defacement, malware hosting, legal claims | Moderated, re-encoded, private bucket |
| A7 | Bulk-quote submissions + attachments | B2B lead leakage, malware upload | Turnstile, type allowlist, private bucket |
| A8 | Media/CDN and bandwidth | Cost blow-up (small on free tier) | R2 egress free; upload caps |
| A9 | Secrets (DB URL, SMTP key, JWT/HMAC secrets) | Total compromise | Env vars only, gitleaks in CI |
| A10 | Availability (checkout, admin) | Direct revenue loss on launch day | Single VM risk accepted; see §6 |
| A11 | Brand trust / legal standing of marketing copy | Consumer Protection Act exposure, ad takedown, refund disputes | `docs/claims-policy.md` + automated banned-term lint |

## 2. Actors and capabilities

| Actor | Capability | Motivation |
| --- | --- | --- |
| Anonymous visitor | Full unauthenticated API surface, unlimited requests until rate-limited | Curiosity, scraping, opportunism |
| Authenticated customer | Own account, own orders, reviews, quotes | Refunds abuse, review farming, price probing |
| Payment fraudster | Can create orders, submit fake UTRs/screenshots | Free goods via bogus UPI proof |
| Competitor / scraper | Bots, headless browsers, rotating IPs | Copy catalogue, undercut prices, DoS |
| Credential stuffer | Leaked password lists, distributed IPs | Account takeover, admin takeover |
| Malicious uploader | Review photos, quote attachments, UPI screenshots | XSS, malware distribution, SSRF via metadata |
| Insider / staff | Admin UI, order edits, refunds, invoice issue | Fraud, data sale, grudge |
| Supply-chain attacker | npm dependency, CDN, CI runner | Backdoor in build |
| Network attacker | On-path on public Wi-Fi, DNS | Session theft, downgrade |

## 3. Abuse cases and controls

Severity: **H** = launch blocker, **M** = must be fixed before public traffic,
**L** = accept with monitoring.

| ID | Abuse case | Sev | Controls | Phase |
| --- | --- | --- | --- | --- |
| T1 | **Price tampering** — client posts its own price/total | H | Storefront never sends amounts; Medusa recomputes from `price_set`; custom routes (`upi-proof`, `quote`) never accept an amount; unit tests assert server total ≠ forged total is rejected | 3, 4 |
| T2 | **Coupon abuse** — stacking, reuse past limits, guessing codes | H | Medusa promotions validate usage limits + customer eligibility server-side; code attempts rate-limited (10/min/IP, 5/min/customer); no code enumeration endpoint; redemptions audited | 4, 5 |
| T3 | **IDOR on orders/addresses/invoices/quotes** — change an ID, read someone else's data | H | Ownership check in every route (`order.customer_id === auth.customer_id`), 404 not 403 to avoid existence leaks, integration test per endpoint with two users | 4, 5, 6 |
| T4 | **Fake UPI proof / reused UTR** | H | `upi_utr_unique`, amount written from order, screenshot required, human verification with bank statement, `audit_log` actor trail, 48 h expiry | 4 |
| T5 | **Duplicate payment reference across orders** | H | Unique index on `utr`; rejection is explicit and logged | 4 |
| T6 | **Double-submit** — double-click, retry, back-button | H | `idempotency_key` table + `Idempotency-Key` header on every mutation; replay returns the first response | 4 |
| T7 | **Inventory race / oversell** | H | Medusa inventory reservations inside a DB transaction; `SELECT … FOR UPDATE` on the contested rows; reservation released on expiry | 4 |
| T8 | **Credential stuffing / brute force** | H | Argon2id, per-IP + per-account rate limit, exponential lockout, Turnstile, generic error text, MFA on admin, breach-list check on password set | 5, 6 |
| T9 | **Account enumeration** — "email not found" leaks | M | Identical response + timing for login/signup/reset; reset always says "if that email exists…" | 5 |
| T10 | **Session theft / fixation** | H | `HttpOnly Secure SameSite=Lax` (Strict for admin), rotate session id on login, 30 min idle / 8 h absolute, server-side invalidation on logout and password change | 5, 6 |
| T11 | **XSS via review, quote, product copy** | H | Output escaped by React by default; markdown rendered through an allowlist sanitizer (`rehype-sanitize`); nonce-based CSP, no `unsafe-inline`; stored content re-sanitised on read | 3, 5 |
| T12 | **Malicious file upload** — polyglot, EXIF payload, XML/SSRF | M | Magic-byte check, MIME + extension allowlist, ≤ 5 MB, `sharp` re-encode to WebP (strips EXIF), random object key, `private` bucket, `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, signed URL TTL 5 min | 5 |
| T13 | **CSRF on state-changing requests** | H | SameSite cookies + `Origin`/`Sec-Fetch-Site` check + per-session double-submit token; JSON-only bodies on mutations | 4, 5 |
| T14 | **SQL injection** | H | Medusa query layer / parameterised queries only; no string-built SQL; review the one place we write raw SQL (search) with `$1` bindings | 2 → 7 |
| T15 | **Scraping / catalogue theft / DoS** | M | Cloudflare bot fight + one free rate-limit rule, Redis per-IP limits, pagination caps, no bulk export endpoint, image hotlink protection via signed CDN paths | 7 |
| T16 | **Review/quote spam** | M | Turnstile server-verified, honeypot field, per-IP + per-phone daily caps, moderation queue (nothing publishes automatically), verified-purchase badge only from order data | 5 |
| T17 | **Admin takeover via insider or phishing** | H | Separate hostname, TOTP, IP allowlist or Cloudflare Access, least-privilege roles, no shared accounts, audit viewer visible to owner, refund/verify actions double-confirmed | 6 |
| T18 | **CSV/formula injection in admin exports** | M | Prefix `'` on cells starting `= + - @ \t \r`; export requires explicit action and is audit-logged | 6 |
| T19 | **Log leakage of PII or secrets** | M | Structured logger with an allowlist of fields; `ip_hash` only; Sentry `beforeSend` scrubs emails/phones/tokens; no request bodies in logs | 2, 7 |
| T20 | **Webhook forgery** (future gateway) | H | Signature verification with constant-time compare, timestamp window, re-fetch amount from our DB, idempotent handler | 8 |
| T21 | **Dependency / supply-chain compromise** | M | Lockfile committed, exact `pnpm` version, Dependabot + `pnpm audit`/OSV in CI, CodeQL, gitleaks, `--ignore-scripts` where possible, new deps reviewed before adding | 2 → 8 |
| T22 | **DPDP non-compliance** (no consent, no deletion, unclear retention) | M | `consent_record`, privacy page, export/delete endpoints, retention jobs, breach runbook, `security.txt` | 5, 8 |
| T23 | **Pincode API abuse / enumeration** | L | Cached lookups, 60 req/min/IP, no bulk return of serviceability | 3 |
| T24 | **Malicious markdown in policy pages** (admin-only) | L | Same sanitizer as reviews; admin content still treated as untrusted output | 6 |
| T25 | **Misleading manufacturing claim** — copy says handmade, machine-made or factory-made | M | `docs/claims-policy.md`: describe the product, never its production. Banned-term lint fails CI on seed data, messages and rendered HTML; product titles rejected server-side | 3 |
| T26 | **Fake tax claim** — a page or PDF implies GST registration | M | No GSTIN/rate fields exist in the schema; invoice is titled "Invoice" / "Bill of Supply"; review checklist item forbids tax wording | 4, 6 |

## 4. STRIDE summary

| Threat | Where it bites | Primary controls |
| --- | --- | --- |
| **S**poofing | Login, admin, UPI proof | Argon2id, TOTP, HMAC order tokens, Turnstile |
| **T**ampering | Prices, cart, UTR, stock | Server-side recomputation, unique UTR, transactions, idempotency |
| **R**epudiation | Refunds, UPI verification, admin edits | Append-only `audit_log` with actor + IP hash + timestamp |
| **I**nformation disclosure | IDOR, logs, private media | Ownership checks, hashed IPs, private bucket + signed URLs |
| **D**enial of service | Search, quote form, login | Redis rate limits, Cloudflare, pagination caps, timeouts |
| **E**levation of privilege | Customer → admin, staff → owner | RBAC deny-by-default, separate host, MFA, no shared sessions |

## 5. Security requirements that shape the product (tell the user when they conflict)

1. **No "add to cart" without server confirmation of stock.** The optimistic UI
   rolls back visibly if the server refuses.
2. **If COD is ever enabled, no guest checkout without phone verification** — COD
   limits are the main fraud vector in Indian D2C. COD is off at launch because
   mats travel by courier.
3. **Reviews never auto-publish.** A human approves; the UI says "pending review".
4. **Invoice numbers are sequential (law) but never authorise access.**
5. **No third-party script on checkout.** Tawk.to is loaded lazily after consent
   and never on `/checkout`.

## 6. Residual risks accepted at launch

| Risk | Why accepted | Monitoring / mitigation |
| --- | --- | --- |
| Single VM = single point of failure | Free-tier constraint | Compose file in repo, < 15 min rebuild, Neon/R2 independent, 99.5% target |
| Oracle may reclaim idle Always Free capacity | Provider policy | Daily uptime check, snapshot + documented migration to any Docker host |
| Manual UPI verification is human and can lag | Core business choice (0% fee) | 24 h SLA, queue dashboard, automatic 48 h expiry + email |
| Neon free tier has no long PITR | Cost | Nightly `pg_dump` to R2, monthly restore test |
| Free WAF = 5 rules / 1 rate limit | Cloudflare pricing | Application-layer limits are authoritative |
| No 24/7 on-call | Small team | Sentry alerts to email/Telegram, runbooks in Phase 8 |

## 7. DPDP Act 2023 mapping

| Requirement | Implementation |
| --- | --- |
| Notice + consent | Cookie banner (essential/analytics/marketing), `consent_record` rows, policy version |
| Purpose limitation | Analytics events contain no PII; marketing only with consent |
| Data minimisation | Only fields required for fulfilment; no DOB, no gender |
| Retention | Orders 8 years (tax), reviews indefinite while published, `search_log` 90 days, `audit_log` 1 year, quotes 1 year |
| Right to access / correction / erasure | Account data export (JSON) + deletion request flow; orders retained as legally required but anonymised where possible |
| Breach response | Runbook: contain → assess → notify Data Protection Board + affected users per DPDP timelines → post-mortem |
| Grievance officer | Named contact on Privacy page (Phase 5) |
| Security safeguards | This document + `docs/security-checklist.md` |
