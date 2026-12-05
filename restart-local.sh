#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

./stop-local.sh
exec ./start-local.sh
