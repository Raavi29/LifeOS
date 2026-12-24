#!/usr/bin/env bash
# Runs every quality gate from AGENTS.md: backend tests, frontend tests, build and lint,
# and whitespace checks on the working tree.
set -euo pipefail
cd "$(dirname "$0")/.."

.venv/bin/python -m pytest backend/tests -q
(cd frontend && npm test && npm run build && npm run lint)
git diff --check
echo "All checks passed."
