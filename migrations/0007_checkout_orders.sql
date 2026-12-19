-- One row per checkout the site opened: the opaque id the buyer carries back,
-- bound to the buyer, the tier, the store, the mode, the amount and the
-- currency, so the return can verify this exact order server-side.
CREATE TABLE IF NOT EXISTS checkout_orders (
  id TEXT PRIMARY KEY,
  session_id TEXT,
  tier_id TEXT NOT NULL,
  buyer_email TEXT,
  project_id TEXT,
  store_id TEXT,
  mode TEXT,
  amount_usd TEXT,
  currency TEXT NOT NULL DEFAULT 'USD',
  provider_order_id TEXT,
  status TEXT NOT NULL,
  environment TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS checkout_orders_email ON checkout_orders (buyer_email, tier_id);
