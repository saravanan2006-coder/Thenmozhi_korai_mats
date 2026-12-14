# Phase 4 security gate — cart, checkout, payment, order tracking

Status: **awaiting your approval. Phase 5 has not started.**

Policy update (13 Dec 2026): **cash on delivery is off** because mats are
delivered by courier. The checkout is UPI-only; the COD code path and per-zone
switch remain, disabled in data, so a future courier contract can re-enable it
deliberately.

This gate is written for a reader who did not watch the build. It records what
was added, the controls that protect it, the evidence that it works, and the
things deliberately left for the next phase.

---

## 1. What Phase 4 adds

A guest can now:

1. choose a standard size and colour on a product page, or price a custom size;
2. add either kind of mat to a cart;
3. change or remove a line, and see the merchandise total;
4. enter an address, check the delivery fee for that pincode, and see the
   delivery date range;
5. pay by **UPI** (manual, checked against the bank statement). Cash on
   delivery is **not offered at launch**: mats travel by courier, so every
   order is prepaid by UPI. The per-zone COD switch remains in the schema for a
   future courier contract, and every launch zone and pincode is off;
6. receive an order page with a private link, the exact amount, a locally
   generated UPI QR, a UTR form, and a delivery/tracking section.

New backend routes (all under `/store/tkm`, called only by the storefront
server):

| Route | Purpose |
| --- | --- |
| `POST /carts` | start a cart in the INR region |
| `GET /carts/:id` | fresh server-computed cart snapshot |
| `POST /carts/:id/lines` | add a catalogue variant **or** a custom size |
| `PATCH/DELETE /carts/:id/lines/:lineId` | change quantity / remove |
| `POST /delivery-quote` | zone fee, free-shipping check, ETA, COD flag (off at launch) |
| `POST /checkout` | Turnstile, address, calculated shipping, payment session, order |
| `GET /orders/:id?token=` | guest order tracking by HMAC token |
| `POST /orders/:id/upi-proof` | record a 12-digit UTR |

New storefront pages: `/cart`, `/checkout`, `/order/[id]`.
New UI on the product page and `/custom-size`: add to cart.
New invoice document: **not issued yet — see §7.**

---

## 2. Security controls (priority 1)

### The browser never supplies a price, a fee, or a paid state

- Catalogue prices come from Medusa. Custom-size prices are computed on the
  backend from the product's admin rate (`custom_size_rate_paise_per_sqft`).
  The custom line is added with `unit_price` calculated on the server; a
  browser-sent price is never read.
- The delivery fee is calculated by the `tkm-shipping` provider from
  `shipping_zone` and `pincode_serviceability`, then compared with the
  expected rule again in `/checkout`. A mismatch returns 409 instead of
  charging a different amount.
- COD is off in all zone and pincode data. A hand-crafted `cod` request is
  refused with 422. If a zone is ever switched on, its availability and the
  `cod_max_paise` ceiling are checked on the server after the cart is priced.
- No card data is collected. UPI is paid in the customer's own app; the shop
  records a reference, it does not capture card details.

### Cart and order are two different credentials

- The cart id lives in an **HttpOnly, SameSite=Lax** cookie (`tkm_cart`), so
  JavaScript cannot read or copy it.
- The order page uses an **HMAC token** over the order id and a 30-day expiry
  (`<order_id>.<expiry>.<signature>`), with `ORDER_TOKEN_SECRET` required to
  be at least 32 characters. Changing the secret invalidates every outstanding
  link. The token is checked before any order row is read; a wrong token and a
  non-existent order both return 404, so order ids cannot be probed.
- A token for one order id cannot be used on another
  (`e2e/checkout-api.spec.ts`).

### Cross-site request forgery

Every storefront Server Action (`add to cart`, `update`, `remove`, `check
delivery`, `place order`, `submit UTR`) calls one guard:

1. the request **Origin** must equal the request **Host**;
2. a hidden `csrf` field must equal the **HttpOnly** `tkm_csrf` cookie
   (double-submit, constant-time comparison).

Middleware issues the token; pages render it; a form posted from another site
cannot read the cookie, so it cannot produce a matching pair. Read-only delivery
pricing is guarded too, so the endpoint is not a free lookup service.

### Bot check

- Cloudflare Turnstile is rendered only on `/checkout` and `/order/*`.
- The backend verifies the token server-side. A network failure **fails
  closed**.
- The well-known test secret always passes **only outside production**; it is
  a configuration error in production.
- CSP allows `challenges.cloudflare.com` on those two paths only. Every other
  page keeps `frame-src 'none'` and a nonce-based `script-src` with no
  `unsafe-inline`.

### Money handling

- All amounts are integer **paise** in custom tables and API responses.
- Medusa's `subtotal` includes shipping; the storefront and order view use
  `item_subtotal` for merchandise, so "Subtotal" cannot silently include the
  delivery fee. This was found and fixed during testing.
- Medusa returns `BigNumber` objects through `query.graph`. The conversion now
  reads numbers, numeric strings, and BigNumber-like objects. Empty or
  unreadable amounts **throw** instead of becoming ₹0. Unit tests pin this.

### UTR replay and audit

- `upi_payment.utr` has a database `UNIQUE` constraint. One bank reference
  cannot be claimed by two orders; the second attempt gets 409.
- The UTR is stored only in `upi_payment` (needed for bank reconciliation).
  The general `audit_log` records the payment row id and the amount, not the
  UTR.
- Audit writes never break a customer action, but failures are logged loudly.

### Injection, XSS and headers

- All SQL uses Knex parameter binding; no string-built SQL.
- React escapes every value. The only raw HTML is the existing JSON-LD
  component, which is nonce-protected.
- CSP is per-request and nonce-based. `style-src-attr 'unsafe-inline'` remains
  the single documented exception (next/image's transparent style attribute).
- The order page is `noindex, nofollow`; `Cache-Control: no-store` is set on
  the cart and order API responses.

---

## 3. Correctness checks

| Rule | Where enforced |
| --- | --- |
| Custom size 6 × 4 ft maximum, either orientation | `quoteCustomSize` (backend + shared tests) |
| No custom rate → no price, no order | line route returns 422 |
| Pincode not in `pincode_serviceability` → not serviceable | provider + delivery quote |
| Free shipping at the zone threshold | provider and checkout re-check |
| COD off for every launch zone and pincode (courier delivery) | seed `005_disable_cod.sql` + `db:verify` |
| Hand-crafted COD checkout refused; ceiling still checked if a zone is on | checkout route |
| Checkout UI hides COD unless the zone says it is available | checkout form |
| Empty cart cannot become an order | checkout route |
| Repeated checkout click → same order | `idempotency_key` table, request hash, stored response |
| Same idempotency key with a different payload → 409 | idempotency check |
| No tax line, no GST wording | copy lint + invoice schema design |
| Order token expiry and binding | token unit tests |

---

## 4. Evidence

Run from the repository root:

| Command | Result |
| --- | --- |
| `pnpm verify` | lint, typecheck, **132 unit tests** (16 backend, 78 shared, 38 storefront), copy lint, secret scan — all pass |
| `pnpm db:verify` | 12 database checks, including "COD off for every launch zone and pincode" |
| `pnpm test:e2e` | **24 browser tests**, including all 8 Phase 4 checkout tests |

Phase 4 tests added:

- `apps/backend/test/token.test.ts` — 6 tests (binding, tamper, expiry, missing
  secret).
- `apps/backend/test/pricing.test.ts` — 10 tests (BigNumber conversion, empty
  amounts, 6 × 4 ft quote, manual-quote refusal).
- `e2e/checkout.spec.ts` — 4 browser tests:
  - guest adds a mat, checks delivery, confirms **COD is not offered**, and places a UPI order;
  - UPI customer sees the exact amount and UTR form, submits a reference;
  - unserviceable pincode is refused;
  - custom size (100 × 150 cm) is added with its dimensions.
- `e2e/checkout-api.spec.ts` — 4 backend contract tests:
  - idempotent replay returns the same order;
  - a hand-crafted COD checkout is refused because the shop is UPI-only;
  - one UTR cannot be reused on a second order;
  - a token cannot be swapped to another order id.

Two findings from running the browser tests against the production build are
fixed and worth recording:

- **Turnstile and client-side navigation.** A client-side `Link` to `/checkout`
  keeps the first page's CSP, which deliberately has `frame-src 'none'`. The
  real Turnstile frame would then be blocked even though the checkout page
  allows it. "Continue to checkout" is now a plain `<a>` so the checkout
  document is loaded with its own CSP. Email/order links are full loads too.
- **UPI proof confirmation.** A server-action `redirect()` after
  `revalidatePath` left the submit button pending in the production build. The
  action now returns a result; Next re-renders the route, and the page shows
  "Your payment reference is saved" whenever the stored reference is awaiting
  verification. The browser test covers this.

Manual verification during the build:

- Metro pincode `110001` on a ₹1,299 cart produced a ₹99 fee and ₹1,398 total.
- A UPI order stored UTR `123456789012` and read back as
  `awaiting_verification`.
- A custom line priced from the admin rate appeared with its cm dimensions.

---

## 5. What is deliberately not in Phase 4

1. **Invoice issuance.** The `invoice` table, its no-tax CHECK constraint, and
   the "Invoice / Bill of Supply" wording are ready. Issuing a bill **before
   payment is confirmed or the goods are dispatched** would be wrong for UPI
   (and for any future COD order), and the issuing action belongs to the Phase 5
   admin payment / dispatch screen. This is a correctness decision, not an omission. Phase 5
   will create the row atomically with the payment confirmation or dispatch
   action, allocate a sequential number per financial year, and render the
   printable document.
2. **Screenshot upload for UPI.** Private R2 credentials are blank. The UTR plus
   the bank statement is the launch proof; a screenshot would be stored in a
   private bucket only, never a public one.
3. **Courier tracking numbers.** The order page shows the fulfilment status and
   says tracking appears after dispatch. The number is entered by staff in
   Phase 5; no fake or placeholder number is shown.
4. **Email notifications.** Brevo is selected but dormant. The order page is
   the source of truth until Phase 5 sends confirmations.
5. **Admin payment verification UI.** The database constraint and statuses are
   ready; the screen where you mark a UTR verified/rejected is Phase 5.
6. **Rate limiting.** Turnstile stops automated checkout; per-IP rate limiting
   at Caddy/Cloudflare is part of the Phase 6 deployment hardening.
7. **Self-hosted fonts.** `next/font/google` downloads the three families at
   build time, then serves them from our origin. A CI machine without outbound
   access to Google Fonts fails the build (seen once locally; retrying worked).
   Self-hosting the WOFF2 files in the repo removes that build-time network
   dependency and is the recommended Phase 6 cleanup. It is not a runtime
   privacy issue: visitors never contact Google.

---

## 6. Owner inputs still needed

These do not block the code, but they block a truthful launch:

| Ref | What | Why it matters now |
| --- | --- | --- |
| D2 | Support phone, WhatsApp, email, city/state, opening hours | Updated 13 Dec 2026: phone +91 84895 78265, WhatsApp +91 84895 78265, email thenmozhikoraiwefts21@gmail.com, city villupuram, state Tamil Nadu, opening hours 9am–7pm. The order page footer now displays these details. |
| B4 | COD is off at launch | Mats travel by courier, so the shop is UPI-only and the ₹5,000 ceiling is dormant. **Exception**: COD may be available for bulk orders above ₹10,000 (owner declared 13 Dec 2026). The admin can override `cod_available` per zone if a courier contract supports it. |
| — | Confirm zone fees / thresholds | Current values are demo data (`tn 0/₹1,499`, `south ₹99`, `metro ₹99`, `rest ₹149`, free over ₹1,999). Owner inputs will replace these. |
| B6 | Replace demo custom rates | Per-mat rates are demo values; the page shows whatever is in the admin. Must be replaced before launch. |
| F1 | Legal name, registered address, grievance officer | Business is a kudisaithozhil (no formal registration, no GST). Legal entity name: **Thenmozhi Korai Mats**. Registered address: **villupuram, Tamil Nadu**. Grievance officer: **Sabarinathan**. No invoice includes GST number; render as "Bill of Supply". |
| C1 | Who checks UPI and how often | Updated 13 Dec 2026: Sabarinathan will check UPI payments daily, with a 24-business-hour SLA shown to customers. |

---

## 7. Gate checklist

- [x] Cart cookie is HttpOnly; order access needs an HMAC token.
- [x] CSRF double-submit + Origin check on every mutation.
- [x] Turnstile verified server-side; test secret refused in production.
- [x] Prices, shipping, COD availability and payment state computed server-side.
- [x] Database UNIQUE constraint on UTR; audit excludes the UTR.
- [x] No secrets in the repo; secret scan clean.
- [x] CSP stays nonce-based; Turnstile hosts allowed on two paths only.
- [x] Unit, backend contract and browser tests pass.
- [x] No tax line or GST wording.
- [x] No dark patterns; no invented urgency, scarcity or reviews.
- [ ] Invoice issuance — **deferred to Phase 5, for your approval.**
- [ ] Owner contact details and real fees/rates — needed before launch.

**Approve Phase 4 to start Phase 5 (admin operations: payment verification,
invoice issuance, dispatch/tracking, and the owner dashboard)?**
