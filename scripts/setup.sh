#!/usr/bin/env bash
# One-time (and repeatable) setup for Linux and macOS.
# Creates .venv, installs backend requirements, and installs frontend packages
# from the lockfile. Does not touch data/ or any existing database.
set -euo pipefail
cd "$(dirname "$0")/.."

PYTHON="${PYTHON:-python3}"
if [ ! -x .venv/bin/python ]; then
  echo "Creating virtual environment in .venv"
  "$PYTHON" -m venv .venv
fi
echo "Installing backend requirements"
.venv/bin/python -m pip install --upgrade pip >/dev/null
.venv/bin/python -m pip install -r backend/requirements.txt

echo "Installing frontend packages"
(cd frontend && npm ci)

echo "Setup complete. Start the app with: scripts/dev.sh"
