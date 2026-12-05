#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -f .env.local-docker ]]; then
  printf '%s\n' 'Local configuration is missing. Start the app with ./start-local.sh first.' >&2
  exit 1
fi

docker compose --env-file .env.local-docker -f compose.local.yaml down
printf '%s\n' 'Local services stopped. Database data has been preserved.'
