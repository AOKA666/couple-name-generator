// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
import { handleApi } from "./backend/api.mjs";
import { recentResults } from "./backend/stats.mjs";
import { recentResultsMeta, resolveRecentResultsSlot } from "./lib/recent-results.mjs";

const cspManifestCache = new WeakMap();

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18). Must stay behavior-identical to the same functions in
// worker.backend.mjs.
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - An old address of the site's own that is not a page any more answers 301
//   to the page that replaced it, so a bookmarked or linked URL does not end
//   on a 404. "/refund" was the name the copy used before the refund policy
//   page settled on "/refunds/"; it is a redirect, never a page of its own,
//   and it is not in the navigation or the sitemap.
export function legacyRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  const path = url.pathname.replace(/\/+$/, "");
  if (path !== "/refund") return null;
  const target = new URL("/refunds/", url);
  target.search = url.search;
  return target.toString();
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

// Production serving its own workers.dev address sends the visitor to the
// site's real address (same path and query) so search ranking and bookmarks
// follow when a domain is attached. The preview never redirects, and a host
// already equal to the production address is left alone.
export function workersDevRedirectFor(requestUrl, env) {
  if (env.SHIPSITE_ENVIRONMENT === "preview") return null;
  const productionUrl = env.NEXT_PUBLIC_SITE_URL;
  if (!productionUrl) return null;
  let url;
  let productionHost;
  try {
    url = new URL(requestUrl);
    productionHost = new URL(productionUrl).host;
  } catch { return null; }
  const host = url.hostname.toLowerCase();
  const isWorkersDev = host === "workers.dev" || host.endsWith(".workers.dev");
  if (!isWorkersDev || url.host === productionHost) return null;
  if (productionHost.endsWith(".workers.dev") || productionHost.includes("shipsite-preview")) return null;
  url.protocol = "https:";
  url.host = productionHost;
  return url.toString();
}

// The site's canonical production host (NEXT_PUBLIC_SITE_URL) answers under
// both of its aliases: whichever of apex and www is not canonical answers 301
// to the same static public page on the canonical host, so a link written
// with the other spelling, and the search ranking it carries, land on one
// address. Only a plain static page is moved: the path allowlist admits the
// site's own page slugs and robots.txt/sitemap.xml and nothing else, and a
// second check refuses every commerce and account path outright, so an API
// call, a payment or sign-in return, a webhook, an admin page and anything
// with a session/query credential in the URL are never redirected. The
// preview never redirects; an uncertain configuration (no or non-https
// canonical, a canonical on workers.dev or a single-label host, a request
// with a port or off https) is skipped rather than guessed at.
export function publicHostRedirect(request, env) {
  if (env.SHIPSITE_ENVIRONMENT !== "production" || !["GET", "HEAD"].includes(request.method)) return null;
  const url = new URL(request.url);
  let site;
  try { site = new URL(env.NEXT_PUBLIC_SITE_URL); } catch { return null; }
  if (site.protocol !== "https:" || site.port || site.pathname !== "/" || url.port || url.protocol !== "https:" ||
      !site.hostname.includes(".") || /(?:^|\.)(?:workers\.dev|pages\.dev|localhost)$/.test(site.hostname)) return null;
  const twin = site.hostname.startsWith("www.") ? site.hostname.slice(4) : "www." + site.hostname;
  if (url.hostname !== twin || !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$|^\/(?:robots\.txt|sitemap\.xml)$/i.test(url.pathname) ||
      /\/(?:api|auth|oauth|callback|login|logout|sign-?in|sign-?up|account|billing|checkout|pay|payment|webhook|admin)(?:\/|$)/i.test(url.pathname) ||
      /(?:^|[?&])(?:code|token|state|session_id)=/i.test(url.search)) return null;
  url.hostname = site.hostname;
  return url.href;
}

// A hashed stylesheet the live build no longer ships (a deploy happened
// between an HTML page's first visit and its CSS fetch) answers 404, and the
// page renders unstyled until reload. Production keeps the exact public
// hashed CSS a response once carried in the edge cache, so the 404 that
// follows a deploy is answered with that same file instead. Nothing is
// cached but the site's own public stylesheets under /_next/static/css or
// /__shipsite/static (a range request, a query string, an authenticated
// fetch or a non-GET never touches the cache); a cache miss or any cache
// failure falls through to the asset layer's own answer, so cache
// availability never blocks asset delivery.
async function retainedStyle(request, response, env, ctx) {
  const url = new URL(request.url);
  if (env.SHIPSITE_ENVIRONMENT !== "production" || request.method !== "GET" || url.search ||
      request.headers.has("Authorization") || request.headers.has("Range") ||
      !/^\/(?:_next\/static\/(?:chunks|css)|__shipsite\/static)\/(?:recipe\.)?[a-z0-9_-]{8,}\.css$/i.test(url.pathname)) return response;
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return response;
    if (response.status === 404) {
      const old = await cache.match(url.href);
      if (old?.status === 200 && old.headers.get("X-Shipsite-Style") === "1" && /^text\/css\b/i.test(old.headers.get("Content-Type"))) return old;
    }
    if (ctx?.waitUntil && response.status === 200 && /^text\/css\b/i.test(response.headers.get("Content-Type")) &&
        !response.headers.has("Set-Cookie") && !/private|no-store/i.test(response.headers.get("Cache-Control"))) {
      const copy = new Response(response.clone().body, { headers: {
        "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=2592000, immutable", "X-Shipsite-Style": "1",
      } });
      ctx.waitUntil(cache.put(url.href, copy).catch(() => {}));
    }
  } catch { /* Cache availability never blocks asset delivery. */ }
  return response;
}

// A host that is not the site's own production address keeps every page out of
// search: previews, dev Workers, and production while it still runs on
// workers.dev (which redirects to the real address once a domain is attached).
export function isNonPublicHost(url, env) {
  if (env.SHIPSITE_ENVIRONMENT === "preview") return true;
  const productionUrl = env.NEXT_PUBLIC_SITE_URL;
  if (!productionUrl) return true;
  try {
    return new URL(url).host !== new URL(productionUrl).host;
  } catch {
    return true;
  }
}

export default {
  async fetch(request, env, ctx) {
    const noindex = isNonPublicHost(request.url, env);
    const secureUrl = httpsRedirectFor(request.url);
    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600", ...(noindex ? { "X-Robots-Tag": "noindex, nofollow" } : {}) } });
    const domainUrl = workersDevRedirectFor(request.url, env);
    if (domainUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: domainUrl, "Cache-Control": "public, max-age=3600" } });
    const apiUrl = new URL(request.url);
    if (apiUrl.pathname.startsWith("/api/")) {
      const answer = await handleApi(request, env, apiUrl);
      if (answer) return answer;
    }
    // An old address of the site's own page answers 301 to the page that
    // replaced it, before the asset layer is asked (which would 404 it).
    const legacyUrl = legacyRedirectFor(request.url);
    if (legacyUrl) {
      return new Response(null, {
        status: 301,
        headers: {
          Location: legacyUrl,
          "Cache-Control": "public, max-age=3600",
          ...(noindex ? { "X-Robots-Tag": "noindex, nofollow" } : {}),
        },
      });
    }
    // A public static page asked on the domain's other host (the www twin of
    // the canonical address, in either direction) answers 301 to the same
    // path on the canonical host. It runs after the custom routes above, so
    // an API, auth, payment or account path and any preview or dev host
    // never reach it, and it refuses an uncertain or conflicting host rule.
    const publicHostUrl = publicHostRedirect(request, env);
    if (publicHostUrl) {
      return new Response(null, {
        status: httpsRedirectStatus(request.method),
        headers: {
          Location: publicHostUrl,
          "Cache-Control": "public, max-age=3600",
        },
      });
    }
    // The edge-cached stylesheet restore runs before the headers below are
    // applied, so a production 404 answered from cache carries this worker's
    // own cache rule and security headers like any direct asset response.
    const response = await retainedStyle(request, await env.ASSETS.fetch(request), env, ctx);
    const headers = new Headers(response.headers);
    // Every HTML page carries the environment it was served from, so the
    // site's event sink (components/native/PageEvents.tsx, BlendTool.tsx) can
    // label each row as a preview or a live-site event instead of guessing.
    const isHtml = (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html");
    let responseBody = response.body;
    if (isHtml && (request.method === "GET" || request.method === "HEAD")) {
      const environment = String(env.SHIPSITE_ENVIRONMENT || "production");
      const html = await response.text();
      const tag = `<meta name="shipsite-environment" content="${environment.replace(/[^a-zA-Z0-9_-]/g, "")}"/>`;
      // The site's own seven-day result count, read from the live events
      // table, travels in the served HTML so the page can show the real
      // number in its very first paint (no invented number, no flash of a
      // placeholder). Nothing is injected when the counter cannot be read.
      let countTag = "";
      let recentStats = null;
      try {
        const stats = await recentResults(env);
        if (stats && Number.isFinite(stats.results)) {
          countTag = recentResultsMeta(stats.results, stats.days, stats.countedAt);
          recentStats = stats;
        }
      } catch (error) {
        console.error(`recent-results-tag-failed: ${error?.message ?? error}`);
      }
      const open = /<head[^>]*>/i.exec(html);
      const injected = `${tag}${countTag}`;
      responseBody = open
        ? `${html.slice(0, open.index + open[0].length)}${injected}${html.slice(open.index + open[0].length)}`
        : `${injected}${html}`;
      // The count the page shows in its first paint is the same sentence the
      // Worker resolves the placeholder into, so the number a visitor reads
      // is the site's own number and the served HTML and the hydrated page
      // say the same thing. When the counter could not be read, the honest
      // fallback sentence is served instead of a made-up figure.
      responseBody = resolveRecentResultsSlot(
        responseBody,
        recentStats ? recentStats.results : null,
        recentStats ? recentStats.days : 7,
        recentStats ? recentStats.countedAt : null,
      );
      headers.delete("Content-Length");
    }
    const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    // The assets layer answers a miss (404) with no Content-Type header at
    // all. Paired with the nosniff header this worker always sets, firefox
    // reports any such script/style miss as `blocked due to MIME type ("")
    // mismatch` — which reads like a serving bug and buried a propagation
    // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12). A body
    // without a declared type is served as plain text, so the block message
    // names an honest type and the 404 stays diagnosable as a 404.
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
    const preview = env.SHIPSITE_ENVIRONMENT === "preview";
    if (noindex) headers.set("X-Robots-Tag", "noindex, nofollow");
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!preview) headers.set("X-Frame-Options", "DENY");
    else headers.delete("X-Frame-Options");
    headers.set("Referrer-Policy", referrerPolicyFor(request.url));
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      // Unknown paths serve the exported 404 page, so its hashes are the
      // right ones for every 404 response regardless of the requested path.
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
    const status = permanentRedirectStatus(response.status);
    // A bodyless status (304 Not Modified, 204, 101, 205) must be answered
    // without a body: the Response constructor throws on it, which turned a
    // normal revalidation of a cached asset into a 500 on the page that asked
    // for it. Such a response carries its own caching headers already.
    const bodyless = status === 304 || status === 204 || status === 101 || status === 205;
    if (bodyless) return new Response(null, { status, statusText: response.statusText, headers });
    return new Response(responseBody, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
  },
};
