import type { Stats } from "common";

const DAY_MS = 86_400_000;

// tzOffsetMin is Date#getTimezoneOffset() from the browser, so days split at the viewer's midnight.
export async function getStats(db: D1Database, site: string, days: number, tzOffsetMin: number) {
  const offsetMs = tzOffsetMin * 60_000;
  const startOfToday = Math.floor((Date.now() - offsetMs) / DAY_MS) * DAY_MS;
  const sinceLocal = startOfToday - (days - 1) * DAY_MS;
  const since = sinceLocal + offsetMs;
  const pv = "site = ?1 AND ts >= ?2 AND type = 'pageview'";

  const q = (sql: string, ...extra: unknown[]) => db.prepare(sql).bind(site, since, ...extra);
  const [totals, returning, daily, pages, referrers] = await db.batch([
    q(`SELECT count(*) pageviews, count(DISTINCT visitor_id) visitors, count(DISTINCT session_id) sessions
     FROM events WHERE ${pv}`),
    // Returning: a visitor in range who has more than one session, counting sessions before the range too.
    q(`SELECT count(*) AS "returning" FROM (
       SELECT visitor_id FROM events
       WHERE site = ?1 AND visitor_id IN (SELECT visitor_id FROM events WHERE ${pv})
       GROUP BY visitor_id HAVING count(DISTINCT session_id) > 1)`),
    q(`SELECT date((ts - ?3) / 1000, 'unixepoch') day, count(*) pageviews, count(DISTINCT visitor_id) visitors
     FROM events WHERE ${pv} GROUP BY day`, offsetMs),
    q(`WITH views AS (
       SELECT path, count(*) pageviews, count(DISTINCT visitor_id) visitors
       FROM events WHERE ${pv} GROUP BY path ORDER BY pageviews DESC LIMIT 20),
     eng AS (
       SELECT path, session_id, sum(duration_ms) dur, max(scroll_pct) scroll
       FROM events WHERE site = ?1 AND ts >= ?2 AND type = 'engagement' GROUP BY path, session_id)
     SELECT views.path, views.pageviews, views.visitors,
       coalesce(sum(eng.dur), 0) / views.pageviews avg_ms,
       count(eng.session_id) engaged, coalesce(sum(eng.scroll >= 75), 0) read75
     FROM views LEFT JOIN eng ON eng.path = views.path
     GROUP BY views.path ORDER BY views.pageviews DESC`),
    // A visit's source is its first pageview's referrer; SQLite takes the bare column from the min(ts) row.
    q(`SELECT CASE WHEN host LIKE 'www.%' THEN substr(host, 5) ELSE host END source, count(*) visits
     FROM (
       SELECT CASE WHEN instr(r, '/') > 0 THEN substr(r, 1, instr(r, '/') - 1) ELSE r END host
       FROM (
         SELECT substr(referrer, instr(referrer, '://') + 3) r, min(ts)
         FROM events WHERE ${pv} GROUP BY session_id))
     GROUP BY source ORDER BY visits DESC LIMIT 20`),
  ]);

  const byDay = new Map(
    (daily.results as Stats["daily"]).map((d) => [d.day, d]),
  );
  const filled = Array.from({ length: days }, (_, i) => {
    const day = new Date(sinceLocal + i * DAY_MS).toISOString().slice(0, 10);
    return byDay.get(day) ?? { day, pageviews: 0, visitors: 0 };
  });

  return {
    totals: { ...(totals.results[0] as Omit<Stats["totals"], "returning">), ...(returning.results[0] as { returning: number }) },
    daily: filled,
    pages: pages.results as Stats["pages"],
    referrers: referrers.results as Stats["referrers"],
  };
}
