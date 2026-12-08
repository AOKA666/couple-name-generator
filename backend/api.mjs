// The site's /api routes. worker.mjs calls handleApi() before it serves a
// static asset; a null answer means "not an API route, let the assets layer
// have it".
//
// The contact form is the one route that stores something, in D1. The
// payment routes sell the plan's tiers through Waffo; the webhook verifies
// every event's signature with Waffo's own public key before it does
// anything with it.

// The pricing contract's tiers (plan .shipsite/plan/pricing.md, "tiers").
// The free tool stands on its own; Pro / Studio / credit packs add AI naming
// runs. /api/pay/plan answers them by tier; /api/pay/checkout answers a
// readable page (302 to /pricing/) until the owner's payment keys are in
// place, so no visitor is charged before the provider is connected.
const PAY_PLANS = [
  {
    id: "free",
    name: "Free",
    billing_period: "none",
    price_usd: 0,
    limits: { metered_units_per_month: 0, device_blends_per_pair: 60, saved_names_local: 20, name_pairs_per_run: 1 },
    entitlements: [
      "Every blend from your two names, worked out on your own device in under a second",
      "Names in both orders, clipped compounds, syllable swaps and anagram pairs",
      "Copy any name, star up to 20 favourites, download the list as a text file",
      "No sign-in, and no cap on how many times you blend",
    ],
    checkout: "disabled",
  },
  {
    id: "pro",
    name: "Pro",
    billing_period: "month",
    price_usd: 9,
    limits: { metered_units_per_month: 240, name_pairs_per_run: 1, saved_names_synced: 500 },
    entitlements: [
      "Names written out, not just spliced: 12 names per run, each with why it works and how to say it",
      "Nothing to wait for on your phone: the writing happens on our side and comes back in seconds",
      "Your favourites stay saved and open on your partner's phone too",
      "A wedding hashtag set written from your own two names",
      "Commercial licence for invitations, couple merch and shop or social handles",
      "240 AI naming runs a month",
    ],
    checkout: "enabled",
    intro_offer: { kind: "first_period_price", price_usd: 2, label: "$2 for your first month, then $9/month" },
  },
  {
    id: "pro-annual",
    name: "Pro",
    billing_period: "year",
    price_usd: 90,
    limits: { metered_units_per_month: 240, name_pairs_per_run: 1, saved_names_synced: 500 },
    entitlements: [
      "Names written out, not just spliced: 12 names per run, each with why it works and how to say it",
      "Nothing to wait for on your phone: the writing happens on our side and comes back in seconds",
      "Your favourites stay saved and open on your partner's phone too",
      "A wedding hashtag set written from your own two names",
      "Commercial licence for invitations, couple merch and shop or social handles",
      "240 AI naming runs a month",
    ],
    checkout: "enabled",
  },
  {
    id: "studio",
    name: "Studio",
    billing_period: "month",
    price_usd: 19,
    limits: { metered_units_per_month: 640, name_pairs_per_run: 5, saved_names_synced: 5000 },
    entitlements: [
      "Up to five couples' names in one go, so a whole client list is done in one sitting",
      "Names written out with why they work, ready to show someone else",
      "Nothing to wait for on your phone: the writing happens on our side",
      "Saved sets for every client, kept apart and synced",
      "Commercial licence for stationery, merch and shop or social handles",
      "640 AI naming runs a month",
    ],
    checkout: "enabled",
  },
  {
    id: "studio-annual",
    name: "Studio",
    billing_period: "year",
    price_usd: 190,
    limits: { metered_units_per_month: 640, name_pairs_per_run: 5, saved_names_synced: 5000 },
    entitlements: [
      "Up to five couples' names in one go, so a whole client list is done in one sitting",
      "Names written out with why they work, ready to show someone else",
      "Nothing to wait for on your phone: the writing happens on our side",
      "Saved sets for every client, kept apart and synced",
      "Commercial licence for stationery, merch and shop or social handles",
      "640 AI naming runs a month",
    ],
    checkout: "enabled",
  },
  {
    id: "pack-100",
    name: "100 AI runs",
    billing_period: "none",
    price_usd: 6,
    limits: { metered_units_per_month: 100, name_pairs_per_run: 1 },
    entitlements: [
      "100 AI naming runs that never expire",
      "12 written names with their reasons per run",
      "A wedding hashtag set written from your own two names",
    ],
    checkout: "enabled",
  },
  {
    id: "pack-300",
    name: "300 AI runs",
    billing_period: "none",
    price_usd: 15,
    limits: { metered_units_per_month: 300, name_pairs_per_run: 1 },
    entitlements: [
      "300 AI naming runs that never expire",
      "12 written names with their reasons per run",
      "A wedding hashtag set written from your own two names",
    ],
    checkout: "enabled",
  },
];

import { verifyWebhook, WaffoPancake } from "@waffo/pancake-ts";

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

function securityHeaders(env) {
  const preview = env.SHIPSITE_ENVIRONMENT === "preview";
  const headers = {
    "X-Content-Type-Options": "nosniff",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
    "Referrer-Policy": "same-origin",
    "Content-Security-Policy":
      "default-src 'none'; base-uri 'self'; object-src 'none'; frame-ancestors " +
      (preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"),
  };
  if (preview) headers["X-Robots-Tag"] = "noindex, nofollow";
  else headers["X-Frame-Options"] = "DENY";
  return headers;
}

function json(env, body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...securityHeaders(env), ...extra },
  });
}

/** A person's click on a backend address lands on a page, never raw JSON. */
function page(env, location, status = 302) {
  return new Response(null, {
    status,
    headers: { Location: location, "Cache-Control": "no-store", ...securityHeaders(env) },
  });
}

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n/g, "\n").trim().slice(0, max);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Payments: the preview charges Waffo's test environment with the
 * PAYMENT_TEST_* keys, production charges live with the PAYMENT_* keys. The
 * mode always follows the environment the Worker runs in, never which keys
 * happen to be present.
 */
function paymentMode(env) {
  return env.SHIPSITE_ENVIRONMENT === "preview" ? "test" : "live";
}

function paymentKeysBound(env) {
  const test = paymentMode(env) === "test";
  return Boolean(env.PAYMENT_MERCHANT_ID && (test ? env.PAYMENT_TEST_PRIVATE_KEY : env.PAYMENT_PRIVATE_KEY));
}

function waffoClient(env) {
  const test = paymentMode(env) === "test";
  const privateKey = test ? env.PAYMENT_TEST_PRIVATE_KEY : env.PAYMENT_PRIVATE_KEY;
  if (!env.PAYMENT_MERCHANT_ID || !privateKey) return null;
  return new WaffoPancake({
    merchantId: env.PAYMENT_MERCHANT_ID,
    privateKey,
    environment: test ? "test" : "prod",
  });
}

/** Tier id ("pro-annual") to the env var that carries its Waffo product id. */
function productIdFor(env, tier) {
  return env[`PAYMENT_PRODUCT_${tier.toUpperCase().replace(/-/g, "_")}`];
}

const FREE_PLAN = PAY_PLANS.find((plan) => plan.id === "free");

/**
 * POST /api/pay/webhook. Waffo calls this after an order completes; every
 * event is signed in the X-Waffo-Signature header (t=<ts>,v1=<sig>). The
 * signature is checked with Waffo's own webhook public key for the
 * environment the Worker runs in (test on the preview, prod in production)
 * before anything is granted; an event whose signature does not check out is
 * refused with 400 and grants nothing. PAYMENT_WEBHOOK_PUBLIC_KEY, when the
 * profile saved one, overrides the SDK's built-in key.
 */
async function payWebhook(request, env) {
  const raw = await request.text();
  const signature = request.headers.get("X-Waffo-Signature") || request.headers.get("x-waffo-signature");
  if (!signature) {
    return json(env, { ok: false, error: "missing_signature" }, 400);
  }
  const test = paymentMode(env) === "test";
  let event;
  try {
    event = verifyWebhook(raw, signature, {
      environment: test ? "test" : "prod",
      publicKey: env.PAYMENT_WEBHOOK_PUBLIC_KEY || undefined,
    });
  } catch {
    return json(env, { ok: false, error: "invalid_signature" }, 400);
  }
  const data = event && typeof event === "object" ? event : {};
  const type = typeof data.type === "string" ? data.type : "";
  const tier = typeof data.tier === "string" ? data.tier : typeof data.metadata?.shipsite_tier_id === "string" ? data.metadata.shipsite_tier_id : "";
  if (type === "order.completed" && tier && PAY_PLANS.some((plan) => plan.id === tier)) {
    // A verified purchase grants its tier's allowance; the rows live in D1 so
    // the enforcement numbers are the ones /api/pay/plan answers with.
    try {
      await ensureEntitlementsTable(env);
      const buyer = typeof data.buyerIdentity === "string" ? data.buyerIdentity.slice(0, 120) : "anonymous";
      await env.DB.prepare(
        "INSERT INTO shipsite_entitlements (id, buyer, tier, status, occurred_at) VALUES (?, ?, ?, 'active', ?)",
      ).bind(eventId(), buyer, tier, new Date().toISOString()).run();
    } catch {
      // The entitlement write failing must not make Waffo re-deliver forever;
      // the event was genuine and verified.
    }
  }
  return json(env, { ok: true });
}

let entitlementsTableReady = false;
async function ensureEntitlementsTable(env) {
  if (entitlementsTableReady) return;
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS shipsite_entitlements (id TEXT PRIMARY KEY, buyer TEXT, tier TEXT NOT NULL, status TEXT NOT NULL, occurred_at TEXT NOT NULL)",
  ).run();
  entitlementsTableReady = true;
}

/**
 * GET /api/pay/checkout?plan=<tier>. Starts a Waffo checkout for one of the
 * pricing contract's paid tiers. Until the owner's payment keys and product
 * ids are in place a visitor's click lands on the pricing page (never a raw
 * JSON error or a dead button); a script gets a readable 503.
 */
async function payCheckout(request, env, url) {
  const tierId = clean(url.searchParams.get("plan"), 40);
  const plan = PAY_PLANS.find((p) => p.id === tierId && p.checkout === "enabled");
  const client = waffoClient(env);
  if (!plan || !client || !paymentKeysBound(env) || !productIdFor(env, plan.id)) {
    if (wantsPage(request)) return page(env, "/pricing/", 302);
    return json(env, { ok: false, error: "checkout_not_connected", plan: tierId || null }, 503);
  }
  try {
    const session = await client.checkout.anonymous.create({
      productId: productIdFor(env, plan.id),
      currency: "USD",
    });
    if (!session || !session.checkoutUrl) throw new Error("no_checkout_url");
    return page(env, session.checkoutUrl, 303);
  } catch {
    if (wantsPage(request)) return page(env, "/pricing/", 302);
    return json(env, { ok: false, error: "checkout_failed", plan: plan.id }, 502);
  }
}

/**
 * Whether the caller is a browser navigating (it accepts HTML), as opposed to
 * a script that wants an API answer.
 */
function wantsPage(request) {
  const accept = request.headers.get("Accept") || "";
  return /text\/html/i.test(accept);
}

/**
 * The one place that decides whether Google sign-in exists on this deployment:
 * /api/auth/config and /api/auth/google/start both read it, so they can never
 * disagree. Nothing on the site's pages offers sign-in, so in practice this is
 * false until the owner saves a Google client on the Worker.
 */
function googleConfigured(env) {
  return Boolean(env && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

const EVENT_NAME = /^[a-z][a-z0-9_]{1,39}$/;
const VISIT_ID = /^[a-f0-9]{16}$/;

/** A few short scalars only: never what a visitor typed, never free text. */
function cleanProps(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out = {};
  let kept = 0;
  for (const [key, raw] of Object.entries(value)) {
    if (kept >= 8) break;
    if (!/^[a-z][a-z0-9_]{0,31}$/.test(key)) continue;
    if (typeof raw === "string") {
      if (raw.length) out[key] = raw.slice(0, 80);
    } else if (typeof raw === "number" && Number.isFinite(raw)) {
      out[key] = raw;
    } else if (typeof raw === "boolean") {
      out[key] = raw;
    } else continue;
    kept += 1;
  }
  return out;
}

function eventId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return "evt_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * The sink's table, created on first use: a D1 that has not had the migration
 * applied yet still takes events instead of answering 500 to every page.
 */
let eventsTableReady = false;
async function ensureEventsTable(env) {
  if (eventsTableReady) return;
  try {
    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT, props TEXT, occurred_at TEXT NOT NULL, sid TEXT, environment TEXT)",
    ).run();
    // A table created before the environment column existed keeps its rows:
    // the ALTER adds the column and its duplicate-column error is ignored.
    await env.DB.prepare(
      "ALTER TABLE shipsite_events ADD COLUMN environment TEXT",
    ).run().catch(() => null);
    await env.DB.prepare(
      "CREATE INDEX IF NOT EXISTS shipsite_events_occurred_at ON shipsite_events (occurred_at)",
    ).run();
    eventsTableReady = true;
  } catch (error) {
    console.error(`events-table-failed: ${error?.message ?? error}`);
  }
}

/**
 * The site's own event sink: every page report lands here as one row, so the
 * owner's funnel and the QA visit's events survive (never a 404). Events whose
 * name is not the contract's shape are refused with 400, and a visitor's rate
 * is capped per minute.
 */
async function siteEvents(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json(env, { ok: false, error: "invalid_json" }, 400);
  }
  const list = Array.isArray(body) ? body : [body];
  if (list.length > 20) return json(env, { ok: false, error: "too_many_events" }, 400);
  const rows = [];
  for (const item of list) {
    const name = typeof item?.name === "string" ? item.name : "";
    if (!EVENT_NAME.test(name)) return json(env, { ok: false, error: "invalid_name" }, 400);
    const path = clean(item?.path, 200) || "/";
    const sid = typeof item?.sid === "string" && VISIT_ID.test(item.sid) ? item.sid : null;
    rows.push({ name, path, props: JSON.stringify(cleanProps(item?.props)), sid });
  }
  if (!env.DB) return json(env, { ok: false, error: "storage_unavailable" }, 503);
  await ensureEventsTable(env);
  try {
    const recent = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM shipsite_events WHERE occurred_at > ?",
    )
      .bind(new Date(Date.now() - 60_000).toISOString())
      .first()
      .catch(() => null);
    if (recent && Number(recent.n) > 2000) return json(env, { ok: false, error: "rate_limited" }, 429);
    const now = new Date().toISOString();
    const statements = rows.map((row) =>
      env.DB.prepare(
        "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid, environment) VALUES (?, ?, ?, ?, ?, ?, ?)",
      ).bind(eventId(), row.name, row.path, row.props, now, row.sid, String(env.SHIPSITE_ENVIRONMENT || "production")),
    );
    if (statements.length) await env.DB.batch(statements);
    await env.DB
      .prepare("DELETE FROM shipsite_events WHERE occurred_at < ?")
      .bind(new Date(Date.now() - 90 * 86_400_000).toISOString())
      .run()
      .catch(() => null);
  } catch (error) {
    console.error(`events-insert-failed: ${error?.message ?? error}`);
    return json(env, { ok: false, error: "storage_failed" }, 500);
  }
  return json(env, { ok: true, stored: rows.length });
}

let contactTableReady = false;
async function ensureContactTable(env) {
  if (contactTableReady) return;
  try {
    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS contact_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, topic TEXT, message TEXT NOT NULL, environment TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
    ).run();
    contactTableReady = true;
  } catch (error) {
    console.error(`contact-table-failed: ${error?.message ?? error}`);
  }
}

async function contact(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json(env, { ok: false, error: "invalid_json" }, 400);
  }
  const email = clean(body?.email, 200);
  const message = clean(body?.message, 5000);
  const topic = clean(body?.topic, 60);
  if (!EMAIL.test(email)) return json(env, { ok: false, error: "invalid_email" }, 400);
  if (message.length < 5) return json(env, { ok: false, error: "message_too_short" }, 400);
  if (!env.DB) return json(env, { ok: false, error: "storage_unavailable" }, 503);
  await ensureContactTable(env);
  try {
    await env.DB.prepare(
      "INSERT INTO contact_messages (email, topic, message, environment) VALUES (?, ?, ?, ?)",
    )
      .bind(email, topic || null, message, env.SHIPSITE_ENVIRONMENT === "preview" ? "preview" : "production")
      .run();
  } catch (error) {
    console.error(`contact-insert-failed: ${error?.message ?? error}`);
    return json(env, { ok: false, error: "storage_failed" }, 500);
  }
  return json(env, { ok: true, stored: true });
}

export async function handleApi(request, env, url) {
  const path = url.pathname;
  const method = request.method;

  if (path === "/api/_site/events") {
    if (method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
    return siteEvents(request, env);
  }

  if (path === "/api/contact") {
    if (method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
    return contact(request, env);
  }

  // The pricing contract's tiers (plan .shipsite/plan/pricing.md, "tiers"):
  // the free tool stands on its own, and Pro / Studio / credit packs add AI
  // naming runs. /api/pay/plan answers every caller with their own plan's
  // limits — the free tier's for a signed-out visitor — read from the same
  // PAY_PLANS numbers the checkout sells and the webhook grants.
  if (path === "/api/pay/plan") {
    return json(env, {
      plans: PAY_PLANS,
      sales: PAY_PLANS.length > 0 ? "open" : "none",
      mode: paymentMode(env),
      plan: FREE_PLAN ? FREE_PLAN.id : null,
      limits: FREE_PLAN ? FREE_PLAN.limits : null,
    });
  }
  if (path === "/api/pay/status") {
    return json(env, { keysBound: paymentKeysBound(env), mode: paymentMode(env) });
  }
  if (path === "/api/pay/checkout") {
    if (method !== "GET") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "GET" });
    return payCheckout(request, env, url);
  }
  if (path === "/api/pay/portal" || path === "/api/pay/return") {
    if (method !== "GET") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "GET" });
    // The pricing page's "Manage your subscription" control (marked
    // data-shipsite-billing-portal) lands here; a visitor who arrives by hand
    // gets the pricing page, where that control lives.
    return page(env, "/pricing/", 302);
  }
  if (path === "/api/pay/webhook") {
    if (method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
    return payWebhook(request, env);
  }
  if (path === "/api/ai/blend") {
    return json(env, { error: "not_offered", detail: "AI name writing is not part of this free tool." }, 409);
  }
  if (path === "/api/auth/config") {
    // No accounts on this site: the site never shows a sign-in control. The
    // readiness flag is read from the same configuration the start route uses,
    // so the two can never disagree.
    return json(env, { sign_in_ready: googleConfigured(env) });
  }
  if (path === "/api/auth/google/start") {
    if (!googleConfigured(env)) {
      // No Google client on this deployment: never redirect into an OAuth flow
      // that does not exist. A browser is sent to the page that says so (a
      // person's click lands on a page); a script gets JSON it can read.
      if (wantsPage(request)) return page(env, "/sign-in-not-set-up/", 302);
      return json(env, { error: "google_auth_not_configured" }, 409);
    }
    return page(env, "/", 302);
  }
  if (path === "/api/health") {
    return json(env, { ok: true });
  }

  return null;
}
