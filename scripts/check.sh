#!/usr/bin/env bash
# Runs every quality gate from AGENTS.md: backend tests, frontend build and lint,
# and whitespace checks on the working tree.
set -euo pipefail
cd "$(dirname "$0")/.."

.venv/bin/python -m pytest backend/tests -q
(cd frontend && npm run build && npm run lint)
git diff --check
echo "All checks passed."
