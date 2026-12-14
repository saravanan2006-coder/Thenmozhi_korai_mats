# Database

Everything the store owns in PostgreSQL. Medusa v2 owns its own commerce tables
(`product`, `order`, `cart`, …) in the same database; this folder owns the custom
tables, seeds, roles and verification.

```
schema.sql              one idempotent DDL file — the single source of truth
seeds/
  001_settings.sql      store settings (UPI VPA, payee, limits)
  002_shipping.sql      shipping zones + starter pincode map
  003_content.sql       draft policy pages and FAQs
  004_catalogue_options.sql  size / colour / design picklist suggestions
  005_disable_cod.sql   launch policy: COD off (courier delivery, UPI only)
scripts/
  init-roles.sql        least-privilege roles (docker entrypoint, once)
  grants.sql            explicit grants, run AFTER schema.sql
  verify.mjs            applies schema + seeds on a real server and asserts invariants
```

## Rules

1. **No foreign keys into Medusa core tables.** Custom tables store Medusa IDs as
   `text`; ownership is checked in the app and reconciled nightly.
2. **Money is `bigint` paise.** No `numeric`, no `float`, no formatting in the DB.
3. **No tax columns, ever.** This business is not tax-registered; see
   `docs/claims-policy.md`.
4. **The app role has no DDL rights.** It can read/write rows, not change shape.
5. **Seeds are idempotent.** `ON CONFLICT DO NOTHING` everywhere so re-running
   never overwrites an admin's edit.

## Local use

```bash
cp .env.example .env
pnpm db:up          # docker compose: Postgres 16 + Redis 7 on loopback only
pnpm db:verify      # apply schema + seeds, assert invariants, check grants
```

`pnpm db:verify` is also what CI runs against a throwaway Postgres service, so a
schema that only works on your laptop fails the build.
