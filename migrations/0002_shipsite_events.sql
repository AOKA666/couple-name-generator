-- The site's own analytics table (owner-accounts.md, "The events"): one row per
-- event the pages post to /api/_site/events. Only short scalars are kept; a
-- visitor's input is never stored.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT
);

CREATE INDEX IF NOT EXISTS shipsite_events_occurred_at ON shipsite_events (occurred_at);
