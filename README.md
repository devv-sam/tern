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

Open the Worker's root URL (http://localhost:8787 locally) and sign in with `DASHBOARD_PASSWORD`. It shows visitors and pageviews with their change against the previous period of the same length (green when better, red when worse), bounce rate (visits with one pageview and under 10 seconds of visible time; its change is in percentage points; a dash means no change). Numbers and the project name morph between values with [torph](https://torph.lochie.me), a daily chart that switches between traffic and bounce rate (a visit counts on the day it started), pages with average visible time and read rate (share of visits that scrolled 75%), and referrers. Days split at the viewer's local midnight.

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

`SITES` (in `wrangler.jsonc`, overridden locally by `.dev.vars`) is a JSON string mapping each public site key to the origins allowed to send events for it:

```
SITES={"portfolio":["https://example.com"],"demo":["http://localhost:8787"]}
```

Requests from an unlisted origin get a 403. Known bots get a 204 and are not stored. IPs are never stored.

## Renaming

The codename appears in exactly three places:

1. `package.json` → `name`
2. `packages/worker/wrangler.jsonc` → `name` and `database_name`
3. `packages/common/src/index.ts` → `APP_NAME`

`APP_NAME` also names the public `window.tern()` function and the `tern_*` localStorage keys, so sites calling it need updating after a rename.

## License

MIT
