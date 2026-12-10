# THENMOZHI KORAI MATS — storefront + commerce platform

Korai / sedge-grass mats, sold direct in India.

**Copy rule:** never make a manufacturing-method claim of any kind. Say what the
mat *is* and what it *does* — nothing about how it is produced. See
`docs/claims-policy.md` (the only file allowed to name the banned terms).

- **Phase status:** Phase 1 complete, revised for your answers — awaiting approval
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
| `docs/open-questions.md` | Business questions blocking Phase 2 seed data, with defaults |
| `docs/phase-1-security-gate.md` | What was added, checks run, open risks |

## Local development

Not set up yet — that is Phase 2. Nothing in this repo runs at the moment.
