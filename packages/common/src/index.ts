// Codename lives here, in the root package.json and in worker/wrangler.jsonc. See README "Renaming".
export const APP_NAME = "tern";

export type EventType = "pageview" | "engagement" | "outbound" | "custom";

export type EventPayload = {
  site: string;
  type: EventType;
  visitor_id: string;
  session_id: string;
  path: string;
  name?: string;
  referrer?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  duration_ms?: number;
  scroll_pct?: number;
  props?: Record<string, unknown>;
};
