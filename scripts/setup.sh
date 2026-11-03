#!/usr/bin/env bash
# First-time setup for a new install. Run `npx wrangler login` first. Safe to re-run. Reads optional settings from .env.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -f .env ]; then set -a; . ./.env; set +a; fi

pnpm install
pnpm build
cd packages/worker
# The first deploy creates the D1 database and binds it by name, so it has to come before migrations.
npx wrangler deploy --var "BASE_PATH:${BASE_PATH:-}"
npx wrangler d1 migrations apply DB --remote

echo
echo "Choose the dashboard password."
npx wrangler secret put DASHBOARD_PASSWORD
echo
echo 'Sites to track, as JSON: site key -> allowed origins, e.g. {"blog":["https://example.com"]}'
npx wrangler secret put SITES
