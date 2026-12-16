#!/usr/bin/env bash
# Everyday mode: build the dashboard once, then serve the dashboard and API
# from a single process at http://127.0.0.1:8000. Local machine only.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -x .venv/bin/python ] || [ ! -d frontend/node_modules ]; then
  echo "Dependencies missing. Run scripts/setup.sh first." >&2
  exit 1
fi

(cd frontend && npm run build)
echo "LIFEOS running at http://127.0.0.1:8000"
exec .venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
