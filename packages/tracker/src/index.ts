import type { EventPayload } from "common";

// Stub: real pageview/engagement logic lands in build step 3.
const script = document.currentScript as HTMLScriptElement | null;
const endpoint = new URL("/collect", script?.src ?? location.href).href;
const payload: EventPayload = { type: "pageview", path: location.pathname };
navigator.sendBeacon(endpoint, JSON.stringify(payload));
