# Phase 2 — Security gate

**Scope delivered:** monorepo, local development stack, real schema execution,
six-product demo seed, CI and supply-chain security from day one.

**Status:** awaiting your approval. Nothing is deployed; no secret is committed.

## 1. What is now runnable

| Command | Verified here | What it proves |
| --- | --- | --- |
| `pnpm install` | yes | workspace resolves, lockfile written |
| `pnpm lint` | yes | ESLint flat config across apps and packages |
| `pnpm typecheck` | yes | strict TypeScript in shared, storefront, backend |
| `pnpm test` | yes | money, shipping, custom-size, copy and schema unit tests |
| `pnpm check:copy` | yes | banned manufacturing/tax wording fails the build |
| `pnpm db:verify` | yes | schema + seeds on real PostgreSQL 16, then grants and invariants |
| `pnpm --filter @tkm/backend exec medusa db:migrate` | yes | Medusa's own commerce tables |
| `pnpm --filter @tkm/backend seed` | yes | six demo mats, variants and specs |
| `pnpm build` | yes | storefront (Next.js) and backend (Medusa admin + server) |

Every row above is checked on the machine that produced this phase, against a
real PostgreSQL 16 container — not a mock. The exact outcomes are recorded in
§5 with the command output that matters.

## 2. Security work added in this phase

- **Two database roles.** `tkm_migrator` owns the schema; `tkm_app` has DML only.
  `pnpm db:verify` asserts that the app role cannot `UPDATE audit_log` and
  cannot run `ALTER TABLE`.
- **Append-only audit log.** `INSERT`/`SELECT` granted; `UPDATE`/`DELETE`
  revoked in both `schema.sql` and `database/scripts/grants.sql`.
- **Secrets.** `.env` is ignored; `.env.example` carries only documented local
  placeholders. `scripts/check-secrets.sh` runs locally and in CI; gitleaks
  runs on every push and PR with full history.
- **Supply chain.** Exact versions, committed lockfile, `pnpm audit` at high,
  Dependabot groups, CodeQL with `build-mode: none`, Trivy filesystem scan,
  dependency-review on PRs. No install script is auto-trusted beyond the
  lockfile.
- **Demo-data guard.** The seed refuses to run when products exist, so it can
  never duplicate a live catalogue or reset stock history.
- **CORS.** Medusa only accepts the storefront and admin origins; no `*`.
- **Headers.** `nosniff`, `DENY` framing, strict referrer policy, HSTS,
  Permissions-Policy and a per-request correlation id. CSP is deliberately
  deferred to Phase 3, where nonces can be added with the page inventory.
- **No tax, no claims.** Copy guard runs in pre-commit and CI; the schema has a
  test that fails if any tax-ish column appears.

## 3. Deliberate limitations (not security holes)

| Limitation | Why it is safe for now | Fixed in |
| --- | --- | --- |
| No rate limiting yet | no public write endpoints exist | Phase 4 |
| No CSRF middleware yet | no state-changing browser routes yet | Phase 4 |
| No CSP yet | needs per-request nonce and full page inventory | Phase 3 |
| Shipping option in Medusa is ₹0 | the real zone fee is computed server-side in the custom checkout | Phase 4 |
| Admin UI uses Medusa's default auth | MFA, role separation and host restriction are Phase 6 | Phase 6 |
| Images are placeholders | no misleading stock photos; uploads need R2 | Phase 3 |

## 4. Risks carried into Phase 3

| Severity | Risk | Mitigation |
| --- | --- | --- |
| Medium | CI workflows have not run on GitHub yet (no remote) | push to a public repo, confirm the four jobs pass, then enable branch protection |
| Medium | Medusa admin is on the public backend origin | restrict to admin host + IP allowlist + MFA in Phase 6 |
| Low | Demo prices are suggestions | seed refuses to run twice; launch checklist blocks demo prices |
| Low | Docker is unavailable on this machine; verification used Podman | compose file is engine-neutral; CI uses GitHub's Postgres service |

## 5. Verification evidence

Recorded from this delivery:

- `database/schema.sql` applied to PostgreSQL 16 (`postgres:16-alpine`) twice: **OK** (idempotent)
- all four seed files applied twice (idempotency): **OK**
- `pnpm db:verify` → **PASS: 11 passed, 0 failed**, including:
  - 19/19 custom tables present
  - no tax columns in our tables
  - mapped pincode resolves; unmapped pincode is refused
  - invoice CHECK rejects `10000 + 4900 ≠ 10000`
  - duplicate UTR → SQLSTATE `23505`
  - verified UPI row without verifier/timestamp → `23514`
  - `tkm_app` read of `store_setting`: **13 rows**
  - `tkm_app` `UPDATE audit_log` → `ERROR: permission denied for table audit_log`
  - `tkm_app` `ALTER TABLE store_setting` → `ERROR: must be owner of table store_setting`
- `pnpm test` → **57 passed** across money, shipping, custom-size, claims and schemas
- `pnpm check:copy` → **clean**
- `pnpm secrets` → **no leaks found**
- `pnpm lint` → **clean**; `pnpm typecheck` → **clean** (three packages)
- `medusa db:migrate` → **completed** on PostgreSQL 16
- `pnpm --filter @tkm/backend seed` → **6 products, 30 variants, 30 variant specs, region India**
- re-running the seed → **"Catalogue already contains products — seed skipped."**
- store API `GET /store/products` with the publishable key → **6 published products** with variants
- prices table → **31 INR price rows, ₹0 (delivery placeholder) to ₹3,499**
- storefront production build + server → **200 OK**, all security headers present, `/api/health` returns `{"status":"ok"}`
- `medusa build` → **backend and admin UI built successfully**

## 6. Sign-off

| Item | Owner | Date |
| --- | --- | --- |
| Phase 2 accepted, proceed to Phase 3 (design system) | | |
| Demo prices understood as placeholders | | |
| Admin host restriction accepted as a Phase 6 item | | |

**Do not start Phase 3 until this table is signed.** Phase 3 changes every
customer-visible page; changing the visual system after that is rework.
