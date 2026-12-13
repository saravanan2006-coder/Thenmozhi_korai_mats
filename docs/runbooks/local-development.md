# Local development

Everything runs on your machine; nothing here is exposed to the network.

## First run

```bash
git clone <your-repo> thenmozhi && cd thenmozhi
./scripts/bootstrap.sh
```

`bootstrap.sh` checks tools, creates `.env` from `.env.example`, installs git
hooks, starts Postgres + Redis on loopback only, applies the schema and seeds,
and runs the database invariant checks.

## Daily commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Storefront on http://localhost:3000 |
| `pnpm dev:backend` | Medusa API on http://localhost:9000, admin at `/app` |
| `pnpm db:verify` | Apply schema + seeds, assert invariants and grants |
| `pnpm test` | Unit tests (shared rules) |
| `pnpm lint` / `pnpm typecheck` | Static checks |
| `pnpm check:copy` | Fails on production or tax claims in copy |
| `pnpm secrets` | Dependency-free secret scan |
| `pnpm verify` | All of the above, in order |

## First backend start only

```bash
# Migrations need DDL rights, so use the migrator role for this command only.
DATABASE_URL="$DATABASE_URL_MIGRATOR" pnpm --filter @tkm/backend exec medusa db:migrate
# Re-apply grants: Medusa just created dozens of new tables.
psql "$DATABASE_URL_MIGRATOR" -v ON_ERROR_STOP=1 -f database/scripts/grants.sql
pnpm --filter @tkm/backend seed
```

`medusa db:migrate` creates Medusa's own commerce tables. Our schema is separate
and applied by `pnpm db:verify`; the two never share a migration history on
purpose.

The seed writes six demo mats with suggested prices. It refuses to run if the
catalogue already has products. Real prices are entered in the admin.

### Put the publishable key in `.env` (once)

The storefront calls the Store API server-to-server and needs the publishable
key that the seed created:

```bash
KEY=$(psql "$DATABASE_URL_MIGRATOR" -tAc "select token from api_key where type='publishable' limit 1")
sed -i "s|^MEDUSA_PUBLISHABLE_KEY=.*|MEDUSA_PUBLISHABLE_KEY=$KEY|" .env
```

Without it, pages fail closed with "The catalogue is not loading right now" and
the server log says `MEDUSA_PUBLISHABLE_KEY is not set`. This key is publishable,
not a secret, but it still lives only in `.env` (gitignored) so it cannot drift
between environments.

### Custom-size rate (per mat)

The custom-size price is **not one global rate**. Each product carries its own
rate in Medusa's product metadata:

```json
{ "custom_size_rate_paise_per_sqft": 45000 }
```

The value is in **paise per square foot** (45000 = ₹450). The seed writes a demo
rate per mat; replace it in the Medusa admin (product → Metadata) before launch.
If a mat has no rate, the custom-size page offers a quote instead of showing an
invented price. The global `store_setting.custom_size_rate_paise_per_sqft` is
only a fallback/reference value and is not used to price a mat that has no
metadata rate.

### Browser tests

With Postgres, Redis, the backend and the storefront running:

```bash
pnpm test:e2e
```

Playwright reuses the running servers locally and starts its own in CI. It tests
a **production** storefront build, so the CSP and hydration path match
deployment. The first run needs Chromium once:
`pnpm exec playwright install chromium`.

## Ports

| Service | Port | Bound to |
| --- | --- | --- |
| Storefront | 3000 | 127.0.0.1 |
| Medusa | 9000 | 127.0.0.1 |
| Postgres | 55432 | 127.0.0.1 |
| Redis | 56379 | 127.0.0.1 |

Nothing is bound to `0.0.0.0`. If you need to test from a phone on the same
network, use a tunnel, not a port change.

## Podman instead of Docker

```bash
alias docker=podman
podman compose -f infrastructure/docker-compose.dev.yml up -d
```

The compose file uses only features both engines support.

## Resetting the database

```bash
docker compose -f infrastructure/docker-compose.dev.yml down -v
pnpm db:up && pnpm db:verify
```

`-v` deletes the data volume. That is the point; never run it against anything
whose name you did not read twice.
