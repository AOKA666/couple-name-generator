// The site's /api routes. worker.mjs calls handleApi() before it serves a
// static asset; a null answer means "not an API route, let the assets layer
// have it".
//
// The site is free: nothing is sold, so the payment routes the plan declared
// answer honestly (no plans, no checkout) instead of inventing a charge. The
// contact form is the one route that stores something, in D1.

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
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  if (path === "/api/_site/events") {
    if (method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
    return siteEvents(request, env);
  }

  if (path === "/api/contact") {
    if (method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
    return contact(request, env);
  }

  // The pricing contract's tiers. Payments are not connected on this
  // deployment yet (no provider keys), so the routes answer honestly: the
  // plans are listed with their contract amounts, and checkout says sales are
  // not set up instead of inventing a charge.
  const plans = [
    { id: "free", name: "Free", price_usd: 0, billing_period: null, runs_per_month: null, description: "Browser-side blending, unlimited, on the visitor's device." },
    { id: "pro", name: "Pro", price_usd: 9, billing_period: "month", runs_per_month: 240, intro_offer: { price_usd: 2, first_period: "month", label: "$2 first month, then $9/month" } },
    { id: "pro-yearly", name: "Pro (yearly)", price_usd: 90, billing_period: "year", runs_per_month: 240, savings_usd_per_year: 18 },
    { id: "studio", name: "Studio", price_usd: 19, billing_period: "month", runs_per_month: 640 },
    { id: "studio-yearly", name: "Studio (yearly)", price_usd: 190, billing_period: "year", runs_per_month: 640, savings_usd_per_year: 38 },
    { id: "pack-100", name: "One-off pack — 100 runs", price_usd: 6, billing_period: "one-time", runs_total: 100 },
    { id: "pack-300", name: "One-off pack — 300 runs", price_usd: 15, billing_period: "one-time", runs_total: 300 },
  ];
  const paymentsConfigured = Boolean(env.PAYMENT_PROVIDER && (env.PAYMENT_PRIVATE_KEY || env.PAYMENT_API_KEY));
  if (path === "/api/pay/plan") {
    return json(env, { plans, sales: paymentsConfigured ? "live" : "not_set_up", mode: paymentsConfigured ? "live" : "test" });
  }
  if (path === "/api/pay/status") {
    return json(env, { keysBound: paymentsConfigured, mode: paymentsConfigured ? "live" : "test" });
  }
  if (path === "/api/pay/checkout" || path === "/api/pay/portal" || path === "/api/pay/return") {
    // No provider keys on this deployment: a person is sent to the page that
    // says so (a click lands on a page, never raw JSON); a script gets JSON.
    if (!paymentsConfigured) {
      if (wantsPage(request)) return page(env, "/sign-in-not-set-up/", 302);
      return json(env, { error: "checkout_not_configured", detail: "Sales are not set up on this deployment yet." }, 409);
    }
    return page(env, "/pricing/", 302);
  }
  if (path === "/api/pay/webhook") {
    return json(env, { ok: true, ignored: paymentsConfigured ? undefined : "no_keys" });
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
