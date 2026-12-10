#!/usr/bin/env bash
# One-time local setup. Safe to re-run: it never overwrites an existing .env.
set -euo pipefail

cd "$(git rev-parse --show-toplevel 2>/dev/null || echo .)"

echo "==> Checking tools"
for tool in node pnpm docker; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "Missing: $tool"
    [ "$tool" = "docker" ] && echo "  Podman users: alias docker=podman, or run the compose file with podman-compose."
    exit 1
  fi
done
node -e 'const v=process.versions.node.split(".").map(Number); if(v[0]<20||v[0]>=23){console.error("Node 20 or 22 required, found "+process.version);process.exit(1)}'

echo "==> Creating .env from .env.example (not overwriting)"
if [ ! -f .env ]; then
  cp .env.example .env
  echo "    .env created. Replace every CHANGE_ME value before deploying."
fi

echo "==> Installing git hooks"
git config core.hooksPath .githooks
chmod +x .githooks/* 2>/dev/null || true

echo "==> Installing dependencies"
pnpm install

echo "==> Starting Postgres and Redis (loopback only)"
docker compose -f infrastructure/docker-compose.dev.yml up -d

echo "==> Waiting for Postgres"
for _ in $(seq 1 30); do
  if docker compose -f infrastructure/docker-compose.dev.yml exec -T postgres pg_isready -U tkm_migrator -d tkm >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

echo "==> Applying schema, seeds and checking grants"
set -a
# shellcheck disable=SC1091
. ./.env
set +a
pnpm db:verify

cat <<'EOF'

Ready.

  pnpm dev            storefront  http://localhost:3000
  pnpm dev:backend    Medusa API  http://localhost:9000  (admin at /app)

First backend start only:
  pnpm --filter @tkm/backend exec medusa db:migrate
  pnpm --filter @tkm/backend seed

Never commit .env. See docs/runbooks/local-development.md.
EOF
