import { APP_NAME } from "common";

const COOKIE = `${APP_NAME}_session`;
const MAX_AGE_S = 30 * 24 * 60 * 60;
const enc = new TextEncoder();

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Hashing first gives equal-length inputs, which timingSafeEqual requires.
async function same(a: string, b: string) {
  const [ha, hb] = await Promise.all(
    [a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))),
  );
  return crypto.subtle.timingSafeEqual(ha, hb);
}

export const checkPassword = (given: string, password: string) => same(given, password);

// The password is the signing key, so changing it signs everyone out.
// path is the API path the dashboard calls, which includes any base path a proxy serves it under.
export async function sessionCookie(password: string, secure: boolean, path: string) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_S;
  const value = `${exp}.${await hmac(password, String(exp))}`;
  return `${COOKIE}=${value}; Path=${path}; HttpOnly; SameSite=Strict; Max-Age=${MAX_AGE_S}${secure ? "; Secure" : ""}`;
}

export const clearCookie = (path: string) => `${COOKIE}=; Path=${path}; HttpOnly; SameSite=Strict; Max-Age=0`;

export async function isAuthed(request: Request, password: string) {
  const match = request.headers.get("Cookie")?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d+)\\.([0-9a-f]+)`));
  if (!match) return false;
  const [, exp, mac] = match;
  if (Number(exp) < Date.now() / 1000) return false;
  return same(mac, await hmac(password, exp));
}
