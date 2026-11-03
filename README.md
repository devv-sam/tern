# Tern

Minimal, self-hostable web analytics on Cloudflare: one Worker plus one D1 database per install.
(Tern is a working codename.)

## Packages

| Path | What it is |
| --- | --- |
| `packages/tracker` | Tiny vanilla tracker script, built to `dashboard/public/s.js` |
| `packages/dashboard` | Next.js + Tailwind dashboard, statically exported to `out/` |
| `packages/worker` | Cloudflare Worker: `POST /collect` plus serving the dashboard and `s.js` |
| `packages/common` | Shared TypeScript types and constants |

## Local dev

Requires Node 20+ and pnpm. No Cloudflare account is needed for local dev.

```bash
pnpm install
pnpm dev        # builds tracker + dashboard, runs wrangler dev on http://localhost:8787
pnpm dev:ui     # next dev, for fast dashboard UI iteration
```

```bash
curl -X POST localhost:8787/collect -d '{"type":"pageview","path":"/"}'   # 204, logged in the wrangler terminal
```

Local secrets go in `packages/worker/.dev.vars` (copy `.dev.vars.example`).

## Renaming

The codename appears in exactly three places:

1. `package.json` → `name`
2. `packages/worker/wrangler.jsonc` → `name` and `database_name`
3. `packages/common/src/index.ts` → `APP_NAME`

## License

MIT
