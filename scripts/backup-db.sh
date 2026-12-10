#!/usr/bin/env bash
# Nightly logical backup. Run from cron on the database host:
#   15 2 * * * /srv/tkm/scripts/backup-db.sh >> /var/log/tkm-backup.log 2>&1
#
# Keeps 14 daily files. A backup you have never restored is not a backup:
# scripts/restore-test.sh proves this file works, weekly.
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL must be set (use the read-only or migrator role)}"
BACKUP_DIR="${BACKUP_DIR:-/srv/tkm/backups}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="${BACKUP_DIR}/tkm-${STAMP}.dump"

mkdir -p "$BACKUP_DIR"

# -Fc = custom format, compressed, restorable table-by-table with pg_restore.
# --no-owner keeps the dump portable between machines.
pg_dump "$DATABASE_URL" --format=custom --no-owner --no-acl --file="$FILE"

# Fail loudly if the file is suspiciously small (an empty/failed dump).
SIZE=$(stat -c%s "$FILE")
if [ "$SIZE" -lt 100000 ]; then
  echo "Backup looks too small (${SIZE} bytes): $FILE" >&2
  exit 1
fi

# Retention: 14 days.
find "$BACKUP_DIR" -name 'tkm-*.dump' -type f -mtime +14 -delete

echo "Backup written: $FILE (${SIZE} bytes)"
