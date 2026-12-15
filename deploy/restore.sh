#!/usr/bin/env bash
# Restore a backup into an EMPTY database. Usage: restore.sh <db-dump> <uploads-tgz> <empty-database-url> <uploads-dir>
# Decrypt .gpg files first (gpg -d file.gpg > file). Try this on a spare machine every few months.
set -euo pipefail
dump=$1 uploads=$2 url=$3 target=$4
admin="${url%/*}/postgres"
# the app's row-level-security role is not part of a dump
psql "$admin" -v ON_ERROR_STOP=1 -c "DO \$\$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='hxp_tenant') THEN CREATE ROLE hxp_tenant NOLOGIN; END IF; END \$\$"
pg_restore --no-owner --exit-on-error --dbname="$url" "$dump"
mkdir -p "$target" && tar -xzf "$uploads" -C "$target"
echo "restored. Start the backend once: it re-applies the hospital isolation rules."
