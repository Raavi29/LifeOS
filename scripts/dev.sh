#!/usr/bin/env bash
# Development mode: API with auto-reload on 127.0.0.1:8000 and the Vite dev
# server on http://localhost:5173 (it proxies /api to the API). Ctrl+C stops both.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -x .venv/bin/python ] || [ ! -d frontend/node_modules ]; then
  echo "Dependencies missing. Run scripts/setup.sh first." >&2
  exit 1
fi

.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload &
API_PID=$!
trap 'kill "$API_PID" 2>/dev/null || true' EXIT INT TERM

cd frontend
npm run dev -- --host 127.0.0.1 --port 5173
