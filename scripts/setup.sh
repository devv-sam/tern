#!/usr/bin/env bash
# First-time setup for a new install. Run `npx wrangler login` first. Safe to re-run.
set -euo pipefail
cd "$(dirname "$0")/../packages/worker"

pnpm -C ../.. install
pnpm -C ../.. build
# The first deploy creates the D1 database and binds it by name, so it has to come before migrations.
npx wrangler deploy
npx wrangler d1 migrations apply DB --remote

echo
echo "Choose the dashboard password."
npx wrangler secret put DASHBOARD_PASSWORD
echo
echo 'Sites to track, as JSON: site key -> allowed origins, e.g. {"blog":["https://example.com"]}'
npx wrangler secret put SITES
