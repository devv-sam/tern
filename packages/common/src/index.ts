// Codename lives here (plus root package.json and worker/wrangler.jsonc). See README "Renaming".
export const APP_NAME = "tern";

// Placeholder; the real event schema is designed in build step 2.
export type EventPayload = {
  type: string;
  path: string;
};
