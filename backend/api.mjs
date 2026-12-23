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

import { googleConfigured, authStart, authCallback, authMe, authLogout } from "./auth.mjs";
import { payStatus, payPlans, payCheckout, payReturn, payPortal, payWebhook } from "./pay.mjs";
import { recentResults } from "./stats.mjs";
import { settleClientEvents } from "./trial-task.mjs";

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
export async function ensureEventsTable(env) {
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
    // trial_task is server-only: it is the site's settled job measurement
    // (backend/trial-task.mjs), never something a browser may post.
    if (name === "trial_task") return json(env, { ok: false, error: "reserved_name" }, 400);
    const path = clean(item?.path, 200) || "/";
    const sid = typeof item?.sid === "string" && VISIT_ID.test(item.sid) ? item.sid : null;
    const propsObj = cleanProps(item?.props);
    rows.push({ name, path, propsObj, props: JSON.stringify(propsObj), sid });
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
    // Settle the trial jobs these reports carried (server-only, best-effort).
    await settleClientEvents(env, rows);
    // Page-event retention stays 90 days; the settled trial_task rows are
    // exempt, so a settled job's measurement record survives it.
    await env.DB
      .prepare("DELETE FROM shipsite_events WHERE occurred_at < ? AND name != 'trial_task'")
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
      "CREATE TABLE IF NOT EXISTS shipsite_contact_messages (id TEXT PRIMARY KEY, path TEXT, payload TEXT NOT NULL, environment TEXT NOT NULL DEFAULT 'production', created_at TEXT NOT NULL DEFAULT (datetime('now')))",
    ).run();
    contactTableReady = true;
  } catch (error) {
    console.error(`contact-table-failed: ${error?.message ?? error}`);
  }
}

function contactMessageId() {
  const hex = "0123456789abcdef";
  let id = "msg_";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  for (const byte of bytes) id += hex[byte >> 4] + hex[byte & 15];
  return id;
}

async function contact(request, env, url) {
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
      "INSERT INTO shipsite_contact_messages (id, path, payload, environment) VALUES (?, ?, ?, ?)",
    )
      .bind(
        contactMessageId(),
        clean(url?.pathname ?? "/contact", 300) || "/contact",
        JSON.stringify({ name: clean(body?.name, 120) || null, email, topic: topic || null, message }),
        env.SHIPSITE_ENVIRONMENT === "preview" ? "preview" : "production",
      )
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
    return contact(request, env, url);
  }

  // Payments (Waffo) — the pricing contract's tiers, sold with the keys and
  // product ids each environment's wrangler.toml records.
  if (path === "/api/stats/recent") {
    // The site's own counter: how many results the tools produced in the last
    // seven days, read from the events table. Never a made-up number.
    const stats = await recentResults(env);
    return new Response(JSON.stringify(stats), {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
  }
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
    // The readiness flag is read from the same configuration the start route
    // uses (auth.mjs's googleConfigured), so the two can never disagree.
    return json(env, { sign_in_ready: googleConfigured(env) });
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
  if (path === "/api/health") {
    return json(env, { ok: true });
  }

  return null;
}
