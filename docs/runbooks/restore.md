# Restore runbook

A backup is only real once a restore has been tested. Run the restore test
weekly and before every deploy that changes the schema.

## What exists

- `scripts/backup-db.sh` — nightly `pg_dump -Fc`, 14-day retention, fails if the
  file is implausibly small.
- `scripts/restore-test.sh` — restores the newest dump into a throwaway
  database, checks the table count and a real query, then drops it.

## Nightly backup (on the database host)

```bash
DATABASE_URL="$DATABASE_URL_MIGRATOR" BACKUP_DIR=/srv/tkm/backups \
  ./scripts/backup-db.sh
```

Cron:

```
15 2 * * * DATABASE_URL=... BACKUP_DIR=/srv/tkm/backups /srv/tkm/scripts/backup-db.sh >> /var/log/tkm-backup.log 2>&1
```

Store one copy off the machine (R2 bucket, private). A backup on the same disk
as the database is not a backup.

## Restore test

```bash
ADMIN_DATABASE_URL=postgres://postgres:...@127.0.0.1:5432/postgres \
  ./scripts/restore-test.sh
```

## Real restore into a new database

1. Stop writes: put the storefront in maintenance mode (Phase 8 switch).
2. Create an empty database and restore:

   ```bash
   createdb -h HOST -U postgres tkm_new
   pg_restore --dbname=postgres://.../tkm_new --no-owner --no-acl --exit-on-error tkm-YYYYMMDD.dump
   ```

3. Re-apply our grants (they are not in the dump when `--no-acl` is used):

   ```bash
   psql "$NEW_MIGRATOR_URL" -v ON_ERROR_STOP=1 -f database/scripts/grants.sql
   ```

4. Run `pnpm db:verify` against the new database. It must pass before traffic
   moves.
5. Point `DATABASE_URL` at the new database, restart, and check
   `/api/health` plus one order lookup.
6. Keep the old database for 72 hours. Deleting it is a separate, deliberate
   step.

## What is not in this backup

- R2 objects (product images, UPI screenshots). Enable bucket versioning and a
  lifecycle rule; restore is a bucket copy.
- `.env` and secrets. Those live in the secret manager and are never in a dump.
- Redis. It holds cache, rate limits and locks only; an empty Redis is safe.
