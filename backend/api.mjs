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

  if (path === "/api/contact") {
    if (method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
    return contact(request, env);
  }

  // Analytics beacon: the pages post here; nothing is stored beyond this.
  if (path === "/api/_site/events") {
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store", ...securityHeaders(env) } });
  }

  // The site sells nothing: the pricing contract has no tiers, and these
  // routes say so in the way their caller can read.
  if (path === "/api/pay/plan") {
    return json(env, { plans: [], sales: "none", mode: "test" });
  }
  if (path === "/api/pay/status") {
    return json(env, { keysBound: false, mode: "test" });
  }
  if (path === "/api/pay/checkout" || path === "/api/pay/portal" || path === "/api/pay/return") {
    // A visitor who lands here by hand gets the pricing page, not JSON.
    return page(env, "/pricing/");
  }
  if (path === "/api/pay/webhook") {
    return json(env, { ok: true, ignored: "no_sales" });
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
