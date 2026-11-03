const TYPES = new Set(["pageview", "engagement", "outbound", "custom"]);

const str = (v: unknown, max: number) =>
  typeof v === "string" && v.length > 0 && v.length <= max ? v : null;

const int = (v: unknown, min: number, max: number) =>
  Number.isInteger(v) ? Math.min(Math.max(v as number, min), max) : null;

function stripQuery(v: unknown) {
  const s = str(v, 2048);
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.origin + u.pathname;
  } catch {
    return null;
  }
}

// Returns the client-supplied columns, or null if the payload is invalid.
export function toRow(p: unknown) {
  if (!p || typeof p !== "object") return null;
  const e = p as Record<string, unknown>;
  const site = str(e.site, 64);
  const type = typeof e.type === "string" && TYPES.has(e.type) ? e.type : null;
  const visitor_id = str(e.visitor_id, 64);
  const session_id = str(e.session_id, 64);
  const path = str(e.path, 2048);
  const name = str(e.name, 128);
  if (!site || !type || !visitor_id || !session_id || !path?.startsWith("/")) return null;
  if (type === "custom" && !name) return null;

  let props: string | null = null;
  if (e.props !== undefined) {
    if (!e.props || typeof e.props !== "object" || Array.isArray(e.props)) return null;
    props = JSON.stringify(e.props);
    if (props.length > 2048) return null;
  }

  return {
    site, type, name, visitor_id, session_id, path,
    referrer: stripQuery(e.referrer),
    utm_source: str(e.utm_source, 256),
    utm_medium: str(e.utm_medium, 256),
    utm_campaign: str(e.utm_campaign, 256),
    utm_term: str(e.utm_term, 256),
    utm_content: str(e.utm_content, 256),
    duration_ms: int(e.duration_ms, 0, 86_400_000),
    scroll_pct: int(e.scroll_pct, 0, 100),
    props,
  };
}
