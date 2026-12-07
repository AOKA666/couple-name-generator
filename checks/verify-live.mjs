// verify-live.mjs — functional gate for Couple Name Generator.
// Drive every tool and the contact form on the deployed copy, phone-width core flow,
// overflow, console errors, failed same-origin requests.
import { chromium, webkit } from "playwright";
import { writeFileSync } from "node:fs";

const URL0 = process.env.SHIPSITE_URL || "http://localhost:4173";
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const results = { controls: [], downloads: [], overflow: [], consoleErrors: [], failedRequests: [] };
let ok = true;
const fail = (name, detail) => { ok = false; results.controls.push({ name, ok: false, detail }); };
const pass = (name, detail) => results.controls.push({ name, ok: true, detail });

async function driveTool(page, spec) {
  const { path, names, primary, outputSel, outName, extra } = spec;
  const errs = [];
  page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  await page.goto(URL0 + path, { waitUntil: "networkidle" });
  const inputs = page.locator("[data-tool-input]");
  const n = await inputs.count();
  if (n < 2) { fail(outName + "-inputs", "expected >=2 tool inputs, got " + n); return errs; }
  for (let i = 0; i < 2; i++) await inputs.nth(i).fill(names[i]);
  if (extra) { try { await extra(page); } catch (e) { fail(outName + "-extra", String(e).slice(0, 120)); } }
  const before = await page.locator("[data-tool-output]").count();
  const btn = page.locator(primary).first();
  await btn.click();
  await page.waitForTimeout(2500);
  const outs = page.locator(outputSel + ":visible");
  const text = (await outs.count()) ? (await outs.first().innerText()).trim() : "";
  if (!text) { fail(outName + "-result", "no visible result after " + outName); }
  else pass(outName + "-result", "result shown: " + text.slice(0, 40).replace(/\s+/g, " "));
  // state must have moved off working
  const state = await page.locator("[data-state]").first().getAttribute("data-state").catch(() => null);
  if (state === "working") fail(outName + "-state", "still working after wait");
  else pass(outName + "-state", "state=" + state);
  return errs;
}

const browser = await (BROWSER === "webkit" ? webkit : chromium).launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on("requestfailed", (r) => {
  const u = r.url();
  if (u.startsWith(URL0)) results.failedRequests.push(u);
});
page.on("response", (r) => {
  if (r.url().startsWith(URL0) && r.status() >= 400) results.failedRequests.push(r.status() + " " + r.url());
});

// --- Blend tool ---
let errs = [];
errs = await driveTool(page, {
  path: "/", names: ["Katie", "Adam"],
  primary: "[data-tool-primary]", outputSel: "[data-tool-output]", outName: "blend",
});
// example button
await page.goto(URL0 + "/", { waitUntil: "networkidle" });
const ex = page.locator('[data-shipsite-example="true"]');
if (await ex.count()) {
  await ex.click(); await page.waitForTimeout(300);
  await page.locator("[data-tool-primary]").first().click();
  await page.waitForTimeout(2500);
  const t = (await page.locator("[data-tool-output]:visible").first().innerText().catch(() => "")).trim();
  if (t) pass("blend-example", "example run produced: " + t.slice(0, 30)); else fail("blend-example", "no result from example");
} else fail("blend-example", "example button missing");
// invalid input must show an error, not silently nothing
await page.goto(URL0 + "/", { waitUntil: "networkidle" });
const ti = page.locator("[data-tool-input]");
await ti.nth(0).fill("123"); await ti.nth(1).fill("Adam");
await page.locator("[data-tool-primary]").first().click();
await page.waitForTimeout(1200);
const errShown = await page.locator("[data-tool-error], [role=alert]").first().innerText().catch(() => "");
if (/letters/i.test(errShown)) pass("blend-invalid", "error: " + errShown.slice(0, 50)); else fail("blend-invalid", "no letters error, saw: " + errShown.slice(0, 50));
// copy button on the result
await page.goto(URL0 + "/", { waitUntil: "networkidle" });
await ti.nth(0).fill("Katie"); await ti.nth(1).fill("Adam");
await page.locator("[data-tool-primary]").first().click();
await page.waitForTimeout(2500);
const copyBtn = page.locator("button:has-text('Copy')").first();
if (await copyBtn.count()) {
  await copyBtn.click(); await page.waitForTimeout(400);
  pass("blend-copy", "copy button answered");
} else fail("blend-copy", "no copy button in result");

// --- Hashtag tool ---
errs = errs.concat(await driveTool(page, {
  path: "/wedding-hashtag-generator/", names: ["Emma", "Liam"],
  primary: "[data-tool-primary]", outputSel: "[data-tool-output]", outName: "hashtag",
}));

// --- Nickname tool (style select) ---
errs = errs.concat(await driveTool(page, {
  path: "/couple-nickname-generator/", names: ["Sofia", "Daniel"],
  primary: "[data-tool-primary]", outputSel: "[data-tool-output]", outName: "nickname",
  extra: async (p) => {
    const sel = p.locator("select").first();
    if (await sel.count()) { await sel.selectOption({ index: 1 }); pass("nickname-style", "style select set"); }
    else fail("nickname-style", "no select found");
  },
}));

// --- Contact form ---
await page.goto(URL0 + "/contact/", { waitUntil: "networkidle" });
await page.locator('input[type="email"][name="email"]').fill("test@example.com");
await page.locator('textarea[name="message"]').fill("verify-live test message");
await page.locator('form[data-shipsite-contact] button[type="submit"], form[data-shipsite-contact] button').first().click();
await page.waitForTimeout(4000);
const status = (await page.locator('[data-shipsite-status]').innerText().catch(() => "")).trim();
if (status) pass("contact-submit", "status: " + status.slice(0, 60)); else fail("contact-submit", "empty status line");

// --- Other pages load ---
for (const p of ["/pricing/", "/privacy/", "/terms/", "/cookies/"]) {
  const r = await page.goto(URL0 + p, { waitUntil: "domcontentloaded" });
  const h1 = await page.locator("h1").first().innerText().catch(() => "");
  if (r.ok() && h1) pass("page " + p, "h1: " + h1.slice(0, 40)); else fail("page " + p, "status " + r.status());
}

// --- Phone width: home core flow, no horizontal overflow ---
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mpage = await mctx.newPage();
await mpage.goto(URL0 + "/", { waitUntil: "networkidle" });
const sw = await mpage.evaluate(() => document.documentElement.scrollWidth);
if (sw > 391) results.overflow.push("home scrollWidth=" + sw + " at 390"); else pass("phone-overflow-home", "scrollWidth=" + sw);
const ti2 = mpage.locator("[data-tool-input]");
await ti2.nth(0).fill("Katie"); await ti2.nth(1).fill("Adam");
const btnVisible = await mpage.locator("[data-tool-primary]").first().isVisible();
const inView = await mpage.locator("[data-tool-primary]").first().evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight + 8);
if (btnVisible && inView) pass("phone-primary", "primary on first screen"); else fail("phone-primary", "visible=" + btnVisible + " inView=" + inView);
await mpage.locator("[data-tool-primary]").first().click();
await mpage.waitForTimeout(2500);
const mt = (await mpage.locator("[data-tool-output]:visible").first().innerText().catch(() => "")).trim();
if (mt) pass("phone-blend-result", "result: " + mt.slice(0, 30)); else fail("phone-blend-result", "no result on phone");
for (const p of ["/wedding-hashtag-generator/", "/couple-nickname-generator/", "/pricing/", "/contact/"]) {
  await mpage.goto(URL0 + p, { waitUntil: "networkidle" });
  const w = await mpage.evaluate(() => document.documentElement.scrollWidth);
  if (w > 391) results.overflow.push(p + " scrollWidth=" + w);
}

results.consoleErrors = errs.filter((e) => !e.includes("Report Only") && !e.includes("report-only"));
if (results.consoleErrors.length) { ok = false; results.controls.push({ name: "console", ok: false, detail: results.consoleErrors[0] }); }
if (results.failedRequests.length) { ok = false; results.controls.push({ name: "requests", ok: false, detail: results.failedRequests[0] }); }
if (results.overflow.length) ok = false;

writeFileSync(".cache/verify-live-result.json", JSON.stringify(results, null, 1));
console.log("VERIFY_LIVE " + JSON.stringify({
  controls: results.controls, downloads: results.downloads, overflow: results.overflow,
  consoleErrors: results.consoleErrors, failedRequests: results.failedRequests.slice(0, 5),
}));
await browser.close();
process.exit(ok ? 0 : 1);
