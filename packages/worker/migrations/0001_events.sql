CREATE TABLE events (
  id           INTEGER PRIMARY KEY,
  site         TEXT    NOT NULL,
  ts           INTEGER NOT NULL, -- server time, unix ms
  type         TEXT    NOT NULL,
  name         TEXT,
  visitor_id   TEXT    NOT NULL,
  session_id   TEXT    NOT NULL,
  path         TEXT    NOT NULL,
  referrer     TEXT,             -- origin + path only, query stripped
  utm_source   TEXT,
  utm_medium   TEXT,
  utm_campaign TEXT,
  utm_term     TEXT,
  utm_content  TEXT,
  country      TEXT,
  device       TEXT,
  browser      TEXT,
  os           TEXT,
  duration_ms  INTEGER,
  scroll_pct   INTEGER,
  props        TEXT              -- JSON
);

CREATE INDEX events_site_ts ON events (site, ts);
CREATE INDEX events_site_visitor ON events (site, visitor_id, ts);
