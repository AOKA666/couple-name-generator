-- Billing: one row per completed purchase or refund the Waffo webhook
-- delivers, and the entitlement each signed-in visitor reads.
CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  tier_id TEXT NOT NULL,
  buyer_email TEXT,
  amount_usd TEXT,
  status TEXT NOT NULL,
  order_id TEXT,
  environment TEXT,
  occurred_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS purchases_buyer ON purchases (buyer_email, occurred_at);

CREATE TABLE IF NOT EXISTS entitlements (
  email TEXT PRIMARY KEY,
  tier_id TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  order_id TEXT,
  environment TEXT,
  updated_at TEXT NOT NULL
);
