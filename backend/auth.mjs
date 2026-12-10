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

/**
 * The key that signs session cookies. Email-and-password sign-in has to work on
 * a Worker whose Google client is not saved yet, so the site's own
 * SESSION_SECRET comes first; the Google secret stays the fallback the live
 * accounts were signed with.
 */
function sessionSecret(env) {
  return env.SESSION_SECRET || env.GOOGLE_CLIENT_SECRET || "couple-name-generator-local-session-key";
}

async function hmacKey(env) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(sessionSecret(env)), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function signSession(env, accountId) {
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
  // Password sign-in arrived after the table: the column is added on use, and
  // an accounts table that already has it keeps its rows (the ALTER's
  // duplicate-column error is ignored).
  await env.DB.prepare("ALTER TABLE accounts ADD COLUMN password_hash TEXT").run().catch(() => null);
}

export async function authStart(request, env, url) {
  if (!googleConfigured(env)) {
    // Google is not saved on this Worker yet: send the visitor to the site's
    // own sign-in page, which signs them in with an email and a password and
    // carries the returnTo, instead of a dead end.
    const back = encodeURIComponent(safeReturnTo(url));
    if (wantsPage(request)) return page(env, `/sign-in/?returnTo=${back}`, 302);
    return json(env, { error: "google_auth_not_configured", sign_in: `/sign-in/?returnTo=${back}` }, 409);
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

/* ---------- Email-and-password sign-in ----------------
 * The site's own accounts, so a visitor can reach checkout on a Worker where
 * the Google client is not saved yet. A password is stored as PBKDF2-SHA256
 * with a random salt; the same D1 accounts row and the same signed session
 * cookie carry either way in. */

const PASSWORD_MIN = 8;
const PBKDF2_ITERATIONS = 60000;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64url(salt)}$${b64url(bits)}`;
}

async function passwordMatches(password, stored) {
  const [scheme, iterations, salt64, hash64] = String(stored || "").split("$");
  if (scheme !== "pbkdf2" || !iterations || !salt64 || !hash64) return false;
  const salt = Uint8Array.from(fromB64url(salt64), (char) => char.charCodeAt(0));
  const expected = fromB64url(hash64);
  const bits = await pbkdf2(password, salt, Number(iterations));
  if (bits.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < bits.length; i += 1) diff |= bits[i] ^ expected.charCodeAt(i);
  return diff === 0;
}

/** The /sign-in/ form (a browser) and a JSON caller both read here. */
async function readCredentials(request, url) {
  let email = "";
  let password = "";
  let returnTo = safeReturnTo(url);
  const type = String(request.headers.get("content-type") || "").toLowerCase();
  if (type.includes("application/json")) {
    const body = await request.json().catch(() => null);
    email = typeof body?.email === "string" ? body.email : "";
    password = typeof body?.password === "string" ? body.password : "";
    const back = typeof body?.returnTo === "string" ? body.returnTo : "";
    if (back.startsWith("/") && !back.startsWith("//")) returnTo = back;
  } else {
    const form = await request.formData().catch(() => null);
    email = String(form?.get("email") ?? "");
    password = String(form?.get("password") ?? "");
    const back = String(form?.get("returnTo") ?? "");
    if (back.startsWith("/") && !back.startsWith("//")) returnTo = back;
  }
  return { email: email.trim().toLowerCase(), password, returnTo };
}

function signInPageUrl(returnTo, error) {
  const params = new URLSearchParams({ returnTo });
  if (error) params.set("error", error);
  return `/sign-in/?${params.toString()}`;
}

async function startSession(env, accountId) {
  return sessionCookies(await signSession(env, accountId)).join(", ");
}

export async function authPasswordSignup(request, env, url) {
  if (request.method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
  const { email, password, returnTo } = await readCredentials(request, url);
  const asPage = wantsPage(request);
  if (!EMAIL_SHAPE.test(email)) {
    if (asPage) return page(env, signInPageUrl(returnTo, "invalid_email"), 303);
    return json(env, { ok: false, error: "invalid_email" }, 400);
  }
  if (password.length < PASSWORD_MIN) {
    if (asPage) return page(env, signInPageUrl(returnTo, "weak_password"), 303);
    return json(env, { ok: false, error: "weak_password", min_length: PASSWORD_MIN }, 400);
  }
  await ensureTable(env);
  const existing = await env.DB.prepare("SELECT id, password_hash FROM accounts WHERE email = ?").bind(email).first();
  if (existing?.password_hash) {
    if (asPage) return page(env, signInPageUrl(returnTo, "account_exists"), 303);
    return json(env, { ok: false, error: "account_exists" }, 409);
  }
  const now = new Date().toISOString();
  const hashed = await hashPassword(password);
  let accountId = existing?.id;
  if (accountId) {
    await env.DB.prepare("UPDATE accounts SET password_hash = ?, updated_at = ? WHERE id = ?").bind(hashed, now, accountId).run();
  } else {
    accountId = `acct_${b64url(crypto.getRandomValues(new Uint8Array(12)))}`;
    await env.DB.prepare(
      "INSERT INTO accounts (id, email, name, picture, plan, subscription, password_hash, created_at, updated_at) VALUES (?, ?, NULL, NULL, 'free', 0, ?, ?, ?)",
    ).bind(accountId, email, hashed, now, now).run();
  }
  const cookies = await startSession(env, accountId);
  if (asPage) return page(env, returnTo, 303, { "set-cookie": cookies });
  return json(env, { ok: true, signedIn: true, user: { email } }, 200, { "set-cookie": cookies });
}

export async function authPasswordSignin(request, env, url) {
  if (request.method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
  const { email, password, returnTo } = await readCredentials(request, url);
  const asPage = wantsPage(request);
  await ensureTable(env);
  const row = await env.DB.prepare("SELECT id, password_hash FROM accounts WHERE email = ?").bind(email).first();
  const valid = Boolean(row?.password_hash) && (await passwordMatches(password, row.password_hash));
  if (!valid) {
    if (asPage) return page(env, signInPageUrl(returnTo, "invalid_credentials"), 303);
    return json(env, { ok: false, error: "invalid_credentials" }, 401);
  }
  const cookies = await startSession(env, row.id);
  if (asPage) return page(env, returnTo, 303, { "set-cookie": cookies });
  return json(env, { ok: true, signedIn: true, user: { email } }, 200, { "set-cookie": cookies });
}
