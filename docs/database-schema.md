# Database schema — THENMOZHI KORAI MATS

Companion to `database/schema.sql` (executable DDL). This page explains the
shape, the reasoning, and the rules that keep it correct.

## 1. Conventions

| Topic | Rule | Why |
| --- | --- | --- |
| Money | `BIGINT` **paise** everywhere (`price_paise`, `total_paise`) | Integers cannot drift; matches Medusa's minor-unit convention; ₹4,299 = 429900 |
| Tax | **None.** Not GST-registered: no rate fields, no GSTIN, no tax line, no "tax invoice" wording | Registering is a deliberate migration, not a checkbox |
| Time | `TIMESTAMPTZ`, UTC | One timezone to debug |
| IDs | UUID v4 for our rows; Medusa ids are opaque text | Unguessable; no coupling to Medusa internals |
| Public references | Order number is shown, but guest access uses an HMAC **token**, not the number | Invoice numbers must be sequential by law, so they can never be the access control |
| Deletion | `deleted_at` where history matters; hard delete for ephemeral rows | Order/review history must survive |
| PII | Only in Medusa customer/order tables; elsewhere just `ip_hash`, `subject_hash` | DPDP data-minimisation, shorter breach blast radius |

## 2. Relationship map

Medusa core tables are shown as external boxes: we store their IDs as text but
create **no foreign keys** into them (Medusa renames/splits tables between minor
versions; a FK would pin us to internals). Integrity is enforced in the
application layer plus a nightly reconciliation job (`jobs/reconcile-orphans`).

```mermaid
erDiagram
  MEDUSA_PRODUCT ||--o{ REVIEW : "product_id (no FK)"
  MEDUSA_ORDER   ||--o{ REVIEW : "order_id (no FK)"
  MEDUSA_ORDER   ||--o{ UPI_PAYMENT : "order_id (no FK)"
  MEDUSA_ORDER   ||--o{ INVOICE : "order_id (no FK)"
  MEDUSA_CUSTOMER ||--o{ WISHLIST_ITEM : "customer_id (no FK)"
  MEDUSA_CUSTOMER ||--o{ REVIEW : "customer_id (no FK)"

  REVIEW ||--o{ REVIEW_PHOTO : "has"
  REVIEW ||--o{ REVIEW_VOTE : "has"
  MEDIA_ASSET ||--o{ REVIEW_PHOTO : "stored as"
  MEDIA_ASSET ||--o{ UPI_PAYMENT : "proof"
  MEDIA_ASSET ||--o{ BULK_QUOTE : "attachment"
  MEDIA_ASSET ||--o{ INVOICE : "pdf"
  PINCODE_SERVICEABILITY ||--o{ MEDUSA_ORDER : "shipping rule"

  REVIEW {
    uuid id PK
    text product_id
    text order_id
    smallint rating
    review_status status
    boolean verified_purchase
  }
  UPI_PAYMENT {
    uuid id PK
    text order_id
    bigint amount_paise
    char12 utr UK
    upi_status status
    text verified_by
  }
  INVOICE {
    uuid id PK
    text invoice_number
    bigint subtotal_paise
    bigint total_paise
  }
  SHIPPING_ZONE {
    text code PK
    bigint fee_paise
    bigint free_shipping_threshold_paise
    boolean cod_available
  }
  OPTION_SUGGESTION {
    uuid id PK
    text kind
    text label
    smallint width_cm
    smallint length_cm
  }
  VARIANT_SPEC {
    text variant_id PK
    smallint width_cm
    smallint length_cm
    boolean is_custom_size
  }
  BULK_QUOTE {
    uuid id PK
    int quantity_units
    bigint estimated_total_paise
    quote_status status
  }
  PINCODE_SERVICEABILITY {
    char6 pincode PK
    text zone_code
    boolean serviceable
    boolean cod_available
  }
  AUDIT_LOG {
    bigserial id PK
    text action
    text actor_id
    jsonb metadata
  }
```

## 3. Table-by-table

### 3.1a `option_suggestion` + `variant_spec` (admin-managed catalogue)

The owner does not fix the size/colour list up front, so nothing is hard-coded.

- `option_suggestion` holds **suggestions** for the admin form (`size`, `colour`,
  `design`, `material`, `care`). Sizes carry `width_cm`/`length_cm` so the
  storefront can filter by dimension and draw the scale visual without parsing
  labels like "3 x 6 ft".
- Real purchasable options live on Medusa product variants; a variant is one
  size × one colour. `variant_spec` adds the physical data the admin types in
  (cm, thickness, weight, custom-size flag) and is keyed by Medusa variant id.
- Detail and the seed plan: `docs/product-data-model.md`.

### 3.2 `review` + `review_photo` + `review_vote`

- Partial index `review_product_approved_idx` means the public listing query only
  ever reads approved rows — a rejected/pending review can never leak through a
  forgotten `WHERE`.
- `review_one_per_order_product` (unique on `order_id, product_id`) stops one buyer
  farming ten five-star reviews from one order.
- `verified_purchase` is set **server-side** by checking the order belongs to the
  customer and contains that product. Never accepted from the request body.
- `helpful_count` is denormalised for cheap sorting; the source of truth is
  `review_vote` (PK prevents double voting per hashed voter).
- Photos live in `media_asset` with `scope = 'private'`, re-encoded to WebP and
  served through short-lived signed URLs — never from the app origin.

### 3.2 `wishlist_item`

Server-side so it survives a device change; `unique (customer_id, product_id,
variant_id)` makes the optimistic heart idempotent (`ON CONFLICT DO NOTHING`).
Guest wishlists are `localStorage` only and merge on login.

### 3.3 `bulk_quote`

Contact details are stored because a quote cannot be answered without them; they
are the only direct PII outside Medusa. `phone` and `pincode` are format-checked at
the DB *and* by Zod (defence in depth). `turnstile_verified` must be `true` before
an insert is accepted by the route handler. No GSTIN field: the business is not
GST-registered, so asking for one would promise something we cannot deliver.

### 3.4 `shipping_zone` + `pincode_serviceability`

All-India delivery, but the fee is a **per-zone** value the admin edits, not a
per-pincode row we maintain by hand:

- `shipping_zone` holds `fee_paise`, `free_shipping_threshold_paise`, ETA window
  and `cod_available`. Changing the fee is a dashboard edit (new row version +
  audit), never a deploy. **`cod_available` is false in every zone at launch**:
  mats travel by courier, so the shop is UPI-only. The switch is kept for a
  future courier contract.
- `pincode_serviceability` only maps a pincode to a zone and can override COD.
  Seed `005_disable_cod.sql` clears any override that said yes.
  **Absence of a row means not serviceable** — deny by default, so a bug cannot
  ship to an unlisted pincode.
- The storefront never derives a fee from a pincode prefix; it reads zone → fee
  server-side, at cart and again at order creation.

### 3.5 `upi_payment`

The security-critical table:

1. `upi_utr_unique` — a UTR can be claimed **once, ever**. Re-submitting someone
   else's reference, or reusing your own for a second order, fails at the DB.
2. `amount_paise` is written from the **order** server-side, never from the form.
3. `upi_verified_consistency` forces `verified_by` + `verified_at` when status is
   `verified`, so no row can be marked paid anonymously.
4. `screenshot_media_id` → `private` media only.
5. Every state change also writes an `audit_log` row (actor, time, IP hash).

### 3.6 `invoice`

- Plain **invoice / bill of supply** — no tax breakdown, no GSTIN, no "tax
  invoice" wording. The business is not GST-registered; pretending otherwise on a
  PDF is the kind of claim that creates legal exposure.
- `invoice_number` is sequential per `financial_year` (good bookkeeping, and a
  legal requirement the day you register) — so it is **never** used for
  authorisation. Downloads require an authenticated owner or a signed, expiring
  link.
- `invoice_total_math` CHECK guarantees `subtotal + shipping − discount = total`.
  A rounding bug becomes an insert failure, not a wrong bill.
- `invoice_order_unique` prevents two invoices for one order.

### 3.7 `audit_log`

Append-only: the app role can `INSERT`/`SELECT` but `UPDATE`/`DELETE` are revoked
at the end of `schema.sql`. Stores `ip_hash`, never a raw IP, and never request
bodies wholesale — `metadata` is a small allowlisted object.

### 3.8 `idempotency_key`

Key = client-generated UUID, scoped per endpoint. Flow: `INSERT … ON CONFLICT DO
NOTHING` → if inserted, we own the attempt; if not, the first attempt's stored
response is replayed. Prevents the classic "double-click created two orders /
two UPI claims" class of bugs. Rows expire after 24 h and are purged by a job.

### 3.9 `consent_record`

DPDP needs provable consent, not a boolean in a cookie. Each banner interaction
writes a row with purpose, policy version, timestamp and a hashed subject. Data
export/deletion requests read from here to know what to include.

### 3.10 `store_setting`

Admin-editable operational values (UPI ID, COD ceiling, free-shipping threshold,
support phone). One row per key, `jsonb` value, audited on write. No redeploy to
change a shipping threshold. The COD ceiling is unused while COD is off.

### 3.11 `content_page` / `faq_item`

Policy pages are draft content you can edit without a deploy. `locale` column
already accepts `ta`, so Tamil launches by inserting rows — no migration.

### 3.12 `search_log`

Answers "what do customers search that we do not sell" — the cheapest growth
input. No PII (hashed session), 90-day retention enforced by a job.

## 4. Indexing rules

- Every list query has a matching index, and listings are **paginated** (max 24
  items/page, max 100 via API).
- Partial indexes for the hot paths (`status = 'approved'`,
  `status = 'awaiting_verification'`).
- `pg_trgm` GIN index added in Phase 3 on product name/description once the actual
  catalogue columns are known (Medusa owns those tables; index is created in a
  Medusa migration so it survives upgrades).
- No index on `metadata` JSON; if audit queries need it later, add an expression
  index deliberately.

## 5. Migrations

| Layer | Tool | Rule |
| --- | --- | --- |
| Medusa core + custom modules | `medusa db:migrate` | Never edit a shipped migration; always add a new one |
| Standalone tables (`schema.sql`) | `node-pg-migrate` (Phase 2) | `schema.sql` is converted into numbered migrations; this file stays as the human-readable contract |
| Seeds | `database/seeds/*.sql` | Idempotent (`ON CONFLICT DO NOTHING`), never run in production |

Production runs migrations **before** the new container starts, from a dedicated
`tkm_migrator` role with DDL rights. The app role has none.

## 6. Roles and privileges

| Role | Rights | Used by |
| --- | --- | --- |
| `tkm_migrator` | DDL + DML on schema | CI/CD migration step only |
| `tkm_app` | DML on all tables (Medusa's and ours); INSERT-only on `audit_log` | Medusa API/worker |
| `tkm_readonly` | SELECT | Analytics, Umami export, ad-hoc support queries |

`database/scripts/grants.sql` must run **after** every `medusa db:migrate`:
Medusa creates new tables, and the blanket `GRANT ... ON ALL TABLES` only covers
tables that existed when it ran. It then revokes `UPDATE`/`DELETE` on
`audit_log`, so the append-only rule survives the blanket grant.

Row-level security is **not** used: Medusa is the single writer and ownership is
enforced in application code with tests for every endpoint (see
`docs/security-checklist.md`). RLS would be bypassed anyway by the owner role
Medusa connects as, giving a false sense of safety.

## 7. Backup and restore

- Neon: point-in-time restore on the free plan (short window) + nightly
  `pg_dump -Fc` to R2 via `database/scripts/backup.sh`.
- Restore is **tested monthly** into a scratch branch; a backup that has never
  been restored is not a backup. Procedure and expected output go in
  `docs/runbooks/restore.md` (Phase 2).
- Encryption at rest is provided by both Neon and R2.

## 8. Resolved from your answers

| Question | Decision |
| --- | --- |
| Sizes | **Admin-defined.** `option_suggestion` supplies suggestions; real values live on variants. `variant_spec` records cm + custom-size flag. `docs/product-data-model.md` |
| Colours / designs | **Admin-defined**, same mechanism, with suggestions while typing |
| Prices | **Admin sets them** in the dashboard per variant; no price lives in code |
| Shipping | **All India**, fee per `shipping_zone` the admin edits; ETA per zone; COD switch exists but is **off at launch** |
| Tax | **None.** Not GST-registered: no rate fields, no GSTIN, no tax line, no "tax invoice" wording |
| Invoices | Plain invoice / bill of supply, sequential number, `subtotal + shipping − discount = total` |
| UPI | `store_setting.upi_vpa` = `8526171877@okbizaxis`; payee name **"Thenmozhi Korai Mats"** (confirmed 13 Dec 2026) |
| Product photos | Labelled placeholder slots until real photography exists |

**Custom-size limits:** the owner confirmed a maximum of **6 x 4 ft** (shorter
side 122 cm, longer side 183 cm). The custom-size page checks the shorter and
longer sides, so either measurement order is accepted. Each mat's rate is stored
in its Medusa product metadata (`custom_size_rate_paise_per_sqft`); there is no
single global custom-size price. A mat with no rate is quoted by hand.
