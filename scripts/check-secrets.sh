#!/usr/bin/env bash
# Fail if anything that looks like a credential is about to be committed.
# gitleaks runs in CI with the same intent; this works with no dependencies,
# which is the point: it runs in the pre-commit hook on every machine.
set -euo pipefail

cd "$(git rev-parse --show-toplevel 2>/dev/null || echo .)"

# Patterns that should never appear in tracked files.
PATTERNS='(-----BEGIN [A-Z ]*PRIVATE KEY-----)|(sk_live_[0-9a-zA-Z]{10,})|(AKIA[0-9A-Z]{16})|(gh[pousr]_[0-9A-Za-z]{20,})|(xox[baprs]-[0-9A-Za-z-]{10,})|(postgres(ql)?://[^[:space:]]+:[^[:space:]@]+@)|(eyJhbGciOi[0-9A-Za-z_-]{10,})'

# .env files are never tracked; .env.example holds documented placeholders.
EXCLUDES='--exclude-dir=.git --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.medusa --exclude-dir=dist --exclude=check-secrets.sh --exclude=.env --exclude=.env.* --exclude=.gitleaks.toml --exclude=package-lock.json --exclude=pnpm-lock.yaml'

hits=$(grep -rInE $EXCLUDES "$PATTERNS" . 2>/dev/null || true)

# Local development credentials are documented on purpose. They must never be
# valid anywhere except a throwaway container on loopback.
DEV_ALLOWLIST='tkm_app_dev|tkm_migrator_dev|devpass_local_only|postgres://[^:]+:\.\.\.@|127\.0\.0\.1|localhost'
hits=$(printf '%s\n' "$hits" | grep -vE "$DEV_ALLOWLIST" || true)
hits=$(printf '%s\n' "$hits" | sed '/^$/d')

# Environment files must never be tracked at all.
tracked_env=$(git ls-files | grep -E '(^|/)\.env($|\.)' | grep -v '\.env\.example$' || true)

if [ -n "$hits" ] || [ -n "$tracked_env" ]; then
  echo "SECRET CHECK FAILED"
  [ -n "$hits" ] && printf '%s\n' "$hits"
  if [ -n "$tracked_env" ]; then
    echo "Tracked environment files:"
    printf '%s\n' "$tracked_env"
  fi
  exit 1
fi

echo "no leaks found"
