// Google sign-in for the site's Worker: /api/auth/google/start,
// /api/auth/google/callback, /api/auth/me, /api/auth/logout.
//
// Accounts live in D1 (`accounts`); a session is a signed cookie
// (shipsite_session = accountId.expiry.HMAC-SHA256(key, accountId.expiry),
// HttpOnly) plus a readable hint cookie (shipsite_session_hint) the header's
// AccountArea checks before it asks /api/auth/me. The HMAC key is the Google
// client secret, already a Worker secret in both environments.

const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const SESSION_COOKIE = "shipsite_session";
const HINT_COOKIE = "shipsite_session_hint";
const SESSION_DAYS = 30;

export function googleConfigured(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function b64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(text) {
  const pad = text.length % 4 ? "=".repeat(4 - (text.length % 4)) : "";
  return atob(text.replace(/-/g, "+").replace(/_/g, "/") + pad);
}

// The session key is the site's own, not Google's: a buyer must be able to
// sign in with an email and a password while the owner's Google client is
// still being set up. A Worker secret wins when there is one; otherwise the
// key is generated once and kept in D1, next to the accounts it protects.
let secretsTableReady = false;
async function sessionSecret(env) {
  if (env.SESSION_SECRET) return String(env.SESSION_SECRET);
  if (!secretsTableReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS site_secrets (name TEXT PRIMARY KEY, value TEXT NOT NULL)").run();
    secretsTableReady = true;
  }
  const row = await env.DB.prepare("SELECT value FROM site_secrets WHERE name = 'session'").first();
  if (row?.value) return String(row.value);
  const secret = b64url(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.prepare("INSERT OR IGNORE INTO site_secrets (name, value) VALUES ('session', ?)").bind(secret).run();
  const kept = await env.DB.prepare("SELECT value FROM site_secrets WHERE name = 'session'").first();
  return String(kept?.value ?? secret);
}

async function hmacKey(env) {
  const secret = await sessionSecret(env);
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signSession(env, accountId) {
  const exp = String(Date.now() + SESSION_DAYS * 86400_000);
  const mac = b64url(await crypto.subtle.sign("HMAC", await hmacKey(env), new TextEncoder().encode(`${accountId}.${exp}`)));
  return `${accountId}.${exp}.${mac}`;
}

export async function readSession(request, env) {
  const header = request.headers.get("Cookie") ?? "";
  const raw = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  if (!raw) return null;
  const [accountId, exp, mac] = raw.slice(SESSION_COOKIE.length + 1).split(".");
  if (!accountId || !exp || !mac || Number(exp) < Date.now()) return null;
  const expected = b64url(await crypto.subtle.sign("HMAC", await hmacKey(env), new TextEncoder().encode(`${accountId}.${exp}`)));
  if (mac !== expected) return null;
  try {
    const row = await env.DB.prepare("SELECT id, email, name, picture, plan, subscription FROM accounts WHERE id = ?").bind(accountId).first();
    return row ?? null;
  } catch {
    return null;
  }
}

function wantsPage(request) {
  const accept = request.headers.get("Accept") ?? "";
  return accept.includes("text/html") && (request.headers.get("x-requested-with") ?? "").toLowerCase() !== "fetch";
}

function json(env, body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders } });
}

function page(env, location, status = 302, extraHeaders = {}) {
  return new Response(null, { status, headers: { location, ...extraHeaders } });
}

function safeReturnTo(url) {
  const target = url.searchParams.get("returnTo") ?? "/";
  if (!target.startsWith("/") || target.startsWith("//")) return "/";
  return target;
}

export function sessionCookies(value) {
  const common = `Path=/; Max-Age=${SESSION_DAYS * 86400}; Secure; HttpOnly; SameSite=Lax`;
  return [
    `${SESSION_COOKIE}=${value}; ${common}`,
    `${HINT_COOKIE}=1; Path=/; Max-Age=${SESSION_DAYS * 86400}; Secure; SameSite=Lax`,
  ];
}

async function ensureTable(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS accounts (
       id TEXT PRIMARY KEY,
       email TEXT NOT NULL UNIQUE,
       name TEXT,
       picture TEXT,
       plan TEXT NOT NULL DEFAULT 'free',
       subscription INTEGER NOT NULL DEFAULT 0,
       created_at TEXT NOT NULL,
       updated_at TEXT NOT NULL
     )`,
  ).run();
}

export async function authStart(request, env, url) {
  if (!googleConfigured(env)) {
    if (wantsPage(request)) return page(env, "/sign-in-not-set-up/", 302);
    return json(env, { error: "google_auth_not_configured" }, 409);
  }
  const returnTo = safeReturnTo(url);
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const redirectUri = `${url.origin}/api/auth/google/callback`;
  const authorize = new URL(GOOGLE_AUTH);
  authorize.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authorize.searchParams.set("redirect_uri", redirectUri);
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("scope", "openid email profile");
  authorize.searchParams.set("state", `${state}|${returnTo}`);
  authorize.searchParams.set("prompt", "select_account");
  return page(env, authorize.toString(), 302, {
    "set-cookie": `shipsite_oauth_state=${state}; Path=/; Max-Age=600; Secure; HttpOnly; SameSite=Lax`,
  });
}

export async function authCallback(request, env, url) {
  const error = url.searchParams.get("error");
  if (error) return page(env, `/?sign-in=cancelled`, 302);
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state") ?? "";
  const [state, returnToRaw] = stateParam.split("|");
  const cookie = request.headers.get("Cookie") ?? "";
  const stateCookie = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith("shipsite_oauth_state="));
  const returnTo = returnToRaw && returnToRaw.startsWith("/") && !returnToRaw.startsWith("//") ? returnToRaw : "/";
  if (!code || !state || !stateCookie || stateCookie.slice("shipsite_oauth_state=".length) !== state) {
    return page(env, "/?sign-in=failed", 302);
  }
  const tokenResponse = await fetch(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) return page(env, "/?sign-in=failed", 302);
  const token = await tokenResponse.json().catch(() => null);
  const claims = token?.id_token ? JSON.parse(fromB64url(String(token.id_token).split(".")[1])) : null;
  const email = String(claims?.email ?? "").toLowerCase();
  if (!email || claims?.email_verified === false) return page(env, "/?sign-in=failed", 302);
  await ensureTable(env);
  const now = new Date().toISOString();
  const accountId = `acct_${b64url(crypto.getRandomValues(new Uint8Array(12)))}`;
  const existing = await env.DB.prepare("SELECT id FROM accounts WHERE email = ?").bind(email).first();
  const accountIdFinal = existing?.id ?? accountId;
  if (existing?.id) {
    await env.DB.prepare("UPDATE accounts SET name = ?, picture = ?, updated_at = ? WHERE id = ?")
      .bind(claims.name ?? null, typeof claims.picture === "string" ? claims.picture : null, now, accountIdFinal).run();
  } else {
    await env.DB.prepare("INSERT INTO accounts (id, email, name, picture, plan, subscription, created_at, updated_at) VALUES (?, ?, ?, ?, 'free', 0, ?, ?)")
      .bind(accountIdFinal, email, claims.name ?? null, typeof claims.picture === "string" ? claims.picture : null, now, now).run();
  }
  return page(env, returnTo, 303, { "set-cookie": sessionCookies(await signSession(env, accountIdFinal)).join(", ") });
}

export async function authMe(request, env) {
  const account = await readSession(request, env);
  if (!account) return json(env, { signedIn: false }, 401);
  return json(env, {
    signedIn: true,
    user: { email: account.email, name: account.name, picture: account.picture },
    plan: account.plan ?? "free",
    subscription: account.subscription === 1,
  });
}

export async function authLogout(request, env) {
  const clear = [
    `${SESSION_COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`,
    `${HINT_COOKIE}=; Path=/; Max-Age=0; Secure; SameSite=Lax`,
    `shipsite_oauth_state=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`,
  ];
  if (wantsPage(request)) return page(env, "/", 303, { "set-cookie": clear.join(", ") });
  return json(env, { ok: true }, 200, { "set-cookie": clear.join(", ") });
}
