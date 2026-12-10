-- =============================================================================
-- Explicit grants, run AFTER schema.sql AND after Medusa's migrations.
--
-- Two owners, one database:
--   * our custom tables are created by database/schema.sql
--   * Medusa's commerce tables are created by `medusa db:migrate`
-- Both are owned by the migrator role. The application role gets row-level
-- rights on both, and DDL on neither.
--
-- Order matters: this file runs after every migration, because `grant ... on
-- all tables` only covers tables that exist at that moment.
-- =============================================================================
begin;

grant usage on schema public to tkm_app, tkm_readonly;

-- Medusa needs read/write on its own commerce tables. Rather than list them
-- (they change between Medusa versions), grant DML on everything that exists,
-- then take the exceptions back.
grant select, insert, update, delete on all tables in schema public to tkm_app;
grant usage, select on all sequences in schema public to tkm_app;

-- Our tables, restated so this file is readable as the complete privilege model.
grant select, insert, update, delete on
  media_asset, review, review_photo, review_vote, wishlist_item,
  bulk_quote, shipping_zone, pincode_serviceability, upi_payment, invoice,
  option_suggestion, variant_spec,
  idempotency_key, consent_record, store_setting, content_page,
  faq_item, search_log
  to tkm_app;

-- Append-only audit trail: this revoke must come after the blanket grant.
revoke update, delete on audit_log from tkm_app;
grant insert, select on audit_log to tkm_app;

-- Reporting role: read everything, write nothing.
grant select on all tables in schema public to tkm_readonly;

-- Belt and braces: no DDL for either role.
revoke create on schema public from tkm_app, tkm_readonly;
revoke all on schema public from public;

commit;

-- Verify by hand if needed:
--   select rolname, rolcreatedb, rolcreaterole, rolsuper
--     from pg_roles where rolname in ('tkm_app','tkm_readonly');
--   select grantee, table_name, privilege_type
--     from information_schema.role_table_grants
--    where grantee = 'tkm_app' and table_name = 'audit_log';
