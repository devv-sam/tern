import { test } from "node:test";
import assert from "node:assert/strict";
import { toRow } from "./collect.ts";

const base = { site: "demo", type: "pageview", visitor_id: "v", session_id: "s", path: "/" };

test("accepts a minimal pageview", () => {
  assert.equal(toRow(base)?.path, "/");
});

test("rejects missing or malformed required fields", () => {
  assert.equal(toRow(null), null);
  assert.equal(toRow({ ...base, type: "nope" }), null);
  assert.equal(toRow({ ...base, visitor_id: "" }), null);
  assert.equal(toRow({ ...base, path: "no-slash" }), null);
  assert.equal(toRow({ ...base, type: "custom" }), null);
  assert.equal(toRow({ ...base, props: [1] }), null);
  assert.equal(toRow({ ...base, props: { x: "a".repeat(3000) } }), null);
});

test("strips referrer query and clamps numbers", () => {
  const r = toRow({ ...base, referrer: "https://x.com/a?token=1", scroll_pct: 150, duration_ms: -5 });
  assert.equal(r?.referrer, "https://x.com/a");
  assert.equal(r?.scroll_pct, 100);
  assert.equal(r?.duration_ms, 0);
  assert.equal(toRow({ ...base, referrer: "not a url" })?.referrer, null);
});
