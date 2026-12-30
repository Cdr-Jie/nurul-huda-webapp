#!/usr/bin/env bash
set -euo pipefail
umask 077

# libpq reads the PG* settings directly. Never put a connection string in argv.
: "${PGHOST:?}" "${PGDATABASE:?}" "${PGUSER:?}" "${PGPASSWORD:?}" "${BACKUP_PASSPHRASE:?}"
output=${1:?Specify a new .gpg archive path}
[[ $output == *.gpg && ! -e $output ]]
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
pg_dump --no-password --schema=public --format=custom --file="$work/app.dump"
pg_restore --list "$work/app.dump" > "$work/manifest"
grep -q ' TABLE DATA public events ' "$work/manifest"
grep -q ' TABLE DATA public user ' "$work/manifest"
printf '%s\n' "$BACKUP_PASSPHRASE" | gpg --batch --pinentry-mode loopback \
  --passphrase-fd 0 --symmetric --cipher-algo AES256 --output "$work/archive.gpg" "$work/app.dump"
test -s "$work/archive.gpg"
mv "$work/archive.gpg" "$output"
