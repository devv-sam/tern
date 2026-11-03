import { APP_NAME, type EventPayload, type EventType } from "common";

const SESSION_IDLE_MS = 30 * 60 * 1000;
const VISITOR_KEY = `${APP_NAME}_v`;
const SESSION_KEY = `${APP_NAME}_s`;
const OPTOUT_KEY = `${APP_NAME}_optout`;

const script = document.currentScript as HTMLScriptElement | null;
const site = script?.dataset.site;
// Relative to the script, so a copy served under a proxied path (site.com/analytics/s.js) posts to that path too.
const endpoint = (script?.src ? new URL("collect", script.src) : new URL("/collect", location.href)).href;

const newId = () =>
  crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);

// localStorage throws in some privacy modes; fall back to per-page ids.
function store(key: string, value?: string) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {}
  return null;
}

// ?<APP_NAME>_optout=1 excludes this browser, =0 re-enables it.
const optParam = new URLSearchParams(location.search).get(OPTOUT_KEY);
if (optParam) {
  try {
    optParam === "1" ? localStorage.setItem(OPTOUT_KEY, "1") : localStorage.removeItem(OPTOUT_KEY);
  } catch {}
}

const visitorId = store(VISITOR_KEY) ?? newId();
store(VISITOR_KEY, visitorId);
let session = { id: "", t: 0 };

// Stored session wins when newer, so tabs share a session; memory covers blocked storage.
function sessionId() {
  const now = Date.now();
  try {
    const stored = JSON.parse(store(SESSION_KEY) ?? "null");
    if (stored?.t > session.t) session = stored;
  } catch {}
  session = { id: now - session.t < SESSION_IDLE_MS ? session.id : newId(), t: now };
  store(SESSION_KEY, JSON.stringify(session));
  return session.id;
}

function send(type: EventType, extra: Partial<EventPayload> = {}) {
  if (!site || store(OPTOUT_KEY) === "1") return;
  const payload: EventPayload = {
    site,
    type,
    visitor_id: visitorId,
    session_id: sessionId(),
    path: currentPath,
    ...extra,
  };
  navigator.sendBeacon(endpoint, JSON.stringify(payload));
}

let currentPath = location.pathname;
let visibleMs = 0;
let visibleSince = document.visibilityState === "visible" ? Date.now() : 0;
let maxScroll = 0;

function trackScroll() {
  const doc = document.documentElement;
  const scrollable = doc.scrollHeight - innerHeight;
  const pct = scrollable > 0 ? Math.round((scrollY / scrollable) * 100) : 100;
  maxScroll = Math.max(maxScroll, Math.min(pct, 100));
}

// Sends visible time since the last flush, so repeated flushes (tab switches) sum correctly.
function flushEngagement() {
  if (visibleSince) visibleMs += Date.now() - visibleSince;
  visibleSince = document.visibilityState === "visible" ? Date.now() : 0;
  if (visibleMs < 1000) return;
  send("engagement", { duration_ms: visibleMs, scroll_pct: maxScroll });
  visibleMs = 0;
}

function pageview() {
  const q = new URLSearchParams(location.search);
  const extra: Partial<EventPayload> = {};
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const) {
    const v = q.get(k);
    if (v) extra[k] = v;
  }
  try {
    if (document.referrer && new URL(document.referrer).host !== location.host) {
      extra.referrer = document.referrer;
    }
  } catch {}
  send("pageview", extra);
}

function onRouteChange() {
  if (location.pathname === currentPath) return;
  flushEngagement();
  currentPath = location.pathname;
  maxScroll = 0;
  visibleMs = 0;
  trackScroll();
  // Referrer and UTMs describe how the visit arrived, so only the first pageview carries them.
  send("pageview");
}

for (const method of ["pushState", "replaceState"] as const) {
  const original = history[method];
  history[method] = function (...args: Parameters<History["pushState"]>) {
    original.apply(this, args);
    onRouteChange();
  };
}
addEventListener("popstate", onRouteChange);
addEventListener("scroll", trackScroll, { passive: true });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") flushEngagement();
  else visibleSince = Date.now();
});
addEventListener("pagehide", flushEngagement);

document.addEventListener(
  "click",
  (e) => {
    const a = (e.target as Element | null)?.closest?.("a");
    if (!a?.href) return;
    const url = new URL(a.href, location.href);
    const external = url.host !== location.host;
    if (url.protocol.startsWith("http") && external) {
      send("outbound", { props: { url: url.origin + url.pathname } });
    }
    // Beacons sent during unload can be dropped, so flush while the page is still alive.
    if (external || url.pathname !== location.pathname) flushEngagement();
  },
  true,
);

(window as unknown as Record<string, unknown>)[APP_NAME] = (
  name: string,
  props?: Record<string, unknown>,
) => send("custom", { name, props });

trackScroll();
pageview();
