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

async function hmacKey(env) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(env.GOOGLE_CLIENT_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function signSession(env, accountId) {
  const exp = String(Date.now() + SESSION_DAYS * 86400_000);
  const mac = b64url(await crypto.subtle.sign("HMAC", await hmacKey(env), new TextEncoder().encode(`${accountId}.${exp}`)));
  return `${accountId}.${exp}.${mac}`;
}

function timingSafeEqualStr(a, b) {
  const encoder = new TextEncoder();
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  if (bytesA.length !== bytesB.length) return false;
  let diff = 0;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

export async function readSession(request, env) {
  if (!env.GOOGLE_CLIENT_SECRET) return null;
  const header = request.headers.get("Cookie") ?? "";
  const raw = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  if (!raw) return null;
  const [accountId, exp, mac] = raw.slice(SESSION_COOKIE.length + 1).split(".");
  if (!accountId || !exp || !mac || Number(exp) < Date.now()) return null;
  const expected = b64url(await crypto.subtle.sign("HMAC", await hmacKey(env), new TextEncoder().encode(`${accountId}.${exp}`)));
  if (!timingSafeEqualStr(mac, expected)) return null;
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

function buildHeaders(base, cookies = []) {
  const headers = new Headers(base);
  for (const cookie of cookies) {
    headers.append("set-cookie", cookie);
  }
  return headers;
}

function json(env, body, status = 200, extraHeaders = {}, cookies = []) {
  return new Response(JSON.stringify(body), {
    status,
    headers: buildHeaders({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders }, cookies),
  });
}

function page(env, location, status = 302, extraHeaders = {}, cookies = []) {
  return new Response(null, {
    status,
    headers: buildHeaders({ location, ...extraHeaders }, cookies),
  });
}

function safeReturnPath(value) {
  if (typeof value !== "string" || value.length > 512) return "/";
  if (!/^\/(?![\/\\])/.test(value) || /[\\\s\u0000-\u001f\u007f]|%5c/i.test(value) || /^\/%2f/i.test(value)) {
    return "/";
  }
  return value;
}

function safeReturnTo(url) {
  return safeReturnPath(url.searchParams.get("returnTo") ?? "/");
}

function sessionCookies(value) {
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
    if (wantsPage(request)) return page(env, "/?sign-in=unavailable", 302);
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
  const sep = stateParam.indexOf("|");
  const state = sep === -1 ? stateParam : stateParam.slice(0, sep);
  const returnToRaw = sep === -1 ? "" : stateParam.slice(sep + 1);
  const cookie = request.headers.get("Cookie") ?? "";
  const stateCookie = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith("shipsite_oauth_state="));
  const returnTo = safeReturnPath(returnToRaw);
  if (!code || !state || !stateCookie || !timingSafeEqualStr(stateCookie.slice("shipsite_oauth_state=".length), state)) {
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
  let claims = null;
  try {
    const token = await tokenResponse.json();
    const parts = String(token?.id_token ?? "").split(".");
    if (parts.length < 2 || !parts[1]) return page(env, "/?sign-in=failed", 302);
    claims = JSON.parse(fromB64url(parts[1]));
  } catch {
    return page(env, "/?sign-in=failed", 302);
  }
  const email = String(claims?.email ?? "").toLowerCase();
  if (!email || claims?.email_verified === false) return page(env, "/?sign-in=failed", 302);
  let accountIdFinal;
  try {
    await ensureTable(env);
    const now = new Date().toISOString();
    const accountId = `acct_${b64url(crypto.getRandomValues(new Uint8Array(12)))}`;
    const existing = await env.DB.prepare("SELECT id FROM accounts WHERE email = ?").bind(email).first();
    accountIdFinal = existing?.id ?? accountId;
    if (existing?.id) {
      await env.DB.prepare("UPDATE accounts SET name = ?, picture = ?, updated_at = ? WHERE id = ?")
        .bind(claims.name ?? null, typeof claims.picture === "string" ? claims.picture : null, now, accountIdFinal).run();
    } else {
      await env.DB.prepare("INSERT INTO accounts (id, email, name, picture, plan, subscription, created_at, updated_at) VALUES (?, ?, ?, ?, 'free', 0, ?, ?)")
        .bind(accountIdFinal, email, claims.name ?? null, typeof claims.picture === "string" ? claims.picture : null, now, now).run();
    }
    try {
      const entitlement = await env.DB.prepare(
        "SELECT tier_id FROM entitlements WHERE email = ? AND active = 1",
      ).bind(email).first();
      if (entitlement?.tier_id) {
        const tierId = String(entitlement.tier_id);
        const recurring = !tierId.startsWith("pack-");
        await env.DB.prepare("UPDATE accounts SET plan = ?, subscription = ?, updated_at = ? WHERE id = ?")
          .bind(tierId, recurring ? 1 : 0, now, accountIdFinal).run();
      }
    } catch {
      // Billing table may not exist yet; ignore.
    }
  } catch {
    return page(env, "/?sign-in=failed", 302);
  }
  return page(env, returnTo, 303, {}, sessionCookies(await signSession(env, accountIdFinal)));
}

export async function authMe(request, env) {
  const account = await readSession(request, env);
  // "Not signed in" is a normal state, not an error: the contract answers
  // {user: null} for a visitor without a session, so the page never carries a
  // failed request (a 401 here logged a console error on every page load).
  if (!account) return json(env, { signedIn: false, user: null });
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
  if (wantsPage(request)) return page(env, "/", 303, {}, clear);
  return json(env, { ok: true }, 200, {}, clear);
}
