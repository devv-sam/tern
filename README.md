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

## Deploy your own

You need a free Cloudflare account, Node 20+ and pnpm.

```bash
npx wrangler login
pnpm run setup
```

`setup` builds everything, deploys the Worker (the first deploy creates the D1 database), applies the migrations, then asks for two secrets: the dashboard password and `SITES` (see [Config](#config)). It prints the Worker's URL, such as `https://tern.<your-subdomain>.workers.dev`; the dashboard is at its root.

To ship later changes, which applies any new migrations first:

```bash
pnpm run deploy
```

Use `pnpm run …` for both: `pnpm setup` and `pnpm deploy` are pnpm's own commands.

## Local dev

Requires Node 20+ and pnpm. No Cloudflare account is needed for local dev.

```bash
pnpm install
cp packages/worker/.dev.vars.example packages/worker/.dev.vars
pnpm --filter worker exec wrangler d1 migrations apply DB --local
pnpm dev        # builds tracker + dashboard, runs wrangler dev on http://localhost:8787
```

```bash
curl -X POST localhost:8787/collect -H 'Origin: http://localhost:8787' -H 'User-Agent: Mozilla/5.0 Safari' \
  -d '{"site":"demo","type":"pageview","visitor_id":"v1","session_id":"s1","path":"/"}'
pnpm --filter worker exec wrangler d1 execute DB --local --command "select * from events"
pnpm --filter worker test
```

## Dashboard

Open the Worker's root URL (http://localhost:8787 locally) and sign in with `DASHBOARD_PASSWORD`. It shows visitors and pageviews with their change against the previous period of the same length, or yesterday up to the same time for Today (green when better, red when worse), bounce rate (visits with one pageview and under 10 seconds of visible time). Numbers and the project name morph between values with [torph](https://torph.lochie.me), a chart (hourly for Today, daily otherwise) that switches between traffic and bounce rate (a visit counts on the day it started), pages with average visible time and read rate (share of visits that scrolled 75%), referrers, and visits by device. Days split at the viewer's local midnight.

Select a page or a referrer to filter the whole dashboard to it; filters combine, show as removable chips, and live in the URL (`?page=`, `?ref=`), so a filtered view can be bookmarked. A referrer filter keeps visits that came from that source; a page filter keeps visits that saw the page and counts only that page's views.

With more than one site in `SITES`, a switcher in the header moves between them; each site is listed by its first public origin's hostname (devvsam.com) and titled without the domain suffix (devvsam), and the choice is kept in the URL (`?site=`). The theme menu picks light, dark or match system, remembered per browser.

The UI is built with the [Glaze](https://design.how/systems/glaze) design system, with deliberate changes in `app/overrides.css`: glass buttons and controls draw as flat fills, and chart headers wrap so filter chips fit on phones. Change percentages use status colours, which Glaze reserves for status. Its rules live in `packages/dashboard/.claude/skills/glaze/SKILL.md`; check changes with:

```bash
cd packages/dashboard && npx eslint -c glaze.eslint.config.mjs .
```

## Adding the tracker to a site

```html
<script defer src="https://<your-worker-host>/s.js" data-site="portfolio"></script>
```

It sends a pageview on load and on client-side route changes, an engagement event (visible time and max scroll %) when the page is hidden or the route changes, and an outbound event for clicks on external links. Custom events:

```js
window.tern("signup", { plan: "pro" });
```

To exclude your own visits, open any tracked page once per browser with `?tern_optout=1` (`?tern_optout=0` undoes it).

To test the tracker locally, run `pnpm dev`, then serve the test page on an allowed origin and open http://localhost:3000:

```bash
python3 -m http.server 3000 -d packages/tracker/test
```

## Config

Each install keeps its settings in Worker secrets, so nothing install-specific lives in the repo. Locally both come from `packages/worker/.dev.vars`.

- `DASHBOARD_PASSWORD`: the dashboard sign-in. Changing it signs everyone out.
- `SITES`: a JSON string mapping each public site key to the exact origins allowed to send events for it (scheme and host, no trailing slash).

```bash
cd packages/worker
npx wrangler secret put DASHBOARD_PASSWORD
echo '{"portfolio":["https://example.com"]}' | npx wrangler secret put SITES
```

Build settings go in a root `.env` (copy `.env.example`), which `pnpm run setup` and `pnpm run deploy` read. The only one is `BASE_PATH`, below.

Sign-in is limited to 10 attempts a minute per client address.

## Serving under a path

To open the dashboard at a path on a site you already run, such as `https://example.com/analytics`, set `BASE_PATH=/analytics` in `.env`, run `pnpm run deploy`, and have that site proxy the path to the Worker, keeping the prefix. On Vercel with Next.js, in the site's `next.config`:

```js
async rewrites() {
  return [
    { source: "/analytics", destination: "https://tern.<your-subdomain>.workers.dev/analytics" },
    { source: "/analytics/:path*", destination: "https://tern.<your-subdomain>.workers.dev/analytics/:path*" },
  ];
},
```

The Worker strips the prefix, scopes the sign-in cookie to that path, and still answers on its own `workers.dev` address. The site can also load the tracker first-party, which ad blockers are less likely to block: `<script defer src="/analytics/s.js" data-site="portfolio"></script>`. Visitor country then comes from Vercel's `x-vercel-ip-country` header, since Cloudflare only sees Vercel's servers.

Requests from an unlisted origin get a 403. Known bots get a 204 and are not stored. IPs are never stored.

## Privacy notice

Tern stores a random visitor ID in `localStorage` and sends events only to your own Worker. A notice you can adapt for each site:

> This site counts visits with a small first-party script. It keeps a random ID in your browser's local storage so repeat visits can be recognized, and records the pages you view, how long they stay visible and how far you scroll, the site that sent you, and your rough location, browser and device type. It does not store your IP address, does not fingerprint your device, and shares nothing with third parties. Clearing your site data removes the ID.

## Renaming

The codename appears in exactly three places:

1. `package.json` → `name`
2. `packages/worker/wrangler.jsonc` → `name` and `database_name`
3. `packages/common/src/index.ts` → `APP_NAME`

`APP_NAME` also names the public `window.tern()` function and the `tern_*` localStorage keys, so sites calling it need updating after a rename.

## License

MIT
