-- The site's own email-and-password sign-in, so a buyer can sign in before
-- checkout while the owner's Google client is still being set up.
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  picture TEXT,
  plan TEXT NOT NULL DEFAULT 'free',
  subscription INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_credentials (
  email TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  iterations INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

-- The session signing key, generated once and kept beside the accounts.
CREATE TABLE IF NOT EXISTS site_secrets (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
