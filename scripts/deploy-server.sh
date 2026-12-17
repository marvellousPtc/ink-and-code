#!/usr/bin/env bash
# Run under the same account as PM2. The archive is uploaded outside the live bundle.
set -euo pipefail
archive=${1:?Missing deployment archive}
cd "${PROJECT_PATH:?Missing project path}"
live=$(pwd -P)
[[ "$live" != / && -f "$archive" ]]
command -v pm2 >/dev/null
stage=$(mktemp -d "$live/.release.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
tar -xzf "$archive" -C "$stage"

if [[ -f .env ]]; then
  cp .env "$stage/.env"
else
  (umask 077; printf 'DATABASE_URL=%s\n' "${FALLBACK_DATABASE_URL:?Missing database configuration}" > "$stage/.env")
fi
# Migrate the database in the staged copy of the application's .env.
unset FALLBACK_DATABASE_URL DATABASE_URL

files=(.next public assets content prisma node_modules package.json pnpm-lock.yaml ecosystem.config.js)
if [[ ! -f .env ]]; then files+=(.env); fi

# Do not replace the running application's files until all checks succeed.
(
  cd "$stage"
  pnpm install --prod --frozen-lockfile
  for file in "${files[@]}"; do
    [[ -e "$file" ]] || { echo "Missing release file: $file" >&2; exit 1; }
  done
  pnpm exec prisma generate
  pnpm run db:deploy
  pnpm run db:check-reading
)

previous="$stage/previous"
mkdir "$previous"
running=false
if pm2 describe ink-and-code >/dev/null 2>&1; then running=true; fi

rollback() {
  echo "Release failed. Restoring previous application files." >&2
  for file in "${files[@]}"; do
    if [[ ! -e "$stage/$file" && -e "$file" ]]; then mv -- "$file" "$stage/"; fi
    if [[ -e "$previous/$file" ]]; then mv -- "$previous/$file" ./; fi
  done
  if "$running"; then pm2 reload ecosystem.config.js --update-env; fi
  rm -rf -- "$stage"
}

trap rollback EXIT
for file in "${files[@]}"; do
  if [[ -e "$file" ]]; then mv -- "$file" "$previous/"; fi
  mv -- "$stage/$file" ./
done
if "$running"; then
  pm2 reload ecosystem.config.js --update-env
else
  pm2 start ecosystem.config.js
fi
trap 'rm -rf -- "$stage"' EXIT
pm2 save
echo "部署完成"
