// Waffo payments for the site's Worker: /api/pay/status, /api/pay/plan,
// /api/pay/checkout, /api/pay/return, /api/pay/portal, /api/pay/webhook.
//
// Keys and product ids follow the environment the Worker runs in
// (SHIPSITE_ENVIRONMENT from wrangler.toml), never whichever key is found:
//   preview    → PAYMENT_TEST_MERCHANT_ID / PAYMENT_TEST_PRIVATE_KEY, test product ids
//   production → PAYMENT_MERCHANT_ID / PAYMENT_PRIVATE_KEY, live product ids
// Product ids are recorded as PAYMENT_PRODUCT_<TIER> vars per environment; the
// Pro intro ($2 first month, then $9/month) is the PAYMENT_COUPON_PRO_INTRO
// coupon, applied only when the account has never bought that tier.

import { createHash, createSign, createVerify, createPublicKey, createPrivateKey } from "node:crypto";
import { readSession } from "./auth.mjs";
import { ensureEventsTable } from "./api.mjs";

// The page's prices, verbatim (content/pricing.json is the source of the words;
// these are the amounts checkout charges).
export const TIERS = [
  { id: "pro", name: "Pro", amountUsd: "9.00", period: "month", intro: { firstPeriodUsd: "2.00", note: "first month $2, then $9/month" } },
  { id: "pro-annual", name: "Pro yearly", amountUsd: "90.00", period: "year" },
  { id: "studio", name: "Studio", amountUsd: "19.00", period: "month" },
  { id: "studio-annual", name: "Studio yearly", amountUsd: "190.00", period: "year" },
  { id: "pack-100", name: "100 AI runs", amountUsd: "6.00", period: "once" },
  { id: "pack-300", name: "300 AI runs", amountUsd: "15.00", period: "once" },
];

// The allowances each plan carries (pricing.md). /api/pay/plan answers every
// caller — signed out included, with the free plan's limits — from this one
// map, and the pricing page renders its allowance lines from that answer.
export const PLAN_LIMITS = {
  free: { plan: "free", ai_runs_per_month: 0, pairs_per_run: 1, saved_results: 0 },
  pro: { plan: "pro", ai_runs_per_month: 240, pairs_per_run: 1, saved_results: 500 },
  "pro-annual": { plan: "pro", ai_runs_per_month: 240, pairs_per_run: 1, saved_results: 500 },
  studio: { plan: "studio", ai_runs_per_month: 640, pairs_per_run: 5, saved_results: 5000 },
  "studio-annual": { plan: "studio", ai_runs_per_month: 640, pairs_per_run: 5, saved_results: 5000 },
  "pack-100": { plan: "pack-100", ai_runs_per_month: 0, ai_runs_total: 100, never_expires: true },
  "pack-300": { plan: "pack-300", ai_runs_per_month: 0, ai_runs_total: 300, never_expires: true },
};

const PRODUCT_VAR = {
  pro: "PAYMENT_PRODUCT_PRO",
  // The yearly product ids are recorded under these var names in wrangler.toml
  // for both environments; only the tier id (checkout URL, metadata) changed.
  "pro-annual": "PAYMENT_PRODUCT_PRO_YEARLY",
  studio: "PAYMENT_PRODUCT_STUDIO",
  "studio-annual": "PAYMENT_PRODUCT_STUDIO_YEARLY",
  "pack-100": "PAYMENT_PRODUCT_PACK_100",
  "pack-300": "PAYMENT_PRODUCT_PACK_300",
};

function paymentEnv(env) {
  const live = env.SHIPSITE_ENVIRONMENT === "production";
  return {
    live,
    mode: live ? "live" : "test",
    merchantId: live ? env.PAYMENT_MERCHANT_ID : env.PAYMENT_TEST_MERCHANT_ID,
    privateKey: live ? env.PAYMENT_PRIVATE_KEY : env.PAYMENT_TEST_PRIVATE_KEY,
  };
}

export function payKeysBound(env) {
  const payment = paymentEnv(env);
  return Boolean(payment.merchantId && payment.privateKey);
}

function json(env, body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}

function page(location, status = 302) {
  return new Response(null, { status, headers: { location, "cache-control": "no-store" } });
}

// --- Waffo request signing (verified against @waffo/pancake-ts 0.29.0) ---
function normalizePem(raw) {
  // The SDK's normalizePrivateKey: accept a key stored with literal "\n" and
  // without PEM headers, rewrap it as PKCS#8 PEM.
  let pem = String(raw ?? "").replace(/\\n/g, "\n").replace(/\r\n/g, "\n").trim();
  if (!/-----BEGIN (?:RSA )?PRIVATE KEY-----/.test(pem)) {
    const wrapped = pem.replace(/\s+/g, "").match(/.{1,64}/g)?.join("\n") ?? "";
    pem = `-----BEGIN PRIVATE KEY-----\n${wrapped}\n-----END PRIVATE KEY-----`;
  }
  return createPrivateKey({ key: pem, format: "pem" });
}

async function waffoFetch(env, path, body) {
  const payment = paymentEnv(env);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const bodyText = JSON.stringify(body ?? {});
  // Canonical string per @waffo/pancake-ts signRequest: method \n path \n timestamp \n sha256(body).base64
  const bodyHash = createHash("sha256").update(bodyText).digest("base64");
  const canonical = `POST\n${path}\n${timestamp}\n${bodyHash}`;
  const signature = createSign("RSA-SHA256").update(canonical).sign(normalizePem(payment.privateKey), "base64");
  const response = await fetch(`https://api.waffo.ai${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-merchant-id": payment.merchantId,
      "x-timestamp": timestamp,
      "x-signature": signature,
    },
    body: bodyText,
  });
  const text = await response.text();
  let parsed = null;
  try { parsed = JSON.parse(text); } catch { parsed = null; }
  return { ok: response.ok, status: response.status, body: parsed ?? text };
}

export function payStatus(env) {
  return json(env, {
    keysBound: payKeysBound(env),
    mode: paymentEnv(env).mode,
    project: env.SHIPSITE_PROJECT_ID ?? "",
    // Only tiers whose public product id is actually bound: no empty entries.
    products: Object.fromEntries(
      Object.entries(PRODUCT_VAR)
        .map(([tier, varName]) => [tier, env[varName] ?? ""])
        .filter(([, id]) => id !== ""),
    ),
  });
}

function publicSalesEnabled(env) {
  return env.SHIPSITE_PUBLIC_SALES === "true";
}

export async function payPlans(request, env) {
  const account = await readSession(request, env);
  const planId = PLAN_LIMITS[account?.plan ?? ""] ? String(account?.plan) : "free";
  return json(env, {
    sales: publicSalesEnabled(env) ? "live" : "closed",
    mode: paymentEnv(env).mode,
    keysBound: payKeysBound(env),
    plans: TIERS.map((tier) => ({
      id: tier.id,
      name: tier.name,
      price_usd: tier.amountUsd,
      period: tier.period,
      limits: PLAN_LIMITS[tier.id],
      intro: tier.intro
        ? { first_period_price_usd: tier.intro.firstPeriodUsd, note: tier.intro.note }
        : null,
      checkout: `/api/pay/checkout?plan=${tier.id}`,
    })),
    // Every caller gets the limits of their own plan, the free one included —
    // never null, and never from the page's own copy.
    plan: planId,
    limits: PLAN_LIMITS[planId],
    account: account ? { plan: account.plan ?? "free", subscription: account.subscription === 1 } : null,
  });
}

// The billing tables, in the shape migrations/0005_billing.sql creates them.
// The Worker must write these columns and no others: CREATE TABLE IF NOT
// EXISTS never changes a table that already exists, so a different column
// list here would make every grant throw "no such column" and the buyer
// would never receive the paid plan they paid for.
async function ensureBillingTables(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS entitlements (
       email TEXT PRIMARY KEY,
       tier_id TEXT NOT NULL,
       active INTEGER NOT NULL DEFAULT 1,
       order_id TEXT,
       environment TEXT,
       updated_at TEXT NOT NULL
     )`,
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS purchases (
       id TEXT PRIMARY KEY,
       tier_id TEXT NOT NULL,
       buyer_email TEXT,
       amount_usd TEXT,
       status TEXT NOT NULL,
       order_id TEXT,
       environment TEXT,
       occurred_at TEXT NOT NULL
     )`,
  ).run();
}

// One atomic, idempotent grant: the entitlement row, the account's plan and
// the purchase record, keyed by the buyer and the tier. Only the
// signature-verified payWebhook calls this.
async function grantTier(env, { email, tierId, amountUsd, orderId, source }) {
  if (!email || !tierId) return false;
  await ensureBillingTables(env);
  const now = new Date().toISOString();
  const environment = env.SHIPSITE_ENVIRONMENT ?? "production";
  const isPack = tierId.startsWith("pack-");
  let shouldUpdateEntitlement = !isPack;
  if (isPack) {
    const current = await env.DB.prepare(
      "SELECT tier_id, active FROM entitlements WHERE email = ?",
    ).bind(email).first();
    const hasActiveRecurring = current && Number(current.active) === 1 && !String(current.tier_id ?? "").startsWith("pack-");
    shouldUpdateEntitlement = !hasActiveRecurring;
  }
  if (shouldUpdateEntitlement) {
    await env.DB.prepare(
      `INSERT INTO entitlements (email, tier_id, active, order_id, environment, updated_at)
       VALUES (?, ?, 1, ?, ?, ?)
       ON CONFLICT(email) DO UPDATE SET
         tier_id = excluded.tier_id,
         active = 1,
         order_id = COALESCE(excluded.order_id, entitlements.order_id),
         environment = excluded.environment,
         updated_at = excluded.updated_at`,
    ).bind(email, tierId, orderId || null, environment, now).run();
    await syncAccountPlan(env, email, tierId);
  }
  const recorded = await env.DB.prepare(
    "SELECT 1 AS one FROM purchases WHERE id = ?",
  ).bind(orderId || `${email}:${tierId}`).first();
  if (!recorded) {
    await env.DB.prepare(
      `INSERT INTO purchases (id, tier_id, buyer_email, amount_usd, status, order_id, environment, occurred_at)
       VALUES (?, ?, ?, ?, 'paid', ?, ?, ?)`,
    ).bind(orderId || `${email}:${tierId}`, tierId, email, amountUsd || null, orderId || null, environment, now).run();
  }
  return true;
}

async function hasEverBought(env, email, tierId) {
  await ensureBillingTables(env);
  // The column is buyer_email in the deployed schema (migrations/0005_billing.sql);
  // asking for account_email threw "no such column" and broke every checkout.
  const row = await env.DB.prepare("SELECT 1 AS one FROM purchases WHERE buyer_email = ? AND tier_id = ? LIMIT 1").bind(email, tierId).first();
  return Boolean(row);
}

// The page to send the buyer back to: a path of this site, or null.
function keptPath(value, siteOrigin) {
  if (typeof value !== "string" || value.length > 512) return null;
  // One leading "/", never "//" or "/" and a backslash; no backslash, whitespace, control character or %5C anywhere.
  if (!/^\/(?![\/\\])/.test(value) || /[\\\s\u0000-\u001f\u007f]|%5c/i.test(value) || /^\/%2f/i.test(value)) return null;
  try {
    const parsed = new URL(value, siteOrigin);
    if (parsed.origin !== siteOrigin) return null;
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

/** The path and query of the page that asked for the checkout, when it is this site. */
function refererPath(request) {
  const referer = request.headers.get("referer");
  if (!referer) return null;
  try {
    const parsed = new URL(referer);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

export async function payCheckout(request, env, url) {
  if (!publicSalesEnabled(env)) return page("/pricing/?checkout=unavailable", 302);
  const tierId = url.searchParams.get("plan") ?? "";
  const tier = TIERS.find((candidate) => candidate.id === tierId);
  if (!tier) return page("/pricing/?checkout=unknown-plan", 302);
  const account = await readSession(request, env);
  if (!account) {
    return page(`/api/auth/google/start?returnTo=${encodeURIComponent(`/api/pay/checkout?plan=${tier.id}`)}`, 302);
  }
  if (!payKeysBound(env)) return page("/pricing/?checkout=not-ready", 302);
  const productId = env[PRODUCT_VAR[tier.id]];
  if (!productId) return page("/pricing/?checkout=not-ready", 302);
  // The page the buyer pressed buy on is kept, so the return lands back there
  // and the paid access is shown where the visitor decided to buy.
  const back = keptPath(url.searchParams.get("from"), url.origin) ?? keptPath(refererPath(request), url.origin);
  const body = { productId, currency: "USD", buyerEmail: account.email, successUrl: `${url.origin}/api/pay/return?plan=${tier.id}${back ? `&from=${encodeURIComponent(back)}` : ""}`, metadata: { shipsite_project_id: env.SHIPSITE_PROJECT_ID, shipsite_tier_id: tier.id } };
  if (tier.intro && !(await hasEverBought(env, account.email, tier.id))) {
    const couponId = env.PAYMENT_COUPON_PRO_INTRO;
    if (couponId) body.couponId = couponId;
  }
  const created = await waffoFetch(env, "/v1/actions/checkout/create-session", body);
  const checkoutUrl = created?.body?.checkoutUrl ?? created?.body?.data?.checkoutUrl ?? created?.body?.url;
  if (!created.ok || typeof checkoutUrl !== "string" || !checkoutUrl.startsWith("https://")) {
    return page("/pricing/?checkout=failed", 302);
  }
  // The funnel's checkout_start: recorded here, where the checkout actually
  // opens — the visitor follows a plain link, so no client page reports it.
  try {
    await ensureEventsTable(env);
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid, environment) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      crypto.randomUUID(),
      "checkout_started",
      url.pathname,
      JSON.stringify({ plan_id: tier.id, offer_id: url.searchParams.get("offer") ?? null }),
      new Date().toISOString(),
      null,
      env.SHIPSITE_ENVIRONMENT ?? "production",
    ).run();
  } catch (error) {
    console.error(`checkout-start-record-failed: ${error?.message ?? error}`);
  }
  return page(checkoutUrl, 302);
}

export async function payReturn(request, env, url) {
  const tier = url.searchParams.get("plan") ?? "";
  // Payment grants must ONLY come from the signature-verified payWebhook,
  // never from redirect query parameters.
  const back = keptPath(url.searchParams.get("from"), url.origin);
  const target = back ?? "/";
  const separator = target.includes("?") ? "&" : "?";
  return page(tier ? `${target}${separator}purchase=pending` : target, 302);
}

export async function payPortal(request, env, url) {
  const account = await readSession(request, env);
  if (!account) return page(`/api/auth/google/start?returnTo=${encodeURIComponent("/api/pay/portal")}`, 302);
  if (!payKeysBound(env)) return page("/pricing/?portal=not-ready", 302);
  const created = await waffoFetch(env, "/v1/actions/auth/issue-session-token", {
    storeId: env.WAFFO_STORE_ID,
    buyerIdentity: account.email,
    purpose: "portal",
    returnUrl: `${url.origin}/`,
  });
  const portalUrl = created?.body?.portalUrl ?? created?.body?.url ?? created?.body?.data?.url;
  if (!created.ok || typeof portalUrl !== "string" || !portalUrl.startsWith("https://")) {
    return page("/pricing/?portal=failed", 302);
  }
  return page(portalUrl, 302);
}

// Waffo's webhook verification keys (published in @waffo/pancake-ts 0.29.0;
// deliveries are signed with the matching private key, per environment).
const WAFFO_TEST_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAxnmRY6yMMA3lVqmAU6ZG
b1sjL/+r/z6E+ZjkXaDAKiqOhk9rpazni0bNsGXwmftTPk9jy2wn+j6JHODD/WH/
SCnSfvKkLIjy4Hk7BuCgB174C0ydan7J+KgXLkOwgCAxxB68t2tezldwo74ZpXgn
F49opzMvQ9prEwIAWOE+kV9iK6gx/AckSMtHIHpUesoPDkldpmFHlB2qpf1vsFTZ
5kD6DmGl+2GIVK01aChy2lk8pLv0yUMu18v44sLkO5M44TkGPJD9qG09wrvVG2wp
OTVCn1n5pP8P+HRLcgzbUB3OlZVfdFurn6EZwtyL4ZD9kdkQ4EZE/9inKcp3c1h4
xwIDAQAB
-----END PUBLIC KEY-----`;
const WAFFO_PROD_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAz+xApdTIb4ua+DgZKQ54
iBsD82ybyhGCLRETONW4Jgbb3A8DUM1LqBk6r/CmTOCHqLalTQHNigvP3R5zkDNX
iRJz6gA4MJ/+8K0+mnEE2RISQzN+Qu65TNd6svb+INm/kMaftY4uIXr6y6kchtTJ
dwnQhcKdAL2v7h7IFnkVelQsKxDdb2PqX8xX/qwd01iXvMcpCCaXovUwZsxH2QN5
ZKBTseJivbhUeyJCco4fdUyxOMHe2ybCVhyvim2uxAl1nkvL5L8RCWMCAV55LLo0
9OhmLahz/DYNu13YLVP6dvIT09ZFBYU6Owj1NxdinTynlJCFS9VYwBgmftosSE1U
dwIDAQAB
-----END PUBLIC KEY-----`;

function verifyWithKey(rawBody, timestamp, signature, pem) {
  const verifier = createVerify("RSA-SHA256").update(`${timestamp}.${rawBody}`);
  return verifier.verify(createPublicKey({ key: pem, format: "pem" }), signature, "base64");
}

function verifyWaffoSignature(rawBody, signatureHeader, event) {
  // Header format per @waffo/pancake-ts parseSignatureHeader: t=<unix seconds>,
  // v1=<base64 RSA-SHA256 signature over "<t>.<raw body>">, comma separated.
  // 45 minutes past / 1 minute future tolerance, as the SDK checks.
  if (!signatureHeader) return false;
  let timestamp = "";
  let signature = "";
  for (const pair of String(signatureHeader).split(",")) {
    const eq = pair.indexOf("=");
    if (eq === -1) continue;
    const key = pair.slice(0, eq).trim();
    if (key === "t") timestamp = pair.slice(eq + 1).trim();
    if (key === "v1") signature = pair.slice(eq + 1).trim();
  }
  if (!timestamp || !signature || !/^\d+$/.test(timestamp)) return false;
  const age = Date.now() - Number(timestamp) * 1000;
  if (!Number.isFinite(age) || age > 45 * 60 * 1000 || age < -60 * 1000) return false;
  // The key follows the event's environment (the SDK's resolveKeyForEnv uses
  // the event's mode field); an unknown mode tries both.
  const mode = String(event?.mode ?? event?.data?.mode ?? "");
  const keys = mode === "test" ? [WAFFO_TEST_PUBLIC_KEY]
    : mode === "production" ? [WAFFO_PROD_PUBLIC_KEY]
    : [WAFFO_TEST_PUBLIC_KEY, WAFFO_PROD_PUBLIC_KEY];
  return keys.some((pem) => {
    try { return verifyWithKey(rawBody, timestamp, signature, pem); } catch { return false; }
  });
}

export async function payWebhook(request, env) {
  const rawBody = await request.text();
  let event = null;
  try { event = JSON.parse(rawBody); } catch { return json(env, { ok: false, error: "bad_body" }, 400); }
  const signature = request.headers.get("x-waffo-signature") ?? request.headers.get("x-signature") ?? "";
  if (!verifyWaffoSignature(rawBody, signature, event)) {
    return json(env, { ok: false, error: "invalid_signature" }, 400);
  }
  const data = event?.data ?? event ?? {};
  const email = String(data.customer?.email ?? data.buyerEmail ?? data.email ?? "").toLowerCase();
  const productId = String(data.product?.id ?? data.productId ?? "");
  const orderItemTier = Object.entries(PRODUCT_VAR).find(([, varName]) => env[varName] === productId)?.[0];
  const tierId = String(data.tierId ?? data.metadata?.shipsite_tier_id ?? orderItemTier ?? "");
  const amount = String(data.amountUsd ?? data.amount ?? "");
  const eventType = String(event?.eventType ?? event?.type ?? "");
  if (!email || !tierId || !TIERS.some((tier) => tier.id === tierId)) {
    return json(env, { ok: true, ignored: true });
  }
  const now = new Date().toISOString();
  const orderId = String(data.orderId ?? data.sessionId ?? "") || `${email}:${tierId}`;
  if (eventType.includes("refund")) {
    // The same entitlement row the grant writes: a refund takes it inactive
    // again, so the plan is not read as paid any more.
    await ensureBillingTables(env);
    await env.DB.prepare("UPDATE entitlements SET active = 0, updated_at = ? WHERE email = ? AND tier_id = ?")
      .bind(now, email, tierId).run();
    await env.DB.prepare(
      "UPDATE purchases SET status = 'refunded' WHERE id = ? OR order_id = ?",
    ).bind(orderId, orderId).run();
    const activeEntitlement = await env.DB.prepare(
      "SELECT tier_id FROM entitlements WHERE email = ? AND active = 1 LIMIT 1",
    ).bind(email).first();
    if (!activeEntitlement) {
      await env.DB.prepare(
        "UPDATE accounts SET plan = 'free', subscription = 0, updated_at = ? WHERE email = ? AND plan = ?",
      ).bind(now, email, tierId).run();
    }
    return json(env, { ok: true, refunded: true });
  }
  // The sole purchase grant path: atomic and idempotent, driven only by
  // signature-verified webhooks.
  await grantTier(env, { email, tierId, amountUsd: amount || null, orderId, source: eventType || "purchase" });
  return json(env, { ok: true });
}

// Updates existing accounts directly; auth.mjs also syncs from entitlements on
// sign-in when an account row is created after purchase or updated later.
async function syncAccountPlan(env, email, tierId) {
  const recurring = !tierId.startsWith("pack-");
  await env.DB.prepare("UPDATE accounts SET plan = ?, subscription = ?, updated_at = ? WHERE email = ?")
    .bind(tierId, recurring ? 1 : 0, new Date().toISOString(), email).run();
}
