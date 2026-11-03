import { test } from "node:test";
import assert from "node:assert/strict";
import { parseUA } from "./ua.ts";

test("parses common user agents", () => {
  assert.deepEqual(
    parseUA("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"),
    { bot: false, browser: "Safari", os: "iOS", device: "mobile" },
  );
  assert.deepEqual(
    parseUA("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0"),
    { bot: false, browser: "Edge", os: "Windows", device: "desktop" },
  );
  assert.deepEqual(
    parseUA("Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"),
    { bot: false, browser: "Chrome", os: "Android", device: "tablet" },
  );
});

test("flags bots and empty agents", () => {
  assert.equal(parseUA("Mozilla/5.0 (compatible; Googlebot/2.1)").bot, true);
  assert.equal(parseUA("curl/8.0").bot, true);
  assert.equal(parseUA("").bot, true);
});
