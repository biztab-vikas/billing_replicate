#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
  printf '%s\n' 'Install Docker and the Docker Compose plugin first.' >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  printf '%s\n' 'Docker is not running or your user cannot access it.' >&2
  exit 1
fi

env_file=.env.local-docker
if [[ ! -f "$env_file" ]]; then
  if docker volume inspect itask-workstation_pgdata >/dev/null 2>&1; then
    printf '%s\n' "Database volume already exists but $env_file is missing. Restore the original password file." >&2
    exit 1
  fi
  if ! command -v openssl >/dev/null; then
    printf '%s\n' 'Install openssl to generate a local database password.' >&2
    exit 1
  fi
  (set -C; umask 077; printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)" > "$env_file")
fi

compose=(docker compose --env-file "$env_file" -f compose.local.yaml)
"${compose[@]}" up -d --build --wait --wait-timeout 120

# Initialize test accounts only on an empty database; never reset existing roles.
"${compose[@]}" exec -T api python -c '
from sqlalchemy import select, func
from app.database import SessionLocal
from app.models import User
from app.seed import seed_initial_data
with SessionLocal() as db:
    empty = db.scalar(select(func.count()).select_from(User)) == 0
if empty:
    seed_initial_data()
    print("Initialized test users.")
'
printf '\nApp: http://localhost:%s\nAPI health: http://localhost:%s/api/health\n' "${LOCAL_PORT:-8085}" "${LOCAL_PORT:-8085}"
