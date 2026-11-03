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

export const RANGES = [7, 30, 90] as const;

export type Stats = {
  sites: string[];
  site: string;
  days: number;
  totals: { pageviews: number; visitors: number; sessions: number; returning: number };
  daily: { day: string; pageviews: number; visitors: number }[];
  pages: {
    path: string;
    pageviews: number;
    visitors: number;
    avg_ms: number;
    engaged: number;
    read75: number;
  }[];
  // source is the referrer host, null for direct or unknown.
  referrers: { source: string | null; visits: number }[];
};
