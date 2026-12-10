// The site's /api routes. worker.mjs calls handleApi() before it serves a
// static asset; a null answer means "not an API route, let the assets layer
// have it".
//
// Google sign-in and Waffo payments live in auth.mjs and pay.mjs; this file
// routes, plus the contact form and the event sink (the routes that store
// something in D1).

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

import {
  googleConfigured,
  authStart,
  authCallback,
  authMe,
  authLogout,
  authPasswordSignup,
  authPasswordSignin,
} from "./auth.mjs";
import { payStatus, payPlans, payCheckout, payReturn, payPortal, payWebhook } from "./pay.mjs";

/**
 * Whether the caller is a browser navigating (it accepts HTML), as opposed to
 * a script that wants an API answer.
 */
function wantsPage(request) {
  const accept = request.headers.get("Accept") || "";
  return /text\/html/i.test(accept);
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

/**
 * GET /api/stats — the real numbers the site may show as proof. Today that is
 * one: how many blends the tool ran in the last 7 days in this environment,
 * counted from the event sink's own rows (nothing is invented, and the two
 * environments never share a count).
 */
async function siteStats(env) {
  if (!env.DB) return json(env, { ok: true, window_days: 7, blends_7d: null });
  await ensureEventsTable(env);
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const environment = String(env.SHIPSITE_ENVIRONMENT || "production");
  try {
    const row = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'result' AND occurred_at > ? AND environment = ?",
    )
      .bind(since, environment)
      .first();
    return json(
      env,
      { ok: true, window_days: 7, blends_7d: Number(row?.n ?? 0), environment },
      200,
      { "Cache-Control": "public, max-age=300" },
    );
  } catch (error) {
    console.error(`stats-failed: ${error?.message ?? error}`);
    return json(env, { ok: true, window_days: 7, blends_7d: null });
  }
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

  // Payments (Waffo) — the pricing contract's tiers, sold with the keys and
  // product ids each environment's wrangler.toml records.
  if (path === "/api/pay/plan") return payPlans(request, env);
  if (path === "/api/pay/status") return payStatus(env);
  if (path === "/api/pay/checkout") return payCheckout(request, env, url);
  if (path === "/api/pay/portal") return payPortal(request, env, url);
  if (path === "/api/pay/return") return payReturn(request, env, url);
  if (path === "/api/pay/webhook") return payWebhook(request, env);
  if (path === "/api/ai/blend") {
    return json(env, { error: "not_offered", detail: "AI name writing is not part of this free tool." }, 409);
  }
  if (path === "/api/auth/config") {
    // The site's own email-and-password sign-in needs nothing but the D1
    // binding (accounts table + session cookie), so it is ready whenever the
    // database is. Google sign-in joins it once the owner's client is on the
    // Worker, and google_ready reports that separately so the /sign-in/ page
    // shows the Google control only when it can actually work.
    return json(env, {
      sign_in_ready: Boolean(env.DB),
      password_ready: Boolean(env.DB),
      google_ready: googleConfigured(env),
    });
  }
  if (path === "/api/auth/google/start") {
    if (method !== "GET" && method !== "HEAD") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "GET" });
    return authStart(request, env, url);
  }
  if (path === "/api/auth/google/callback") {
    return authCallback(request, env, url);
  }
  if (path === "/api/auth/me") {
    return authMe(request, env);
  }
  if (path === "/api/auth/logout") {
    if (method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
    return authLogout(request, env);
  }
  if (path === "/api/auth/password/signup") {
    if (method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
    return authPasswordSignup(request, env, url);
  }
  if (path === "/api/auth/password/signin") {
    if (method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
    return authPasswordSignin(request, env, url);
  }
  // The site's own proof line (the pricing page): a real count of blends run
  // in the last 7 days, read from this environment's event rows. Never an
  // estimate — a missing table or binding answers null, not a number.
  if (path === "/api/stats") return siteStats(env);
  if (path === "/api/health") {
    return json(env, { ok: true });
  }

  return null;
}
