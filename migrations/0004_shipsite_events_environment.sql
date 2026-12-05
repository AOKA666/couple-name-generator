-- The environment an event came from: 'production' for the live site, anything
-- else for a preview. Lets the owner's funnel count live visits only. The
-- Worker's own table setup adds the column to an older table too (its
-- duplicate-column error is ignored there).
ALTER TABLE shipsite_events ADD COLUMN environment TEXT;

CREATE INDEX IF NOT EXISTS shipsite_events_environment ON shipsite_events (environment, occurred_at);
