#!/usr/bin/env bash
# Rehearse a logical restore with isolated, newly created local databases.
set -euo pipefail
umask 077
export PGHOST=127.0.0.1
unset PGSERVICE PGSERVICEFILE
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
suffix=$(basename "$work" | tr -cd '[:alnum:]' | tr '[:upper:]' '[:lower:]')
source_db=wa_drill_source_$suffix
restore_db=wa_drill_restore_$suffix
owned=()
cleanup() {
  for database in "${owned[@]}"; do dropdb --if-exists "$database"; done
  rm -rf "$work"
}
trap cleanup EXIT
createdb "$source_db"
owned+=("$source_db")
createdb "$restore_db"
owned+=("$restore_db")
for sql in database/schema.sql database/migrations/*.sql tests/recovery/fixture.sql; do
  psql -Xq -v ON_ERROR_STOP=1 -d "$source_db" -f "$sql" >/dev/null
done
snapshot() {
  psql -XqtA -v ON_ERROR_STOP=1 -d "$1" -f tests/recovery/reconcile.sql
}
snapshot "$source_db" > "$work/original"
test -s "$work/original"
pg_dump -Fc --no-acl --no-owner -f "$work/backup.dump" "$source_db"
pg_restore --single-transaction --exit-on-error --no-acl --no-owner -d "$restore_db" "$work/backup.dump"
snapshot "$restore_db" > "$work/restored"
cmp "$work/original" "$work/restored"
echo 'Verified restored order snapshots, reserved stock, payment, product media and disabled expiry policy.'
