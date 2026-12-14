# Phase 1 — Security Gate (revised after owner answers)

Date: 2026-12-10 · Revision: 2 · Supersedes the first gate report.
Baseline after revision: see the commit that adds this file.

## 1. What changed since gate 1

Your answers changed the data model and added one hard copy rule:

| Change | Why | Where |
| --- | --- | --- |
| Sizes, colours, designs, prices became **admin data** | You do not have a fixed list, and adding a size must not need a deploy | `option_suggestion`, `variant_spec`, `docs/product-data-model.md` |
| Shipping became **zone-based, all-India** | "All India with shipping costs" | `shipping_zone` + `pincode_serviceability` rework |
| **All GST removed** | Not registered; no tax invoice, no GSTIN, no tax line | `invoice` simplified, `bulk_quote.gstin` removed, tax wording banned |
| **Manufacturing claims banned** | "Do not tell anything about that" | `docs/claims-policy.md`, threat model T25, CI copy-lint in Phase 3 |
| UPI details recorded | C1 answer | `store_setting` seed (`upi_vpa`, `upi_payee_name`) |

## 2. Deliverables (current)

| Artifact | Contents |
| --- | --- |
| `docs/architecture.md` | Diagram, trust boundaries, 6 request flows, 10 ADRs, free-tier budget, no-tax statement |
| `docs/folder-structure.md` | Monorepo tree, 8 conventions, claims/shipping modules |
| `database/schema.sql` | **19 custom tables** + enums + indexes + grants; no tax columns anywhere |
| `docs/database-schema.md` | ERD, table rationale, migrations, roles, backup, resolved decisions |
| `docs/threat-model.md` | **11 assets, 9 actors, 26 abuse cases** incl. price tampering, IDOR, fake UPI, misleading claims, fake tax claim |
| `docs/security-checklist.md` | G0 per change, G1–G8 gates, ASVS L2 map, test matrix |
| `docs/product-data-model.md` | Admin-defined variants, custom size pricing, seed plan |
| `docs/claims-policy.md` | Banned terms, price honesty, enforcement points |
| `docs/accounts-and-free-tiers.md` | Verified free tiers, rejected services, signup notes |
| `docs/open-questions.md` | Decisions recorded + remaining pre-launch items |
| `scripts/check-secrets.sh` | Dependency-free credential scan |

Still **no application code, no dependencies, no images, no public endpoints**.

## 3. Checks actually run

| Check | Command | Result |
| --- | --- | --- |
| Secret scan | `./scripts/check-secrets.sh` | **PASS** — `no leaks found` |
| Env files tracked | `git ls-files \| grep .env` | **PASS** — none |
| SQL syntax (libpg_query) | `pglast.parse_sql(database/schema.sql)` | **PASS** — see count below |
| SQL executes on real Postgres | needs Docker/Postgres | **NOT RUN** — first task of Phase 2 |
| Dependency audit / CodeQL / Trivy / axe / Lighthouse | — | **N/A** — no code or images yet |

## 4. Security properties that Phase 2+ must uphold

1. Money is server-computed; the browser sends only `(variant_id, quantity, cm)`.
2. Custom-size price is derived from the per-sq-ft rate and validated cm bounds.
3. Shipping fee comes from `shipping_zone`, recomputed at order creation.
4. `upi_payment.utr` is globally unique — the DB blocks a reused bank reference.
5. `audit_log` is append-only (UPDATE/DELETE revoked from the app role).
6. Guest tracking uses an HMAC token, not the order id or invoice number.
7. `pincode_serviceability` denies by default.
8. Private media never served from the app origin.
9. No tax field, GSTIN or "tax invoice" string may be introduced without a
   deliberate migration.
10. Banned manufacturing terms cannot reach a page, email, PDF, alt text or
    metadata.

## 5. Known risks

| # | Risk | Severity | Status |
| --- | --- | --- | --- |
| 1 | `schema.sql` not yet executed against real PostgreSQL | Medium | Phase 2, step 1 |
| 2 | Zone fees, COD switch/ceiling, payee-name spelling, domain and contact details not final | Low | Defaults documented; editable in dashboard. COD is off at launch (courier delivery), so the ceiling is dormant. |
| 3 | Single free VM = single point of failure | Medium | Accepted; rebuild < 15 min documented |
| 4 | Oracle Always Free ARM reduced to 2 OCPU / 12 GB (June 2026) | Low | Still sufficient for this load |
| 5 | Oracle requires card verification for signup | Low | Free; your decision |
| 6 | Not GST-registered today — crossing the turnover threshold would require registration and tax invoices later | Medium | Legal/business, not code: schema has no tax fields, so registering is a clean migration. **Please confirm with a CA.** |
| 7 | Claims ban is documented but not yet machine-enforced | Low | Copy-lint test lands in Phase 3 (gate G3) |
| 8 | Throwaway Vite scaffold from the MCP smoke test still in repo root | Low | Removed in Phase 2 |

No **High** severity item is open.

## 6. What you must still decide before it costs money

- Domain purchase (~₹700–1,200/yr) — the only paid item.
- Oracle signup with card verification (free, no charge).

Phase 2 needs neither: it is local Docker plus a CI file.

## 7. Sign-off

Phase 1 passes with **0 high, 3 medium, 5 low**. Phase 2 introduces only local
containers and repository tooling, so it cannot expose customer data or money.

**Owner approval:** ☐ approved — start Phase 2  ☐ changes requested
