#!/usr/bin/env bash
# Fail if anything that looks like a credential is about to be committed.
# Phase 2 replaces this with gitleaks in CI + a pre-commit hook; this works today
# with no dependencies, which is the point.
set -euo pipefail

cd "$(git rev-parse --show-toplevel 2>/dev/null || echo .)"

# Patterns that should never appear in tracked files.
PATTERNS='(-----BEGIN [A-Z ]*PRIVATE KEY-----)|(sk_live_[0-9a-zA-Z]{10,})|(AKIA[0-9A-Z]{16})|(gh[pousr]_[0-9A-Za-z]{20,})|(xox[baprs]-[0-9A-Za-z-]{10,})|(postgres(ql)?://[^[:space:]]+:[^[:space:]@]+@)|(eyJhbGciOi[0-9A-Za-z_-]{10,})'

# Files that legitimately contain the words above (docs explaining patterns).
EXCLUDES='--exclude-dir=.git --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=dist --exclude=check-secrets.sh --exclude=package-lock.json --exclude=pnpm-lock.yaml'

hits=$(grep -rInE $EXCLUDES "$PATTERNS" . || true)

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
