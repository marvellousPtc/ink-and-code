#!/usr/bin/env bash
# A private PostgreSQL cluster, even if the caller has production credentials.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d /tmp/ink-migrations.XXXXXXXX)
cleanup() {
  if [[ -f "$tmp/data/postmaster.pid" ]]; then
    pg_ctl -D "$tmp/data" -m fast -w stop >/dev/null
  fi
  rm -rf -- "$tmp"
}
trap cleanup EXIT
cp -R prisma package.json "$tmp/"
ln -s "$PWD/node_modules" "$tmp/node_modules"
cd "$tmp"
export PGHOST="$tmp" PGPORT=57431 PGUSER=ink_test PGDATABASE=postgres
unset PGSERVICE PGSERVICEFILE PGHOSTADDR PGOPTIONS
export DATABASE_URL="postgresql://ink_test@localhost:$PGPORT/postgres?host=$tmp"
initdb -D data -U "$PGUSER" --no-locale -E UTF8 --auth-local=trust --auth-host=reject >/dev/null
pg_ctl -D data -l "$tmp/log" -o "-h '' -k $tmp -p $PGPORT" -w start >/dev/null
sql() { psql -X -qAt -v ON_ERROR_STOP=1 "$@"; }
deploy() { pnpm run db:deploy; }
reject_deploy() {
  if deploy >deploy.log 2>&1 || ! grep -q "$1" deploy.log; then
    cat deploy.log >&2
    echo "Expected deployment rejection: $1" >&2
    exit 1
  fi
  echo "PASS rejected $1"
}

# An empty install must match the models. This catches schema-only changes.
deploy
pnpm exec prisma migrate diff --from-schema-datasource prisma/schema.prisma \
  --to-schema-datamodel prisma/schema.prisma --exit-code

use_database() {
  createdb "$1"
  export PGDATABASE="$1" DATABASE_URL="postgresql://ink_test@localhost:$PGPORT/$1?host=$tmp"
}
use_database incomplete
sql -c 'CREATE TABLE books (id text PRIMARY KEY)'
reject_deploy 'users'
[[ -z $(sql -c "SELECT to_regclass('_prisma_migrations')") ]]

# Both the pre-reading database and the manually repaired production layout
# predate Prisma Migrate. Keep rows and foreign keys in unrelated tables.
for db in legacy repaired; do
  use_database "$db"
  sql -f prisma/migrations/20261210000000_baseline/migration.sql
  if [[ $db == repaired ]]; then
    sql -f prisma/migrations/20261217000000_reading/migration.sql
    sql -c "INSERT INTO together_readings (id,host_hash,wishes,expires_at) VALUES ('existing','host',4095,now())"
  fi
  sql <<'SQL'
CREATE TABLE chat_sessions (id text PRIMARY KEY);
CREATE TABLE chat_messages (id text PRIMARY KEY, session_id text REFERENCES chat_sessions(id));
CREATE TABLE chat_long_memories (id text PRIMARY KEY);
CREATE TABLE chat_mcp_servers (id text PRIMARY KEY);
CREATE TABLE chat_custom_personas (id text PRIMARY KEY);
INSERT INTO chat_sessions VALUES ('saved');
INSERT INTO chat_messages VALUES ('message', 'saved');
INSERT INTO chat_long_memories VALUES ('remember');
SQL
  deploy
  pnpm run db:check-reading
  history=$(sql -c 'SELECT id FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY id')
  [[ -n $history ]]
  deploy
  [[ $history == "$(sql -c 'SELECT id FROM _prisma_migrations ORDER BY id')" ]]
  [[ $(sql -c "SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'chat_%'") == 5 ]]
  [[ $(sql -c "SELECT m.id,s.id,l.id FROM chat_messages m JOIN chat_sessions s ON s.id=m.session_id CROSS JOIN chat_long_memories l") == 'message|saved|remember' ]]
  if [[ $db == repaired ]]; then
    [[ $(sql -c "SELECT wishes FROM together_readings WHERE id='existing'") == 4095 ]]
  fi
done

# Fail before migrating if history is inconsistent or SQL targets shared data.
baseline=prisma/migrations/20261210000000_baseline/migration.sql
cp "$baseline" original.sql
echo '-- changed' >> "$baseline"
reject_deploy 'migration history'
mv original.sql "$baseline"
probe=prisma/migrations/99999999999999_failure
mkdir "$probe"
echo 'DELETE FROM "chat_messages";' > "$probe/migration.sql"
reject_deploy 'protected chat table'
[[ $(sql -c 'SELECT id FROM chat_messages') == message ]]

# A failing migration must roll back its DDL and fail the next retry as well.
echo 'BEGIN; CREATE TABLE must_rollback(id int); SELECT 1/0; COMMIT;' > "$probe/migration.sql"
reject_deploy 'Applying migration .*99999999999999_failure'
[[ -z $(sql -c "SELECT to_regclass('must_rollback')") ]]
[[ $(sql -c "SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NULL") == 1 ]]
reject_deploy 'P3009'
echo "PASS PostgreSQL migration checks"
