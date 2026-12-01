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

export const THEME_KEY = `${APP_NAME}_theme`;

// In days; 1 is the last 24 hours, bucketed by hour.
export const RANGES = [1, 7, 30, 90] as const;

// label is the site's public hostname without www, or its key when it only has local origins.
export type Site = { key: string; label: string };

// bounces: visits with one pageview and under BOUNCE_MS of visible time.
export type Totals = { pageviews: number; visitors: number; sessions: number; returning: number; bounces: number };

export const BOUNCE_MS = 10_000;

// source is a referrer host, "" for direct or unknown; null means no filter.
export type Filters = { source: string | null; path: string | null };

export type Stats = {
  sites: Site[];
  site: string;
  days: number;
  filters: Filters;
  totals: Totals;
  // The same filters over the window of the same length just before.
  previous: Totals;
  // day is YYYY-MM-DD, or YYYY-MM-DDTHH:00 for the 24-hour range. bounce_rate is a percentage of the visits that
  // started in that bucket, null when none did.
  daily: { day: string; pageviews: number; visitors: number; bounce_rate: number | null }[];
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
  // device is "desktop", "mobile" or "tablet", null for events stored without one.
  devices: { device: string | null; visits: number }[];
};
