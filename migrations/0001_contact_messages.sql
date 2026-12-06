-- The contact form's messages. One row per message a visitor sends from
-- /contact/; the site's Worker reads and writes it, nothing else does.
CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  topic TEXT,
  message TEXT NOT NULL,
  environment TEXT NOT NULL DEFAULT 'production',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS contact_messages_created_at
  ON contact_messages (created_at);
