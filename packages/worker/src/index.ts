import { toRow } from "./collect";
import { parseUA } from "./ua";

// Static assets (dashboard, s.js) are served before this runs; only unmatched requests reach here.
export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/collect") return collect(request, env);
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

  const sites: Record<string, string[]> = JSON.parse(env.SITES);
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
    country: (request.cf?.country as string | undefined) ?? null,
    browser, os, device,
  };
  const cols = Object.keys(full);
  await env.DB.prepare(`INSERT INTO events (${cols}) VALUES (${cols.map(() => "?")})`)
    .bind(...Object.values(full))
    .run();
  return new Response(null, { status: 204 });
}
