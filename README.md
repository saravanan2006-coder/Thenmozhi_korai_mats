# THENMOZHI KORAI MATS — storefront + commerce platform

Machine-woven (factory) korai / sedge-grass mats, sold direct in India.
**Never** described as handmade anywhere in copy, alt text, metadata or schema.

- **Phase status:** Phase 1 complete — awaiting approval (see `docs/phase-1-security-gate.md`)
- **Currency:** INR (all money stored as integer **paise**)
- **Languages:** English at launch, Tamil-ready routing and content model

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
| `docs/threat-model.md` | Assets, attackers, 20 abuse cases, controls, residual risk |
| `docs/security-checklist.md` | Security gate for every phase + OWASP ASVS L2 mapping |
| `docs/accounts-and-free-tiers.md` | Accounts you must create, verified limits, signup order |
| `docs/open-questions.md` | Business questions blocking Phase 2 seed data, with defaults |
| `docs/phase-1-security-gate.md` | What was added, checks run, open risks |

## Local development

Not set up yet — that is Phase 2. Nothing in this repo runs at the moment.
