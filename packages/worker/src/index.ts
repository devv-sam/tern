import { RANGES, type Stats } from "common";
import { checkPassword, clearCookie, isAuthed, sessionCookie } from "./auth";
import { toRow } from "./collect";
import { getStats } from "./stats";
import { parseUA } from "./ua";

// Static assets (dashboard, s.js) are served before this runs; only unmatched requests reach here.
export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    // BASE_PATH comes from `wrangler deploy --var`, so the generated Env type does not know it.
    const base = (env as { BASE_PATH?: string }).BASE_PATH ?? "";
    // Behind a proxy that keeps the base path (devvsam.com/analytics/...), strip it and route as if at the root.
    const prefixed = base !== "" && (url.pathname === base || url.pathname.startsWith(`${base}/`));
    if (prefixed) url.pathname = url.pathname.slice(base.length) || "/";
    const prefix = prefixed ? base : "";

    if (request.method === "POST" && url.pathname === "/collect") return collect(request, env);
    if (url.pathname.startsWith("/api/")) return api(request, env, url, prefix);
    if (prefixed) return env.ASSETS.fetch(new Request(url, request));
    return new Response("not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;

async function collect(request: Request, env: Env): Promise<Response> {
  const body = await request.text();
  if (body.length > 8192) return new Response("too large", { status: 413 });

  let row;
  try {
    row = toRow(JSON.parse(body));
  } catch {}
  if (!row) return new Response("bad payload", { status: 400 });

  const sites = siteConfig(env);
  const origin = request.headers.get("Origin");
  if (!origin || !Object.hasOwn(sites, row.site) || !sites[row.site].includes(origin)) {
    return new Response("forbidden", { status: 403 });
  }

  const { bot, browser, os, device } = parseUA(request.headers.get("User-Agent") ?? "");
  // Bots get a normal response so they have no signal to adapt to.
  if (bot) return new Response(null, { status: 204 });

  const full = {
    ...row,
    ts: Date.now(),
    // Through a Vercel rewrite, Cloudflare sees Vercel's server, so prefer the visitor country Vercel forwards.
    country: request.headers.get("x-vercel-ip-country") ?? (request.cf?.country as string | undefined) ?? null,
    browser, os, device,
  };
  const cols = Object.keys(full);
  await env.DB.prepare(`INSERT INTO events (${cols}) VALUES (${cols.map(() => "?")})`)
    .bind(...Object.values(full))
    .run();
  return new Response(null, { status: 204 });
}

// SITES is a secret set per install; unset means no sites yet, while malformed JSON still throws so it gets noticed.
const siteConfig = (env: Env): Record<string, string[]> => JSON.parse(env.SITES ?? "{}");

function siteLabel(key: string, origins: string[]) {
  const host = origins
    .map((o) => URL.parse(o)?.hostname)
    .find((h) => h && h !== "localhost" && h !== "127.0.0.1");
  return host?.replace(/^www\./, "") ?? key;
}

async function api(request: Request, env: Env, url: URL, prefix: string): Promise<Response> {
  const password = env.DASHBOARD_PASSWORD;
  if (!password) return new Response("DASHBOARD_PASSWORD is not set", { status: 500 });
  const route = `${request.method} ${url.pathname}`;

  if (route === "POST /api/login") {
    // Behind a proxy every attempt shares the proxy's address, so the limit then applies to all attempts together.
    const { success } = await env.LOGIN_LIMIT.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" });
    if (!success) return new Response("Too many attempts. Try again in a minute.", { status: 429 });
    const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
    if (typeof body?.password !== "string" || !(await checkPassword(body.password, password))) {
      return new Response("wrong password", { status: 401 });
    }
    const cookie = await sessionCookie(password, url.protocol === "https:", `${prefix}/api`);
    return new Response(null, { status: 204, headers: { "Set-Cookie": cookie } });
  }
  if (route === "POST /api/logout") {
    return new Response(null, { status: 204, headers: { "Set-Cookie": clearCookie(`${prefix}/api`) } });
  }
  if (!(await isAuthed(request, password))) return new Response("unauthorized", { status: 401 });

  if (route === "GET /api/stats") {
    const config = siteConfig(env);
    const sites = Object.entries(config).map(([key, origins]) => ({ key, label: siteLabel(key, origins) }));
    const requested = url.searchParams.get("site");
    const site = sites.some((s) => s.key === requested) ? requested! : sites[0]?.key;
    const days = Number(url.searchParams.get("days"));
    // ref present but empty filters to direct visits.
    const source = url.searchParams.get("ref");
    const path = url.searchParams.get("page");
    const tz = Number(url.searchParams.get("tz"));
    if (!site) return new Response("no sites configured", { status: 404 });
    if (
      !(RANGES as readonly number[]).includes(days) || !Number.isInteger(tz) || Math.abs(tz) > 840 ||
      (source?.length ?? 0) > 256 || (path?.length ?? 0) > 2048
    ) {
      return new Response("bad query", { status: 400 });
    }
    const stats: Stats = { sites, site, days, ...(await getStats(env.DB, site, days, tz, { source, path })) };
    return Response.json(stats, { headers: { "Cache-Control": "no-store" } });
  }
  return new Response("not found", { status: 404 });
}
