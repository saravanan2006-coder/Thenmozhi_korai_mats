-- =============================================================================
-- THENMOZHI KORAI MATS — custom schema (PostgreSQL 16+)
-- -----------------------------------------------------------------------------
-- WHAT THIS FILE IS:   every table WE own (reviews, quotes, UPI, invoice, audit…)
-- WHAT THIS FILE IS NOT: Medusa's commerce tables (product, variant, price,
--   cart, order, customer, promotion, fulfillment…). Those are created and
--   versioned by Medusa migrations in apps/backend. Never hand-edit them.
--
-- CONVENTIONS
--   * money          -> BIGINT, unit = paise (1/100 INR). Never FLOAT/NUMERIC.
--   * timestamps      -> TIMESTAMPTZ, always UTC.
--   * ids             -> UUID v4 (gen_random_uuid) for our rows; Medusa ids are
--                        TEXT and referenced WITHOUT foreign keys (see docs).
--   * pii             -> kept in Medusa customer/order tables; here we store
--                        only contact details required for a quote, and hashes.
--   * deletes         -> soft delete (deleted_at) only where history matters.
--
-- RUN: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/schema.sql
-- =============================================================================

begin;

create extension if not exists pgcrypto;   -- gen_random_uuid()
create extension if not exists pg_trgm;    -- fuzzy search on names/quotes

-- -----------------------------------------------------------------------------
-- 0. Helpers
-- -----------------------------------------------------------------------------
create or replace function tkm_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- -----------------------------------------------------------------------------
-- 1. Enums (guarded so re-running is safe)
-- -----------------------------------------------------------------------------
do $$ begin create type review_status as enum ('pending','approved','rejected');
exception when duplicate_object then null; end $$;

do $$ begin create type quote_status as enum ('new','contacted','quoted','won','lost','spam');
exception when duplicate_object then null; end $$;

do $$ begin create type upi_status as enum ('awaiting_verification','verified','rejected');
exception when duplicate_object then null; end $$;

do $$ begin create type media_scope as enum ('public','private');
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- 2. Media registry
--    Rows here point at objects in R2. Public = catalogue images (CDN-served).
--    Private = review photos, quote attachments, UPI screenshots (signed URLs).
-- -----------------------------------------------------------------------------
create table if not exists media_asset (
  id              uuid primary key default gen_random_uuid(),
  scope           media_scope not null default 'public',
  bucket          text        not null,
  object_key      text        not null,
  mime_type       text        not null,
  byte_size       bigint      not null check (byte_size between 1 and 10485760), -- 10 MiB cap
  width           integer     check (width  > 0),
  height          integer     check (height > 0),
  blurhash        text,
  alt_text        text        check (char_length(alt_text) <= 300),
  -- generated derivatives, e.g. {"avif_480":"key.avif","webp_960":"key.webp"}
  variants        jsonb       not null default '{}'::jsonb,
  checksum_sha256 char(64),
  uploaded_by     text,
  created_at      timestamptz not null default now(),
  unique (bucket, object_key)
);
create index if not exists media_asset_scope_idx on media_asset (scope, created_at desc);

comment on table media_asset is 'Registry of R2 objects + derivative keys. Private rows are never served without a signed URL.';

-- -----------------------------------------------------------------------------
-- 3. Reviews (moderated, verified-purchase aware, photo uploads)
-- -----------------------------------------------------------------------------
create table if not exists review (
  id                uuid primary key default gen_random_uuid(),
  product_id        text        not null,          -- Medusa product id
  variant_id        text,                          -- optional Medusa variant id
  customer_id       text,                          -- Medusa customer id (null = guest)
  order_id          text,                          -- Medusa order that proves purchase
  author_name       text        not null check (char_length(author_name) between 2 and 60),
  rating            smallint    not null check (rating between 1 and 5),
  title             text        check (char_length(title) <= 120),
  body              text        not null check (char_length(body) between 10 and 4000),
  status            review_status not null default 'pending',
  verified_purchase boolean     not null default false,
  helpful_count     integer     not null default 0 check (helpful_count >= 0),
  moderated_by      text,
  moderated_at      timestamptz,
  moderation_note   text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
-- public listing: only approved rows, newest first
create index if not exists review_product_approved_idx
  on review (product_id, created_at desc) where status = 'approved';
create index if not exists review_moderation_queue_idx
  on review (created_at) where status = 'pending';
-- one review per purchased product per order (blocks duplicate farming)
create unique index if not exists review_one_per_order_product
  on review (order_id, product_id) where order_id is not null;

drop trigger if exists review_touch on review;
create trigger review_touch before update on review
  for each row execute function tkm_touch_updated_at();

create table if not exists review_photo (
  id          uuid primary key default gen_random_uuid(),
  review_id   uuid not null references review (id) on delete cascade,
  media_id    uuid not null references media_asset (id) on delete restrict,
  sort_order  smallint not null default 0 check (sort_order between 0 and 5),
  created_at  timestamptz not null default now(),
  unique (review_id, media_id)
);
create index if not exists review_photo_review_idx on review_photo (review_id, sort_order);

-- "was this helpful" — one vote per hashed voter (customer id or anon cookie hash)
create table if not exists review_vote (
  review_id   uuid not null references review (id) on delete cascade,
  voter_hash  char(64) not null,
  created_at  timestamptz not null default now(),
  primary key (review_id, voter_hash)
);

comment on column review.order_id is 'No FK to Medusa order table on purpose: Medusa ids are text and its schema is versioned separately. Reconciliation job checks orphans nightly.';

-- -----------------------------------------------------------------------------
-- 4A. Catalogue options — the admin decides sizes, colours and designs.
--     Nothing is hard-coded in the app. These rows power the picklists and the
--     autocomplete suggestions in the admin product form; the admin can still
--     type a brand-new size or colour. Actual purchasable options live on the
--     Medusa product variants (size + colour combination = one variant).
-- -----------------------------------------------------------------------------
create table if not exists option_suggestion (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('size','colour','design','material','care')),
  label       text not null check (char_length(label) between 1 and 60),
  -- width/length only for kind='size'; lets us filter by dimension and draw
  -- the "mat to scale" visual without parsing the label text.
  width_cm    smallint check (width_cm  between 20 and 400),
  length_cm   smallint check (length_cm between 20 and 600),
  sort_order  smallint not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (kind, label)
);
create index if not exists option_suggestion_kind_idx on option_suggestion (kind, is_active, sort_order);

-- Example seed intent (Phase 2): sizes 2x6/3x6/4x6/6x6 ft + 'Custom size',
-- colours Natural / Maroon border / Coffee / Olive / Indigo / Multi-stripe.
-- These are suggestions only; the owner edits them in the dashboard.

-- 4B. Per-variant specs the admin fills in when creating a variant.
--     Kept out of Medusa metadata so it can be indexed and queried (filters,
--     shipping weight, size helper, scale visual).
create table if not exists variant_spec (
  variant_id      text primary key,             -- Medusa variant id (no FK, see docs)
  width_cm        smallint not null check (width_cm  between 20 and 400),
  length_cm       smallint not null check (length_cm between 20 and 600),
  thickness_mm    smallint check (thickness_mm between 1 and 60),
  weight_grams    integer check (weight_grams between 100 and 50000),
  is_custom_size  boolean not null default false,
  care_notes      text check (char_length(care_notes) <= 500),
  updated_at      timestamptz not null default now()
);
comment on table variant_spec is 'Admin-entered physical dimensions per variant. Powers size filtering, the room calculator, the scale visual and shipping weight.';

-- -----------------------------------------------------------------------------
-- 4. Wishlist (server-side so it survives device changes)
-- -----------------------------------------------------------------------------
create table if not exists wishlist_item (
  id          uuid primary key default gen_random_uuid(),
  customer_id text not null,
  product_id  text not null,
  variant_id  text,
  created_at  timestamptz not null default now(),
  unique (customer_id, product_id, variant_id)
);
create index if not exists wishlist_customer_idx on wishlist_item (customer_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 5. Bulk quotes (B2B: hotels, yoga studios, shops)
-- -----------------------------------------------------------------------------
create table if not exists bulk_quote (
  id                     uuid primary key default gen_random_uuid(),
  business_name          text not null check (char_length(business_name) between 2 and 120),
  contact_name           text not null check (char_length(contact_name) between 2 and 80),
  email                  text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$'),
  phone                  text not null check (phone ~ '^[6-9][0-9]{9}$'),        -- India mobile
  city                   text not null,
  state                  text not null,
  pincode                char(6) not null check (pincode ~ '^[1-9][0-9]{5}$'),
  quantity_units         integer not null check (quantity_units between 1 and 100000),
  sizes_needed           text check (char_length(sizes_needed) <= 500),
  message                text check (char_length(message) <= 2000),
  attachment_media_id    uuid references media_asset (id) on delete set null,
  estimated_total_paise  bigint check (estimated_total_paise >= 0),  -- indicative only
  status                 quote_status not null default 'new',
  assigned_to            text,
  internal_note          text,
  -- evidence of bot check + coarse origin, never a raw IP
  turnstile_verified     boolean not null default false,
  ip_hash                char(64),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index if not exists bulk_quote_status_idx on bulk_quote (status, created_at desc);
create index if not exists bulk_quote_email_idx  on bulk_quote (lower(email));

drop trigger if exists bulk_quote_touch on bulk_quote;
create trigger bulk_quote_touch before update on bulk_quote
  for each row execute function tkm_touch_updated_at();

-- -----------------------------------------------------------------------------
-- 6. Shipping: zones first, then pincode -> zone mapping.
--    All-India delivery. Fees and ETAs are set by the admin per zone, so a fee
--    change is a dashboard edit, not a deploy. A pincode with no row, or a row
--    whose zone is inactive, is NOT serviceable (deny by default).
-- -----------------------------------------------------------------------------
create table if not exists shipping_zone (
  code                         text primary key,          -- 'tn', 'south', 'metro', 'rest'
  name                         text not null,              -- 'Tamil Nadu'
  fee_paise                    bigint not null default 0 check (fee_paise >= 0),
  free_shipping_threshold_paise bigint check (free_shipping_threshold_paise >= 0),
  eta_min_days                 smallint not null default 4 check (eta_min_days between 1 and 20),
  eta_max_days                 smallint not null default 8 check (eta_max_days between 1 and 25),
  cod_available                boolean not null default false,
  is_active                    boolean not null default true,
  sort_order                   smallint not null default 0,
  updated_at                   timestamptz not null default now(),
  check (eta_max_days >= eta_min_days)
);

create table if not exists pincode_serviceability (
  pincode        char(6) primary key check (pincode ~ '^[1-9][0-9]{5}$'),
  zone_code      text not null references shipping_zone (code) on delete restrict,
  serviceable    boolean not null default true,
  cod_available  boolean,                                  -- null = inherit from zone
  updated_at     timestamptz not null default now()
);
create index if not exists pincode_zone_idx on pincode_serviceability (zone_code);

comment on table pincode_serviceability is 'Absence of a row = NOT serviceable (deny by default). Never infer serviceability from a pincode prefix.';

-- -----------------------------------------------------------------------------
-- 7. Manual UPI payments
--    One row per claim. `utr` is UNIQUE: the same bank reference can never be
--    credited to two orders (the main fake-proof abuse vector).
-- -----------------------------------------------------------------------------
create table if not exists upi_payment (
  id                uuid primary key default gen_random_uuid(),
  order_id          text not null,                                  -- Medusa order id
  order_public_ref  text not null,                                  -- shown to customer
  amount_paise      bigint not null check (amount_paise > 0),
  utr               char(12) not null check (utr ~ '^[0-9]{12}$'),  -- bank UTR / RRN
  payer_note        text check (char_length(payer_note) <= 120),
  screenshot_media_id uuid references media_asset (id) on delete set null,
  status            upi_status not null default 'awaiting_verification',
  submitted_ip_hash char(64),
  verified_by       text,
  verified_at       timestamptz,
  rejection_reason  text check (char_length(rejection_reason) <= 300),
  created_at        timestamptz not null default now(),
  constraint upi_utr_unique unique (utr),
  constraint upi_verified_consistency check (
    (status = 'verified' and verified_by is not null and verified_at is not null)
    or status <> 'verified'
  )
);
create index if not exists upi_payment_order_idx   on upi_payment (order_id);
create index if not exists upi_payment_pending_idx on upi_payment (created_at) where status = 'awaiting_verification';

-- -----------------------------------------------------------------------------
-- 8. Invoices / bills (immutable once issued)
--    The business is NOT GST-registered, so this document carries NO tax
--    breakdown and no GSTIN. It is an order invoice / bill of supply, not a
--    tax invoice. Never add tax lines here; see docs/claims-policy.md.
-- -----------------------------------------------------------------------------
create table if not exists invoice (
  id                uuid primary key default gen_random_uuid(),
  order_id          text not null,
  invoice_number    text not null,        -- sequential per year, for your own books
  financial_year    text not null,        -- e.g. '2026-27'
  invoice_date      date not null default current_date,
  buyer_name        text not null,
  buyer_address     text not null,
  buyer_phone       text,
  subtotal_paise    bigint not null check (subtotal_paise >= 0),
  shipping_paise    bigint not null default 0 check (shipping_paise >= 0),
  discount_paise    bigint not null default 0 check (discount_paise >= 0),
  total_paise       bigint not null check (total_paise >= 0),
  amount_in_words   text,
  pdf_media_id      uuid references media_asset (id) on delete set null,
  issued_by         text not null,
  created_at        timestamptz not null default now(),
  constraint invoice_number_unique unique (financial_year, invoice_number),
  constraint invoice_order_unique  unique (order_id),
  constraint invoice_total_math check (
    total_paise = subtotal_paise + shipping_paise - discount_paise
  )
);
comment on table invoice is 'Non-GST invoice / bill of supply. No tax fields by design: the business is not GST-registered. Adding a tax line later requires a new migration and a registered GSTIN.';

-- -----------------------------------------------------------------------------
-- 9. Audit log (append-only; no PII, no secrets)
-- -----------------------------------------------------------------------------
create table if not exists audit_log (
  id           bigserial primary key,
  occurred_at  timestamptz not null default now(),
  actor_type   text not null check (actor_type in ('customer','staff','system')),
  actor_id     text,
  action       text not null,               -- e.g. 'upi.verify', 'order.refund', 'login.fail'
  entity_type  text,
  entity_id    text,
  request_id   text,
  ip_hash      char(64),
  user_agent   text,
  metadata     jsonb not null default '{}'::jsonb
);
create index if not exists audit_entity_idx  on audit_log (entity_type, entity_id, occurred_at desc);
create index if not exists audit_action_idx  on audit_log (action, occurred_at desc);
create index if not exists audit_actor_idx   on audit_log (actor_id, occurred_at desc);
comment on table audit_log is 'Append-only. The app role gets INSERT and SELECT only; UPDATE/DELETE are revoked.';

-- -----------------------------------------------------------------------------
-- 10. Idempotency (double-submit protection for checkout, quotes, UPI proofs)
-- -----------------------------------------------------------------------------
create table if not exists idempotency_key (
  key             text primary key,          -- uuid from the browser, per attempt
  endpoint        text not null,
  request_hash    char(64) not null,         -- sha256 of canonical body
  status          text not null default 'in_progress'
                  check (status in ('in_progress','completed','failed')),
  response_status integer,
  response_body   jsonb,
  created_at      timestamptz not null default now(),
  expires_at      timestamptz not null default now() + interval '24 hours'
);
create index if not exists idempotency_expiry_idx on idempotency_key (expires_at);

-- -----------------------------------------------------------------------------
-- 11. DPDP Act 2023 consent evidence
-- -----------------------------------------------------------------------------
create table if not exists consent_record (
  id             bigserial primary key,
  subject_hash   char(64) not null,          -- sha256(customer_id | anon cookie)
  purpose        text not null check (purpose in ('analytics','marketing','essential')),
  granted        boolean not null,
  policy_version text not null,
  source         text not null,              -- 'cookie-banner', 'checkout', 'account'
  created_at     timestamptz not null default now()
);
create index if not exists consent_subject_idx on consent_record (subject_hash, created_at desc);

-- -----------------------------------------------------------------------------
-- 12. Store settings (admin-editable, no redeploy)
-- -----------------------------------------------------------------------------
create table if not exists store_setting (
  key        text primary key,
  value      jsonb not null,
  updated_by text,
  updated_at timestamptz not null default now()
);
-- seeded in Phase 2: upi_vpa ('saravanansharvan852@okicici'),
-- upi_payee_name, cod_max_paise, support_phone, whatsapp_number,
-- return_window_days, legal_name, business_address

-- -----------------------------------------------------------------------------
-- 13. Editable static content (policies, about, shipping, returns)
-- -----------------------------------------------------------------------------
create table if not exists content_page (
  slug             text not null,
  locale           text not null default 'en' check (locale in ('en','ta')),
  title            text not null,
  body_md          text not null,
  seo_title        text check (char_length(seo_title) <= 70),
  seo_description  text check (char_length(seo_description) <= 160),
  status           text not null default 'draft' check (status in ('draft','published')),
  updated_by       text,
  updated_at       timestamptz not null default now(),
  primary key (slug, locale)
);

create table if not exists faq_item (
  id          uuid primary key default gen_random_uuid(),
  locale      text not null default 'en' check (locale in ('en','ta')),
  question    text not null check (char_length(question) <= 200),
  answer_md   text not null,
  category    text,
  sort_order  smallint not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);
create index if not exists faq_active_idx on faq_item (locale, is_active, sort_order);

-- -----------------------------------------------------------------------------
-- 14. Search analytics (no PII, 90-day retention)
-- -----------------------------------------------------------------------------
create table if not exists search_log (
  id            bigserial primary key,
  query         text not null check (char_length(query) <= 120),
  normalised    text not null,
  result_count  integer not null default 0,
  zero_results  boolean generated always as (result_count = 0) stored,
  session_hash  char(64),
  created_at    timestamptz not null default now()
);
create index if not exists search_log_created_idx on search_log (created_at);
create index if not exists search_log_zero_idx on search_log (normalised) where zero_results;

-- -----------------------------------------------------------------------------
-- 15. Least-privilege grants (roles are created once by ops, see
--     database/scripts/grants.sql). This block is a no-op until they exist.
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'tkm_app') then
    grant usage on schema public to tkm_app;
    grant select, insert, update, delete on
      media_asset, review, review_photo, review_vote, wishlist_item,
      bulk_quote, shipping_zone, pincode_serviceability, upi_payment, invoice,
      option_suggestion, variant_spec,
      idempotency_key, consent_record, store_setting, content_page,
      faq_item, search_log
      to tkm_app;
    grant insert, select on audit_log to tkm_app;
    grant usage, select on all sequences in schema public to tkm_app;
    -- append-only enforcement
    revoke update, delete on audit_log from tkm_app;
  end if;

  if exists (select 1 from pg_roles where rolname = 'tkm_readonly') then
    grant usage on schema public to tkm_readonly;
    grant select on all tables in schema public to tkm_readonly;
  end if;
end $$;

commit;

-- =============================================================================
-- NOT IN THIS FILE, BY DESIGN
--   coupon / promotion .............. Medusa promotions module (core tables)
--   orders, cart, stock ............. Medusa core (+ reservations)
--   tax lines ...................... disabled. The business is NOT GST-registered;
--                                    no tax line, no GSTIN, no "tax invoice" copy.
--   blog posts ...................... MDX files in apps/storefront/content (fast, git-versioned)
--   sessions ........................ Redis + Medusa auth (no custom session table)
-- =============================================================================
