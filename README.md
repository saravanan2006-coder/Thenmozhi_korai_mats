# THENMOZHI KORAI MATS — storefront + commerce platform

Korai / sedge-grass mats, sold direct in India.

**Copy rule:** never make a manufacturing-method claim of any kind. Say what the
mat *is* and what it *does* — nothing about how it is produced. See
`docs/claims-policy.md` (the only file allowed to name the banned terms).

- **Phase status:** Phase 1 approved; Phase 2 delivered — awaiting approval
- **Currency:** INR (all money stored as integer **paise**)
- **Tax:** not GST-registered. No tax line, no GSTIN, no "tax invoice" wording.
  Customer documents are invoices / bills of supply.
- **Languages:** English at launch, Tamil-ready routing and content model
- **Catalogue:** sizes, colours, designs and prices are entered by the admin —
  nothing is hard-coded (see `docs/product-data-model.md`)

## Stack (all free / open source)

| Layer | Choice | Why |
| --- | --- | --- |
| Commerce engine | Medusa.js v2 (TypeScript, Node) | Open source, real inventory/order/promotion primitives, admin included, no per-sale fee |
| Storefront | Next.js (App Router, RSC) + TS + Tailwind v4 + shadcn/ui | SEO/ISR, streaming, small client JS |
| Validation | Zod at every API boundary | One schema shared by server, forms and tests |
| Database | PostgreSQL — Neon free tier (production), Docker (local) | Managed backups + built-in pooler at $0 |
| Cache / rate limit / locks | Redis, self-hosted on the app VM | Upstash's 500K commands/month would be consumed by rate limiting alone |
| Media | Cloudflare R2 + `sharp`-generated AVIF/WebP variants, Cloudflare CDN | 10 GB free, zero egress, no per-transform cost |
| Bot protection | Cloudflare Turnstile | Free, unlimited, no user friction |
| Email | Brevo (300/day ≈ 9,000/month) | Higher daily ceiling than Resend's 100/day, matters on launch day |
| Hosting | Oracle Cloud Always Free ARM VM (Docker + Caddy), Cloudflare proxied | Commercial use allowed, no cold starts |
| CI | GitHub Actions (public repo) | Free minutes, free rulesets/branch protection |
| Monitoring | Sentry free (errors) + Umami self-hosted (analytics) | No paid tier, no third-party ad cookies |

> **Vercel Hobby is excluded on purpose.** Its terms restrict Hobby to personal,
> non-commercial use. A revenue-generating store there risks takedown. This is a
> correctness/legal decision, not a taste one.

## Documentation map

| File | Contents |
| --- | --- |
| `docs/architecture.md` | System diagram, request flows, hosting map, decisions + rejected options, free-tier budget |
| `docs/folder-structure.md` | Monorepo layout and conventions |
| `docs/database-schema.md` | ERD, Medusa-core vs custom tables, indexing, migrations, DB roles |
| `database/schema.sql` | Executable DDL for every custom table |
| `docs/threat-model.md` | Assets, attackers, 26 abuse cases, controls, residual risk |
| `docs/product-data-model.md` | Admin-defined sizes, colours, prices and variant specs |
| `docs/claims-policy.md` | Banned terms (no manufacturing claims, no GST claims), price honesty |
| `docs/security-checklist.md` | Security gate for every phase + OWASP ASVS L2 mapping |
| `docs/accounts-and-free-tiers.md` | Accounts you must create, verified limits, signup order |
| `docs/open-questions.md` | Business questions still open, with defaults |
| `docs/phase-1-security-gate.md` | Phase 1 gate: checks run, open risks |
| `docs/phase-2-security-gate.md` | Phase 2 gate: what runs, what was verified, what was not |

## Local development

```bash
./scripts/bootstrap.sh     # tools check, .env, hooks, Postgres+Redis, schema, checks
pnpm dev                   # storefront  http://localhost:3000
pnpm dev:backend           # Medusa      http://localhost:9000 (admin at /app)

pnpm verify                # lint + types + tests + copy guard + secret scan
pnpm db:verify             # schema, seeds and grant invariants on real PostgreSQL
```

First backend start only:

```bash
pnpm --filter @tkm/backend exec medusa db:migrate
pnpm --filter @tkm/backend seed
```

Full details: `docs/runbooks/local-development.md`. Backups and restores:
`docs/runbooks/restore.md`.

## Repository layout

```
apps/storefront     Next.js App Router storefront
apps/backend        Medusa v2 commerce backend + six-product demo seed
packages/shared     money, shipping, custom-size and validation rules (tested)
packages/config     shared ESLint and TypeScript base
database            schema.sql, seeds, role scripts, invariant verifier
infrastructure      docker-compose for local Postgres + Redis
scripts             bootstrap, secret scan, copy guard, backup, restore test
docs                architecture, threat model, policies, runbooks, gates
```

## Non-negotiables encoded in tests

- Money is integer paise (`packages/shared/src/money.ts`); invoice totals are a
  database CHECK constraint.
- A pincode with no row is **not serviceable**; the shipping fee is computed
  server-side from the zone, never trusted from the browser.
- The same UPI reference can never be claimed twice (`upi_utr_unique`).
- `pnpm check:copy` fails the build on any production-method or tax claim.
- `pnpm db:verify` fails if the app role can update the audit log or run DDL.

