#!/usr/bin/env bash
set -euo pipefail

cd /workspaces/new-todo-app 2>/dev/null || cd "$(dirname "$0")/.."

if [[ ! -f package.json ]]; then
  echo "package.json not found; skip wrangler install."
  exit 0
fi

npm install
npx wrangler types
npx wrangler --version
