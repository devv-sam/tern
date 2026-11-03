import type { EventPayload } from "common";

const script = document.currentScript as HTMLScriptElement | null;
const endpoint = new URL("/collect", script?.src ?? location.href).href;
// shortcut: fresh ids per load, so every pageview is a new visitor; real localStorage ids land in build step 3.
const payload: EventPayload = {
  site: script?.dataset.site ?? "",
  type: "pageview",
  visitor_id: crypto.randomUUID(),
  session_id: crypto.randomUUID(),
  path: location.pathname,
  referrer: document.referrer || undefined,
};
navigator.sendBeacon(endpoint, JSON.stringify(payload));
