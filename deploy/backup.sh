#!/usr/bin/env bash
# Nightly backup of the HealthXP database and uploaded files (patient data: keep the copies private).
# Settings come from /etc/healthxp/backup.env (see DEPLOY.md). Run from cron or a systemd timer.
set -euo pipefail

. "${BACKUP_ENV:-/etc/healthxp/backup.env}"
: "${DATABASE_URL:?}" "${UPLOADS_DIR:?}" "${BACKUP_DIR:?}"
KEEP_DAYS="${KEEP_DAYS:-14}"

stamp=$(date +%Y%m%d-%H%M%S)
mkdir -p "$BACKUP_DIR"
umask 077
db="$BACKUP_DIR/db-$stamp.dump"
files="$BACKUP_DIR/uploads-$stamp.tgz"

pg_dump --format=custom --no-owner --file="$db" "$DATABASE_URL"
pg_restore --list "$db" > /dev/null            # the dump must be readable, or the backup is not a backup
tar -czf "$files" -C "$UPLOADS_DIR" .

# optional: encrypt before the copies leave this machine (keep the passphrase somewhere other than the server)
if [ -n "${BACKUP_PASSPHRASE_FILE:-}" ]; then
  for f in "$db" "$files"; do
    gpg --batch --yes --pinentry-mode loopback --passphrase-file "$BACKUP_PASSPHRASE_FILE" --symmetric --cipher-algo AES256 -o "$f.gpg" "$f"
    rm "$f"
  done
  db="$db.gpg"; files="$files.gpg"
fi

# optional: a copy on another machine (rclone remote, e.g. S3, Backblaze, another VPS)
if [ -n "${RCLONE_REMOTE:-}" ]; then
  rclone copy "$db" "$RCLONE_REMOTE"
  rclone copy "$files" "$RCLONE_REMOTE"
fi

find "$BACKUP_DIR" -type f \( -name 'db-*' -o -name 'uploads-*' \) -mtime +"$KEEP_DAYS" -delete
echo "backup ok: $db $files"
