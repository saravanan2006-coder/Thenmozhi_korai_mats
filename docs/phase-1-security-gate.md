# Phase 1 — Security Gate

Date: 2026-12-10 · Baseline commit: `4f8d26a`
Gate owner: to be signed by the business owner before Phase 2 starts.

## 1. What was added

| Artifact | Purpose |
| --- | --- |
| `docs/architecture.md` | Components, trust boundaries, request flows, 10 ADRs, free-tier budget |
| `docs/folder-structure.md` | Monorepo layout, 8 non-negotiable conventions |
| `database/schema.sql` | 16 custom tables + enums + indexes + least-privilege grants |
| `docs/database-schema.md` | ERD, per-table rationale, migration + role strategy, backup plan |
| `docs/threat-model.md` | 10 assets, 9 actor types, 24 abuse cases, STRIDE, DPDP mapping |
| `docs/security-checklist.md` | Gate G0 per change + gates G1–G8 + ASVS L2 map + test matrix |
| `docs/accounts-and-free-tiers.md` | 9 accounts, verified limits, rejected services, signup notes |
| `docs/open-questions.md` | 16 business questions with defaults |
| `scripts/check-secrets.sh` | Dependency-free credential scan (gitleaks arrives in Phase 2) |
| `README.md`, `.gitignore` | Project entry point; secrets/build output excluded |

**No application code, no dependencies, no Docker images, no network services
were introduced.** That is why several scans below are recorded as "not
applicable" rather than "passed" — inventing a green tick would be worse than
admitting the gap.

## 2. Checks actually run

| Check | Command | Result |
| --- | --- | --- |
| Secret scan (tracked files) | `./scripts/check-secrets.sh` | **PASS** — `no leaks found` |
| Environment files tracked | `git ls-files \| grep .env` | **PASS** — none tracked; `.gitignore` blocks `.env*` except `.env.example` |
| SQL syntax (real parser, libpg_query) | `pglast.parse_sql(schema.sql)` | **PASS** — 52 statements parsed |
| SQL semantics (tables/indexes actually create) | would need PostgreSQL | **NOT RUN** — no Postgres/Docker on this machine. Runs in Phase 2 inside Docker before any seed |
| Dependency audit (`pnpm audit` / OSV) | — | **N/A** — no dependencies yet |
| Container scan (Trivy) | — | **N/A** — no images yet |
| Static analysis (CodeQL/Semgrep) | — | **N/A** — no source yet |
| Lint / typecheck | — | **N/A** — no source yet |
| Lighthouse / axe | — | **N/A** — no UI yet |

## 3. Security properties designed in (not yet implemented)

These are decisions in the schema and ADRs that Phase 2+ must honour. They are
listed so the gate cannot be "forgotten" later:

1. **Money is never trusted from the client.** Paise integers server-side; the
   storefront posts `(variant_id, quantity)` only.
2. **UPI reference is globally unique** — the database makes a second claim on the
   same UTR impossible, not the UI.
3. **`audit_log` is append-only** — the app role has `INSERT`/`SELECT`, with
   `UPDATE`/`DELETE` revoked in the same migration.
4. **Orders are not addressable by ID** for guests — tracking uses an HMAC token,
   because invoice numbers must be sequential and therefore guessable.
5. **`pincode_serviceability` denies by default** — a missing row is "not
   serviceable", so a bug cannot ship to an unlisted pincode.
6. **Private media never touches the app origin** — review photos, quote
   attachments and UPI screenshots live in a private bucket with signed URLs.
7. **No foreign keys into Medusa core** — with a nightly reconciliation job, so a
   Medusa minor upgrade cannot break our schema, and orphan rows are detected.
8. **No RLS** — a deliberate choice with an ownership-test suite instead; RLS under
   Medusa's owner-level connection would be theatre.

## 4. Known risks at this gate

| # | Risk | Severity | Status |
| --- | --- | --- | --- |
| 1 | `schema.sql` has not been executed against a real PostgreSQL | Medium | Scheduled for first step of Phase 2; blocks seeds |
| 2 | HSN code + GST rate unconfirmed (12% vs 18%, 4601 vs 4602) | Medium | Needs your CA; invoices cannot be issued until confirmed |
| 3 | Business details still defaulted (sizes, colours, prices, shipping, COD ceiling) | Medium | Needs answers in `docs/open-questions.md` group A/B before seeds |
| 4 | Single free VM = single point of failure | Medium | Accepted and documented; restore path < 15 min |
| 5 | Oracle Always Free ARM quota reduced to 2 OCPU / 12 GB (June 2026) | Low | Sizing still sufficient; documented in architecture §7 |
| 6 | Oracle requires a card for identity verification | Low | Free, but your decision — confirms no charge |
| 7 | Throwaway Vite scaffold from the MCP smoke test is still in the repo root | Low | Deleted in Phase 2 when the monorepo is scaffolded; harmless, committed for recoverability |

No **High** severity item is open.

## 5. Cost confirmations required before Phase 2

Phase 2 installs Docker locally only — it costs nothing and needs no accounts.
Phase 3+ needs these accounts, so confirm now or later but before deployment:

- [ ] Domain purchase (~₹700–1,200/yr) — **the only unavoidable paid item**
- [ ] Oracle Cloud signup with card verification (free, no charge)
- [ ] Cloudflare + R2 + Turnstile (free)
- [ ] Neon (free, no card)
- [ ] Brevo (free)
- [ ] GitHub public repo (free)

## 6. Sign-off

Phase 1 passes its gate with **0 high, 4 medium, 3 low** open items, all dated and
owned. Proceeding to Phase 2 is safe because Phase 2 adds only local Docker
tooling and CI — no public endpoint, no customer data, no payment path.

**Owner approval:** ☐ approved  ☐ changes requested
