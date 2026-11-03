export type UA = { bot: boolean; browser: string; os: string; device: string };

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|curl|wget|python|httpclient|axios|go-http|node-fetch/i;

export function parseUA(ua: string): UA {
  const browser =
    /Edg\//.test(ua) ? "Edge"
    : /OPR\//.test(ua) ? "Opera"
    : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /Chrome|CriOS/.test(ua) ? "Chrome"
    : /Safari/.test(ua) ? "Safari"
    : "Other";
  // iOS before macOS and Android before Linux: their UAs contain the latter too.
  const os =
    /iPhone|iPad|iPod/.test(ua) ? "iOS"
    : /Android/.test(ua) ? "Android"
    : /Windows/.test(ua) ? "Windows"
    : /CrOS/.test(ua) ? "ChromeOS"
    : /Macintosh|Mac OS X/.test(ua) ? "macOS"
    : /Linux/.test(ua) ? "Linux"
    : "Other";
  const device =
    /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "tablet"
    : /Mobi|iPhone/.test(ua) ? "mobile"
    : "desktop";
  return { bot: !ua || BOT.test(ua), browser, os, device };
}
