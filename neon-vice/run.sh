#!/usr/bin/env bash
# One-command launcher for NEON VICE
set -e
cd "$(dirname "$0")"
[ -d node_modules ] || npm install --no-audit --no-fund
exec npx vite --host 0.0.0.0 --port 5173
