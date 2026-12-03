#!/bin/bash
# Managed file. Edit it in sirloinbh/project-standards scripts/migration-seeded-check.sh (#1341).
# Applies the migrations to a scratch database that has rows: every file except the newest on an empty database, then database/seed.sql
# (rows written for the schema before the newest file), then the newest file. A newest file that only works on an empty table fails here.
# It only warns (exit 0), and it skips quietly when the app has no database/seed.sql or fewer than two migrations.
# DATABASE_URL points at the CI database (postgres://user:pass@host:port/name, no query string); the scratch database is dropped at the end.
set -uo pipefail
shopt -s nullglob
files=(database/migrations/*.sql)
if [ ! -f database/seed.sql ] || [ "${#files[@]}" -lt 2 ]; then
  echo "migration seeded check: no database/seed.sql or fewer than two migrations, skipped"
  exit 0
fi
scratch="seeded_check_$$"
scratch_url="${DATABASE_URL%/*}/$scratch"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -c "CREATE DATABASE $scratch" || { echo "::warning title=Migration seeded check::could not create the scratch database"; exit 0; }
apply() { psql "$scratch_url" -v ON_ERROR_STOP=1 -q -f "$1" > /dev/null; }
status=ok
last="${files[${#files[@]}-1]}"
for f in "${files[@]:0:${#files[@]}-1}"; do apply "$f" || { status="could not apply $f on an empty database"; break; }; done
[ "$status" = ok ] && { apply database/seed.sql || status="could not load database/seed.sql after the earlier migrations"; }
[ "$status" = ok ] && { apply "$last" || status="$last fails on a database that has rows"; }
psql "$DATABASE_URL" -q -c "DROP DATABASE IF EXISTS $scratch" > /dev/null
if [ "$status" = ok ]; then
  echo "migration seeded check: $last applied on a database with rows"
else
  echo "::warning file=$last,title=Migration seeded check::$status. Check the statement against a table that already has rows (docs/conventions/database.md section 9)"
fi
exit 0
