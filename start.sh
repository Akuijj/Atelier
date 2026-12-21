#!/usr/bin/env bash
set -euo pipefail

PORT="${1:-8080}"
cd "$(dirname "$0")"

# Stop any older server.py process (including Ctrl+Z suspended 'T' state processes)
OLD_PIDS="$(pgrep -f "server\.py( ${PORT})?$" || true)"
if [ -n "$OLD_PIDS" ]; then
  echo "Stopping existing server.py on port ${PORT} (PID: ${OLD_PIDS})..."
  kill -TERM $OLD_PIDS 2>/dev/null || true
  sleep 0.4
  # Suspended (Ctrl+Z) processes ignore SIGTERM — force-kill any survivors
  for pid in $OLD_PIDS; do
    if kill -0 "$pid" 2>/dev/null; then
      kill -9 "$pid" 2>/dev/null || true
    fi
  done
  sleep 0.3
fi

# Start PostgreSQL cleanly WITHOUT wiping volumes (never -v)
docker compose up -d --wait

exec .venv/bin/python server.py "$PORT"
