// Email-and-password sign-in for the site's Worker.
//
// The owner's Google client may not be set up yet, but a buyer still has to
// sign in before a checkout starts. This is the site's own account form: the
// password is hashed with PBKDF2-SHA256 and a per-account salt, kept in D1,
// and the session is the same signed cookie the Google flow writes.

import { signSession, sessionCookies } from "./auth.mjs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD = 8;
const ITERATIONS = 100000;

function json(env, body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders },
  });
}

function b64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function fromB64(text) {
  const pad = text.length % 4 ? "=".repeat(4 - (text.length % 4)) : "";
  return atob(text + pad);
}

async function ensureTables(env) {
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
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS email_credentials (
       email TEXT PRIMARY KEY,
       password_hash TEXT NOT NULL,
       salt TEXT NOT NULL,
       iterations INTEGER NOT NULL,
       created_at TEXT NOT NULL
     )`,
  ).run();
}

async function hashPassword(password, saltB64, iterations) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new Uint8Array(fromB64(saltB64)), iterations, hash: "SHA-256" },
    key,
    256,
  );
  return b64(bits);
}

function sameSecret(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function readBody(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase().slice(0, 160) : "";
}

async function register(request, env) {
  const body = await readBody(request);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  if (!EMAIL.test(email)) return json(env, { ok: false, error: "invalid_email" }, 400);
  if (password.length < MIN_PASSWORD) return json(env, { ok: false, error: "weak_password" }, 400);
  await ensureTables(env);
  const existing = await env.DB.prepare("SELECT id FROM accounts WHERE email = ?").bind(email).first();
  if (existing) return json(env, { ok: false, error: "email_taken" }, 409);
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO accounts (id, email, name, picture, plan, subscription, created_at, updated_at) VALUES (?, ?, ?, NULL, 'free', 0, ?, ?)",
  ).bind(id, email, name || null, now, now).run();
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await hashPassword(password, salt, ITERATIONS);
  await env.DB.prepare(
    "INSERT INTO email_credentials (email, password_hash, salt, iterations, created_at) VALUES (?, ?, ?, ?, ?)",
  ).bind(email, hash, salt, ITERATIONS, now).run();
  const cookie = sessionCookies(await signSession(env, id)).join(", ");
  return json(env, { ok: true, user: { email, name: name || null, plan: "free" } }, 200, { "set-cookie": cookie });
}

async function login(request, env) {
  const body = await readBody(request);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (!EMAIL.test(email) || !password) return json(env, { ok: false, error: "invalid_credentials" }, 401);
  await ensureTables(env);
  const credential = await env.DB.prepare(
    "SELECT password_hash, salt, iterations FROM email_credentials WHERE email = ?",
  ).bind(email).first();
  if (!credential) return json(env, { ok: false, error: "invalid_credentials" }, 401);
  const hash = await hashPassword(password, credential.salt, credential.iterations || ITERATIONS);
  if (!sameSecret(hash, credential.password_hash)) return json(env, { ok: false, error: "invalid_credentials" }, 401);
  const account = await env.DB.prepare(
    "SELECT id, email, name, picture, plan, subscription FROM accounts WHERE email = ?",
  ).bind(email).first();
  if (!account) return json(env, { ok: false, error: "invalid_credentials" }, 401);
  const cookie = sessionCookies(await signSession(env, account.id)).join(", ");
  return json(env, { ok: true, user: { email: account.email, name: account.name, plan: account.plan } }, 200, { "set-cookie": cookie });
}

/**
 * The site's own email sign-in. Returns null for a path this module does not
 * answer, so the router can carry on.
 */
export async function emailAuth(request, env, url) {
  const path = url.pathname;
  if (path === "/api/auth/email/register") {
    if (request.method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405);
    return register(request, env);
  }
  if (path === "/api/auth/email/login") {
    if (request.method !== "POST") return json(env, { ok: false, error: "method_not_allowed" }, 405);
    return login(request, env);
  }
  return null;
}
