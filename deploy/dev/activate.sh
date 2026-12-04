#!/usr/bin/env bash
set -euo pipefail
root=/opt/itask-dev
release=$(dirname "$(realpath "$0")")
cd "$release"
dc=(docker compose --env-file "$root/db.env" --env-file images.env)
# Compose fetches missing image digests. Cached images permit offline rollback.
"${dc[@]}" up -d --wait --wait-timeout 120
curl --retry 5 --retry-connrefused -fsS http://127.0.0.1:8080/ -o /dev/null
curl -fsS http://127.0.0.1:8080/api/health | jq -e '.BDOC_Response.Data.Item[0].Database == "connected"'
ln -sfnT "$release" "$root/current"
