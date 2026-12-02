import { BOUNCE_MS, type Filters, type Stats, type Totals } from "common";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

// Every query starts from this scope. ?1 site, ?2 window start, ?3 window end, ?4 referrer source ("" for direct),
// ?5 path. Filters work on visits: a source keeps visits that came from it, a path keeps visits that saw it and
// only that page's events. With no filter set, the ORs short-circuit before SQLite builds the visit lists.
// A visit's source is its first pageview's referrer host; SQLite takes the bare column from the min(ts) row.
const SCOPE = `WITH
  sess AS (
    SELECT session_id, CASE WHEN host LIKE 'www.%' THEN substr(host, 5) ELSE host END source
    FROM (
      SELECT session_id, CASE WHEN instr(r, '/') > 0 THEN substr(r, 1, instr(r, '/') - 1) ELSE r END host
      FROM (
        SELECT session_id, substr(referrer, instr(referrer, '://') + 3) r, min(ts)
        FROM events WHERE site = ?1 AND ts >= ?2 AND ts < ?3 AND type = 'pageview' GROUP BY session_id))),
  kept AS (
    SELECT session_id, source FROM sess
    WHERE (?4 IS NULL OR coalesce(source, '') = ?4)
      AND (?5 IS NULL OR session_id IN (
        SELECT session_id FROM events
        WHERE site = ?1 AND ts >= ?2 AND ts < ?3 AND type = 'pageview' AND path = ?5))),
  ev AS (
    SELECT * FROM events
    WHERE site = ?1 AND ts >= ?2 AND ts < ?3
      AND (?5 IS NULL OR path = ?5)
      AND (?4 IS NULL OR session_id IN (SELECT session_id FROM kept)))
`;

// Bounces look at the whole visit, not just the filtered page: one pageview and little visible time.
const TOTALS = `${SCOPE}
  SELECT count(*) pageviews, count(DISTINCT visitor_id) visitors, count(DISTINCT session_id) sessions,
    (SELECT coalesce(sum(views = 1 AND visible < ${BOUNCE_MS}), 0) FROM (
      SELECT sum(type = 'pageview') views, coalesce(sum(CASE WHEN type = 'engagement' THEN duration_ms END), 0) visible
      FROM events
      WHERE site = ?1 AND ts >= ?2 AND ts < ?3 AND session_id IN (SELECT session_id FROM kept)
      GROUP BY session_id)) bounces
  FROM ev WHERE type = 'pageview'`;

// Returning: a visitor in the window who has had more than one visit by the window's end.
const RETURNING = `${SCOPE}
  SELECT count(*) AS "returning" FROM (
    SELECT visitor_id FROM events
    WHERE site = ?1 AND ts < ?3 AND visitor_id IN (SELECT visitor_id FROM ev WHERE type = 'pageview')
    GROUP BY visitor_id HAVING count(DISTINCT session_id) > 1)`;

// tzOffsetMin is Date#getTimezoneOffset() from the browser, so days split at the viewer's midnight.
export async function getStats(
  db: D1Database, site: string, days: number, tzOffsetMin: number, filters: Filters,
) {
  const offsetMs = tzOffsetMin * 60_000;
  // Today runs from the viewer's midnight, in hourly buckets up to the current hour, and compares with yesterday up to
  // the same time. The other ranges are whole local days, compared with the same number of days just before.
  const hourly = days === 1;
  const step = hourly ? HOUR_MS : DAY_MS;
  const bucket = (col: string) =>
    hourly ? `strftime('%Y-%m-%dT%H:00', (${col} - ?6) / 1000, 'unixepoch')` : `date((${col} - ?6) / 1000, 'unixepoch')`;
  const now = Date.now();
  const startOfToday = Math.floor((now - offsetMs) / DAY_MS) * DAY_MS;
  const buckets = hourly ? Math.floor((now - offsetMs - startOfToday) / HOUR_MS) + 1 : days;
  const sinceLocal = hourly ? startOfToday : startOfToday - (days - 1) * DAY_MS;
  const since = sinceLocal + offsetMs;
  const until = since + buckets * step;
  const [before, beforeEnd] = hourly ? [since - DAY_MS, now - DAY_MS] : [since - days * DAY_MS, since];

  const q = (sql: string, from: number, to: number, ...extra: unknown[]) =>
    db.prepare(sql).bind(site, from, to, filters.source, filters.path, ...extra);
  const [totals, returning, prevTotals, prevReturning, daily, dailyBounce, pages, referrers, devices] = await db.batch([
    q(TOTALS, since, until),
    q(RETURNING, since, until),
    q(TOTALS, before, beforeEnd),
    q(RETURNING, before, beforeEnd),
    q(`${SCOPE}
      SELECT ${bucket("ts")} day, count(*) pageviews, count(DISTINCT visitor_id) visitors
      FROM ev WHERE type = 'pageview' GROUP BY day`, since, until, offsetMs),
    // A visit counts in the bucket of its first pageview.
    q(`${SCOPE}
      SELECT ${bucket("start")} day, count(*) visits,
        coalesce(sum(views = 1 AND visible < ${BOUNCE_MS}), 0) bounces
      FROM (
        SELECT min(CASE WHEN type = 'pageview' THEN ts END) start, sum(type = 'pageview') views,
          coalesce(sum(CASE WHEN type = 'engagement' THEN duration_ms END), 0) visible
        FROM events
        WHERE site = ?1 AND ts >= ?2 AND ts < ?3 AND session_id IN (SELECT session_id FROM kept)
        GROUP BY session_id)
      GROUP BY day`, since, until, offsetMs),
    q(`${SCOPE},
      views AS (
        SELECT path, count(*) pageviews, count(DISTINCT visitor_id) visitors
        FROM ev WHERE type = 'pageview' GROUP BY path ORDER BY pageviews DESC LIMIT 20),
      eng AS (
        SELECT path, session_id, sum(duration_ms) dur, max(scroll_pct) scroll
        FROM ev WHERE type = 'engagement' GROUP BY path, session_id)
      SELECT views.path, views.pageviews, views.visitors,
        coalesce(sum(eng.dur), 0) / views.pageviews avg_ms,
        count(eng.session_id) engaged, coalesce(sum(eng.scroll >= 75), 0) read75
      FROM views LEFT JOIN eng ON eng.path = views.path
      GROUP BY views.path ORDER BY views.pageviews DESC`, since, until),
    q(`${SCOPE}
      SELECT source, count(*) visits FROM kept GROUP BY source ORDER BY visits DESC LIMIT 20`, since, until),
    q(`${SCOPE}
      SELECT device, count(DISTINCT session_id) visits FROM ev WHERE type = 'pageview'
      GROUP BY device ORDER BY visits DESC`, since, until),
  ]);

  type Day = { day: string; pageviews: number; visitors: number };
  type DayBounce = { day: string; visits: number; bounces: number };
  const byDay = new Map((daily.results as Day[]).map((d) => [d.day, d]));
  const bounceByDay = new Map((dailyBounce.results as DayBounce[]).map((d) => [d.day, d]));
  const filled = Array.from({ length: buckets }, (_, i) => {
    const day = new Date(sinceLocal + i * step).toISOString().slice(0, hourly ? 16 : 10);
    const b = bounceByDay.get(day);
    return {
      ...(byDay.get(day) ?? { day, pageviews: 0, visitors: 0 }),
      bounce_rate: b?.visits ? Math.round((b.bounces / b.visits) * 1000) / 10 : null,
    };
  });
  const merge = (t: D1Result, r: D1Result) =>
    ({ ...(t.results[0] as Omit<Totals, "returning">), ...(r.results[0] as Pick<Totals, "returning">) });

  return {
    filters,
    totals: merge(totals, returning),
    previous: merge(prevTotals, prevReturning),
    daily: filled,
    pages: pages.results as Stats["pages"],
    referrers: referrers.results as Stats["referrers"],
    devices: devices.results as Stats["devices"],
  };
}
