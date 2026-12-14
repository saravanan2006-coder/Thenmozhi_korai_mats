# Architecture — THENMOZHI KORAI MATS

Scope of this document: what runs where, why, what each request touches, and
what we deliberately did **not** choose. It is the contract Phase 2 builds against.

## 1. Goals and hard constraints

1. Security outranks everything. No feature may require trusting browser-supplied
   prices, quantities, totals, stock or identity.
2. Zero recurring cost at launch. The only unavoidable paid item is the domain
   (~₹700–1,200/yr). Everything else has a real free tier, verified Dec 2026.
3. Boring, beginner-maintainable pieces. One database, one cache, one VM, one repo.
4. Mobile-first for Indian 4G: LCP < 2.0 s, INP < 200 ms, CLS < 0.1,
   < 150 KB gzipped JS per page.
5. Manual UPI only at launch. Cash on delivery is off because mats travel by
   courier; the per-zone COD switch stays in the schema for a future courier
   contract. No card data ever reaches us.

## 2. System context

```mermaid
flowchart LR
  C["Customer (mobile / desktop)"] -->|HTTPS| CF["Cloudflare edge<br/>DNS · CDN · WAF · TLS · Turnstile"]
  S["Staff (admin)"] -->|HTTPS + TOTP| CF
  CF -->|proxied| NX["Next.js storefront<br/>Docker · Oracle VM"]
  CF -->|proxied| MD["Medusa v2 API + worker<br/>Docker · Oracle VM"]
  NX -->|"REST, server-to-server"| MD
  NX --> RD[("Redis<br/>cache · rate limit · locks")]
  MD --> PG[("PostgreSQL 16<br/>Neon free · pooled")]
  MD --> RD
  MD --> R2[("Cloudflare R2<br/>product + review media")]
  MD --> MAIL["Brevo API<br/>order + shipping email"]
  NX --> UMA["Umami<br/>self-hosted analytics"]
  R2 -->|image responses| CF
```

Trust boundaries, in order of sensitivity:

1. **Browser → Cloudflare → origin.** Untrusted input. Turnstile, WAF, rate limits.
2. **Storefront → Medusa.** Server-to-server with a scoped, non-admin API key or
   short-lived customer JWT. The storefront never holds admin credentials.
3. **Medusa → PostgreSQL/Redis/R2.** Secrets live only in the VM environment.
4. **Staff → admin.** Separate hostname, mandatory TOTP, RBAC, audit log.

## 3. Components and responsibilities

### 3.1 Storefront (`apps/storefront`, Next.js)

- Renders every customer-facing page. Server Components by default; client
  components only for search, filters, cart, gallery, checkout steps, uploads.
- Owns presentation concerns: design tokens, SEO metadata, structured data,
  i18n routing, image sizing, skeletons, 404/error states.
- **Does not own money.** It displays totals Medusa computed and sends only
  (variant_id, quantity) upward.
- Server Actions call Medusa with a server-side token; the token never reaches
  the browser.

### 3.2 Commerce API (`apps/backend`, Medusa v2)

- Source of truth for catalogue, variants, prices, inventory, carts, orders,
  promotions/coupons, fulfilments, customers, regions and price sets.
- **No tax engine.** The business is not GST-registered, so Medusa tax
  calculation is disabled and no tax line exists anywhere in the UI, emails or
  PDFs (see `docs/claims-policy.md`).
- **Catalogue is admin data, not code.** Sizes, colours, designs, dimensions and
  prices are entered in the dashboard (`option_suggestion`, `variant_spec`,
  Medusa price sets). A new size never needs a deploy — see
  `docs/product-data-model.md`.
- **Shipping is zone data.** All-India delivery via `shipping_zone` rows (fee,
  free-shipping threshold, ETA, COD switch — off at launch), mapped per pincode;
  the fee is computed server-side at cart and again at order creation.
- Admin UI ships with Medusa, served on `admin.` behind TOTP + Cloudflare Access
  (free tier) or an IP allowlist.
- Custom modules extend it rather than forking it: reviews, wishlist, bulk
  quotes, pincode serviceability, UPI verification, invoices, audit log,
  idempotency.
- Worker process handles email, invoice PDF generation, image re-encoding
  jobs and low-stock alerts.

### 3.3 Data

- **PostgreSQL** — one database, one schema. Medusa core tables (managed by
  Medusa migrations) plus our `tkm_*` custom tables (see `database/schema.sql`).
- **Redis** — sessions/rate-limit counters/idempotency locks/hot query cache.
  Ephemeral by design; losing it degrades performance, never correctness.
- **R2** — public product media (served via CDN) and a **private** bucket for
  review photos, quote attachments and UPI screenshots (short-lived signed URLs only).

## 4. Request flows

### 4.1 Product browse (cacheable)

1. Cloudflare serves HTML from its edge cache when `s-maxage` allows.
2. On a miss, Next.js revalidates; the product page reads Medusa with
   `next: { revalidate: 300, tags: ['product:<id>'] }`.
3. Admin edits trigger on-demand revalidation via a signed webhook
   (`POST /api/revalidate`), so the CDN never serves stale prices after a change.
4. Price/stock blocks are rendered per request (no caching of stock), using
   `Suspense` + skeleton so the page still streams fast.

### 4.2 Search

`GET /store/search?q=` → Medusa query (Postgres trigram index) → Redis cache key
`search:v1:<sha256(normalised q)>` for 60 s. Rate limited per IP (Redis, 30/min)
and capped at 20 results. Autocomplete is debounced 200 ms client-side and
aborts in-flight requests.

### 4.3 Add to cart

1. Client sends `{ variant_id, quantity }` only.
2. Server Action → Medusa cart API. Medusa re-reads price, applies promotions,
   checks inventory reservation and returns authoritative totals.
3. Response is cached client-side by `cart_id` and optimistic UI reconciles to
   the server value. Any mismatch is corrected on the next render (no drift).

### 4.4 Checkout — payment method

Cart → address (Zod validated, pincode cross-checked) → delivery option →
payment method → **idempotency key** → order created in one transaction
(`SELECT … FOR UPDATE` on inventory rows) → email queued → audit row.

UPI is the only method offered at launch: mats travel by courier, so the COD
switch is off in every zone. The server still refuses a hand-crafted `cod`
request, and if a zone is ever switched on it re-checks the zone flag and the
`cod_max_paise` ceiling before creating the order.

### 4.5 Checkout — manual UPI

1. Order is created with status `awaiting_payment` and a unique public token
   (`HMAC(order_id, secret)`), never a guessable sequence.
2. Storefront shows UPI ID + QR (generated locally, no third-party image call),
   copy button, and a reference field. Customer submits 12-digit UTR.
3. `POST /store/upi-proof` validates: order belongs to caller (auth or token),
   amount matches order total, UTR format valid, **UTR globally unique**
   (unique index — blocks reuse across orders), screenshot ≤ 5 MB, re-encoded,
   stored private.
4. Order → `awaiting_verification`. Admin sees the queue, compares bank
   statement, then `verified` (captures payment, decrements stock, emits email +
   invoice) or `rejected` with a reason. Every action writes an audit row with
   actor, time, IP hash.
5. Unverified orders expire after 48 h via worker and release the reservation.

### 4.6 Admin

`admin.thenmozhikoraimats.com` → Cloudflare Access (or IP allowlist) → Medusa
admin login (Argon2id) → TOTP challenge → session cookie `HttpOnly Secure
SameSite=Strict`, 8 h absolute / 30 min idle. RBAC roles: `owner`, `manager`,
`packer`, `support`. Deny by default; every mutation audited.

## 5. Hosting topology

One Oracle Cloud **Always Free ARM** VM (2 OCPU / 12 GB after Oracle's June 2026
reduction; was 4/24). Room for Medusa + worker + Next.js + Redis + Caddy + Umami.

```
Oracle VM (Ubuntu 24.04 ARM, Docker Compose)
├── caddy            TLS (Cloudflare origin cert), reverse proxy, security headers
├── storefront       next start (standalone, non-root, read-only FS)
├── medusa-api       node, non-root
├── medusa-worker    node, non-root
├── redis            appendonly no, maxmemory 256mb, allkeys-lru, no public port
└── umami            analytics
External: Neon Postgres (pooled), R2, Brevo, Cloudflare
```

- **Why not Cloudflare Workers/Pages for the storefront:** the free Workers plan
  gives ~10 ms CPU per request; React Server Components rendering routinely
  exceeds it. Free Workers would be a latency cliff, not a saving.
- **Why not Render free for Medusa:** free web services sleep after 15 min idle,
  the first request after sleep takes tens of seconds, and the worker would be
  killed mid-job. A sleeping backend breaks checkout.
- **Why self-hosted Redis:** Upstash free is 500K commands/month. Our own rate
  limiter at 30 req/min/IP plus session lookups passes that in days under any
  real traffic. Redis holds no durable data, so self-hosting is the safe saving.
- **Why Neon over Supabase:** 1 GB + 100 CU-hours vs Supabase's 500 MB, and
  Supabase free pauses inactive projects. Neon also ships a pooler endpoint,
  which Medusa needs (its connection-per-request pool otherwise exhausts limits).

### Single-VM risk (accepted, documented)

The VM is a single point of failure. Mitigations: Cloudflare caches all static
assets and HTML where allowed; Neon is independent of the VM; R2 holds media;
`docker compose up` on a fresh VM restores service in < 15 min with the images
and compose file in the repo. Uptime target: 99.5% monthly, not 99.99%.

## 6. Decisions (ADR summary)

| # | Decision | Alternatives rejected | Reason |
| --- | --- | --- | --- |
| 1 | Medusa v2 as commerce core | Custom orders/inventory, Vendure, Saleor | Real transactions + reservations + promotions + admin, MIT, TypeScript |
| 2 | Next.js App Router on a VM | Cloudflare Pages/Workers, Vercel Hobby | Commercial ToS (Vercel), CPU ceiling (Workers) |
| 3 | Neon Postgres + pooler | Supabase, self-hosted PG on VM | Managed backups + pooling at $0; DB off the single VM |
| 4 | Self-hosted Redis | Upstash free | 500K cmd/month too small for rate limiting |
| 5 | R2 + `sharp` variants | Cloudinary free, Cloudflare Images | R2 egress is free; Cloudinary's 25 credits expire under catalogue size; CF Images is paid |
| 6 | Brevo | Resend free | 300/day vs 100/day |
| 7 | Manual UPI, no gateway | Razorpay at launch | Zero fee, zero card data; gateway is a Phase-8 plug-in |
| 8 | Public GitHub repo | Private + paid plan | Rulesets/branch protection are free on public repos; no secrets are committed |
| 9 | Custom tables, **no FK into Medusa core** | FKs to `product`, `order` | Medusa IDs are text and its schema moves between minor versions; a FK would freeze internals. Integrity enforced by app + nightly reconciliation job |
| 10 | Money as `BIGINT` paise | `numeric`, `float` | No rounding drift, matches Medusa minor-unit convention |

## 7. Free-tier budget (verified December 2026)

| Service | Free allowance | Our expected use at launch | Headroom |
| --- | --- | --- | --- |
| Neon | 100 CU-hours/project/mo, 1 GB storage, 5 GB egress, 10 branches | ~0.25 CU × 300 h, < 100 MB | Large |
| Cloudflare R2 | 10 GB-month, 1M Class A, 10M Class B, free egress | ~1 GB media, < 50K ops | Large |
| Cloudflare (CDN/WAF/Turnstile) | Unlimited bandwidth, 5 WAF rules, 1 rate-limit rule (free tier) | Proxied site + Turnstile | App-layer limits are primary |
| Brevo | 300 emails/day | 20–80/day | Medium |
| Oracle Always Free | 2 OCPU / 12 GB ARM, 200 GB block storage | One VM | Medium |
| Sentry | 5K errors/mo | < 1K | Large |
| GitHub Actions | Free minutes (public repo) | ~200 min/mo | Large |

**Degradation plan** when a limit is hit: email → queue + digest (never drop an
order email); R2 → lifecycle rules + client-side compression before upload;
Neon → storage alerts at 700 MB, archive `audit_log`/`search_log` to R2 parquet.

## 8. What is deferred, and to where

| Item | Phase |
| --- | --- |
| Payment gateway (Razorpay) behind hosted checkout + webhook signature | 8 (plug-in point defined in Phase 4) |
| Tamil translations | 3 (routing) / 7 (content) |
| GA4 / Meta Pixel (behind consent) | 7 |
| Inventory forecasting, multi-warehouse | out of scope |
| International shipping, multi-currency | out of scope |
