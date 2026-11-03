import type { EventPayload } from "common";

// Static assets (dashboard, s.js) are served before this runs; only unmatched requests reach here.
export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/collect") {
      // shortcut: no validation yet; site key + origin checks land in build step 1/2.
      const payload = (await request.json().catch(() => null)) as EventPayload | null;
      if (!payload) return new Response("bad payload", { status: 400 });
      console.log("collect", payload);
      return new Response(null, { status: 204 });
    }
    return new Response("not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
