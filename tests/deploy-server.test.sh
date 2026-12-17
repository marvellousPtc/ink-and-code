#!/usr/bin/env bash
set -euo pipefail

deploy=$(cd "$(dirname "$0")/.." && pwd)/scripts/deploy-server.sh
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
tmp=$PWD
mkdir bin

# Only the external commands are simulated. The deployment moves real files.
cat > bin/pnpm <<'STUB'
#!/bin/bash
set -eu
case "$*" in
  install*) mkdir node_modules ;;
  "exec prisma generate") ;;
  "run db:deploy"|"run db:check-reading")
    echo "$2" >> "$LOG"
    [[ $(cat "$PROJECT_PATH/.next/version") == old && "$2" != "$FAIL_AT" ]] ;;
  *) echo "Unexpected pnpm command: $*" >&2; exit 64 ;;
esac
STUB
cat > bin/pm2 <<'STUB'
#!/bin/bash
set -eu
case "$1" in
  describe|save) ;;
  start|reload) echo "$1 $(cat "$PROJECT_PATH/.next/version")" >> "$LOG" ;;
  *) exit 64 ;;
esac
STUB
chmod +x bin/pnpm bin/pm2

for version in old new; do
  for dir in .next public assets content prisma; do
    mkdir -p "$version/$dir"
    echo "$version" > "$version/$dir/version"
  done
  for file in package.json pnpm-lock.yaml ecosystem.config.js; do
    echo "$version" > "$version/$file"
  done
done
tar -czf bundle.tar.gz -C new .
mkdir old/node_modules new/node_modules
touch old/node_modules/old-dependency
for version in old new; do
  echo 'DATABASE_URL=disabled' > "$version/.env"
done

check_release() {
  local scenario=$1 expected=$2 status=0
  cp -R old "$scenario"
  : > calls
  env -i PATH="$tmp/bin:/usr/bin:/bin" HOME="$tmp" PROJECT_PATH="$tmp/$scenario" \
    LOG="$tmp/calls" FAIL_AT="$scenario" /bin/bash "$deploy" "$tmp/bundle.tar.gz" || status=$?
  printf '%s\n' "${@:3}" | diff -u - calls
  if [[ $expected == old ]]; then [[ $status != 0 ]]; else [[ $status == 0 ]]; fi
  # Includes .env and any leaked .release.* staging directories.
  diff -ru "$expected" "$scenario"
  echo "PASS $scenario"
}

check_release db:deploy old db:deploy
check_release db:check-reading old db:deploy db:check-reading
check_release success new db:deploy db:check-reading 'reload new'
