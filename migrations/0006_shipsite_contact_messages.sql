-- The contact form's messages in the table and shape the site's inbox check
-- reads: one row per message a visitor sends from /contact/, with the id,
-- path, a payload JSON carrying the sender's name, email and message, and
-- the time it arrived. Replaces the older contact_messages table (kept for
-- history; nothing writes to it any more).
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT NOT NULL,
  environment TEXT NOT NULL DEFAULT 'production',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS shipsite_contact_messages_created_at
  ON shipsite_contact_messages (created_at);
