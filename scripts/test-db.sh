#!/usr/bin/env bash
# Kjører supabase/schema.sql og databasetestene i en tom database.
# Bruker PGHOST, PGPORT, PGUSER og PGPASSWORD. Standard er postgres/postgres på localhost.
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/.."

export PGHOST="${PGHOST:-localhost}"
export PGPORT="${PGPORT:-5432}"
export PGUSER="${PGUSER:-postgres}"
export PGPASSWORD="${PGPASSWORD:-postgres}"
export PGOPTIONS="--client-min-messages=warning"
db="fugl_test"

psql -d postgres -v ON_ERROR_STOP=1 -q -c "drop database if exists $db" -c "create database $db"

run() {
  echo "· $1"
  psql -d "$db" -v ON_ERROR_STOP=1 -q -X -o /dev/null -f "$1"
}

run supabase/test/supabase.sql
run supabase/schema.sql
echo "  (en gang til, fordi filen skal kunne kjøres på nytt)"
run supabase/schema.sql

for file in supabase/test/[0-9]*.sql; do
  case "$file" in
    *etter-ny-kjoring*) continue ;;
  esac
  run "$file"
done

# To telefoner samtidig (FUGL-02). Den første filen holder en lås i tre sekunder. Den andre starter
# når låsen er tatt, må vente på den, og skal se at uken er endret. Bruker familien fra 13-tilbakesending.sql.
together() {
  echo "· $1 og $2 samtidig"
  psql -d "$db" -v ON_ERROR_STOP=1 -q -X -o /dev/null -f "$1" &
  local first=$!
  sleep 1
  psql -d "$db" -v ON_ERROR_STOP=1 -q -X -o /dev/null -f "$2"
  wait "$first"
}
run supabase/test/samtidig/oppsett.sql
together supabase/test/samtidig/1-eldre-app-sender-tilbake.sql supabase/test/samtidig/1-godkjenner.sql
together supabase/test/samtidig/2-godkjenner.sql supabase/test/samtidig/2-sender-tilbake.sql
run supabase/test/samtidig/sjekk.sql

echo "  (schema.sql på nytt etter at det finnes data)"
run supabase/schema.sql
for file in supabase/test/*etter-ny-kjoring*.sql; do
  run "$file"
done

psql -d postgres -q -c "drop database if exists $db"

# Oppgradering fra 1.0.12, da det bare fantes ett barn. Gamle data skal flyttes, ikke mistes.
db="fugl_migrering"
echo "Migrering fra 1.0.12"
psql -d postgres -v ON_ERROR_STOP=1 -q -c "drop database if exists $db" -c "create database $db"
run supabase/test/supabase.sql
run supabase/test/fixtures/schema-1.0.12.sql
run supabase/test/migrering/01-gammel.sql
run supabase/schema.sql
run supabase/test/migrering/02-sjekk.sql
echo "  (schema.sql på nytt etter migreringen)"
run supabase/schema.sql
run supabase/test/migrering/02-sjekk.sql
psql -d postgres -q -c "drop database if exists $db"

echo "Alle databasetestene gikk gjennom."
