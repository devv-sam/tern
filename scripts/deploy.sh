#!/usr/bin/env bash
# Ships an existing install: build, apply new migrations, deploy. Reads optional settings from .env.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -f .env ]; then set -a; . ./.env; set +a; fi

pnpm build
cd packages/worker
npx wrangler d1 migrations apply DB --remote
npx wrangler deploy --var "BASE_PATH:${BASE_PATH:-}"
