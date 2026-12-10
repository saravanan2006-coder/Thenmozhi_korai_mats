#!/usr/bin/env bash
# Restore the newest backup into a throwaway database and prove it works.
# This is the check that turns "we have backups" into "we can recover".
#
# Prerequisites: a PostgreSQL server reachable with admin rights.
#   ADMIN_DATABASE_URL=postgres://postgres:...@127.0.0.1:5432/postgres \
#   BACKUP_FILE=/srv/tkm/backups/tkm-....dump \
#   ./scripts/restore-test.sh
set -euo pipefail

: "${ADMIN_DATABASE_URL:?admin connection string required}"
BACKUP_DIR="${BACKUP_DIR:-/srv/tkm/backups}"
FILE="${BACKUP_FILE:-$(ls -t "${BACKUP_DIR}"/tkm-*.dump 2>/dev/null | head -1)}"
[ -n "$FILE" ] && [ -f "$FILE" ] || { echo "No backup file found" >&2; exit 1; }

TEST_DB="tkm_restore_test_$(date -u +%s)"

cleanup() {
  psql "$ADMIN_DATABASE_URL" -v ON_ERROR_STOP=1 -c "drop database if exists ${TEST_DB}" >/dev/null
}
trap cleanup EXIT

psql "$ADMIN_DATABASE_URL" -v ON_ERROR_STOP=1 -c "create database ${TEST_DB}" >/dev/null
TEST_URL="${ADMIN_DATABASE_URL%/*}/${TEST_DB}"

pg_restore --dbname="$TEST_URL" --no-owner --no-acl --exit-on-error "$FILE"

# A restore that produces an empty database is a failed restore.
TABLES=$(psql "$TEST_URL" -tAc "select count(*) from information_schema.tables where table_schema='public'")
[ "$TABLES" -ge 20 ] || { echo "Only ${TABLES} tables restored" >&2; exit 1; }

psql "$TEST_URL" -v ON_ERROR_STOP=1 -c "select count(*) as settings from store_setting" >/dev/null

echo "Restore test passed: $FILE -> $TEST_DB (${TABLES} tables)"
