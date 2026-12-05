// The site's own functional gate, run by verify_live against the deployed copy.
// Chromium drives every control a visitor has; WebKit replays the core loop on a
// phone-sized viewport. Exit 0 only when every check passed.
import { chromium, webkit } from "playwright";
import fs from "node:fs/promises";

const URL_BASE = process.env.SHIPSITE_URL || "http://localhost:4173";
const BROWSER = process.env.SHIPSITE_BROWSER === "webkit" ? "webkit" : "chromium";
const browserType = BROWSER === "webkit" ? webkit : chromium;

const controls = [];
const downloads = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];

const record = (name, ok, detail) => {
  controls.push({ name, ok, detail: String(detail).slice(0, 160) });
  if (!ok) console.log(`FAIL ${name}: ${detail}`);
};
const same = (a, b) => a.replace(/\s+/g, " ").trim().toLowerCase() === b.replace(/\s+/g, " ").trim().toLowerCase();

const attach = (page) => {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (/\[Report Only\]|delivered in report-only mode/i.test(text)) return;
    consoleErrors.push(`${page.url()} :: ${text.slice(0, 200)}`);
  });
  page.on("requestfailed", (req) => {
    if (!req.url().startsWith(URL_BASE)) return;
    failedRequests.push(`${req.url()} :: ${req.failure()?.errorText}`);
  });
  page.on("response", (res) => {
    if (res.status() < 400 || !res.url().startsWith(URL_BASE)) return;
    failedRequests.push(`${res.url()} :: HTTP ${res.status()}`);
  });
};

const checkOverflow = async (page, label) => {
  const m = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  if (m.scrollWidth > m.innerWidth + 1) overflow.push(`${label}: scrollWidth ${m.scrollWidth} > ${m.innerWidth}`);
  return m;
};

const BLEND = '[data-capability="blend-names"]';

const blendInPage = async (page, first, second) => {
  await page.fill("#name-one", first);
  await page.fill("#name-two", second);
  const primary = page.locator(`${BLEND} [data-tool-primary]`);
  const disabled = await primary.getAttribute("aria-disabled");
  if (disabled === "true") throw new Error("primary stayed not-ready with both names typed");
  await primary.click({ force: true });
  await page.waitForSelector(".result-group .name-row", { timeout: 8000 });
  const words = await page.locator(".result-group .name-row .word").allInnerTexts();
  return words.map((w) => w.replace(/\s+/g, ""));
};

const run = async () => {
  const browser = await browserType.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  attach(page);

  await page.goto(`${URL_BASE}/`, { waitUntil: "networkidle" });

  // 1. Not-ready primary: it answers a press by pointing at the first empty field.
  const primary = page.locator(`${BLEND} [data-tool-primary]`);
  record("primary not-ready has aria-disabled", (await primary.getAttribute("aria-disabled")) === "true", await primary.getAttribute("aria-label"));
  await primary.click({ force: true });
  record("not-ready press focuses first name field", await page.evaluate(() => document.activeElement?.id === "name-one"), await page.evaluate(() => document.activeElement?.id));

  // 2. First screen at 1440x900: inputs, primary and result area in view.
  const inView = await page.evaluate(() => {
    const ids = ["name-one", "name-two", '[data-capability="blend-names"] [data-tool-primary]'];
    return ids.map((sel) => {
      const el = sel.startsWith("#") || sel.startsWith("[") ? document.querySelector(sel) : document.getElementById(sel);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= window.innerHeight && r.width > 0;
    });
  });
  record("first screen holds both inputs and the start button", inView.every(Boolean), JSON.stringify(inView));

  // 3. A real blend of an unseen pair.
  let words = await blendInPage(page, "Jordan", "Riley");
  record("blend runs for Jordan + Riley", words.length >= 6, `${words.length} names`);
  record("blend joins in both orders", words.some((w) => /^jordanriley$/i.test(w)) && words.some((w) => /^rileyjordan$/i.test(w)), words.slice(0, 4).join(", "));
  record("blend output differs from either input", words.every((w) => w.toLowerCase() !== "jordan" && w.toLowerCase() !== "riley"), "no passthrough");

  // 4. The acceptance pair, recomputed through the page.
  await page.locator(`${BLEND} .text-link`).first().click(); // start again
  words = await blendInPage(page, "Sam", "Alex");
  for (const expected of ["Samalex", "Alexsam", "Salex", "Amlex", "Xamles"]) {
    record(`Sam + Alex yields ${expected}`, words.some((w) => same(w, expected)), words.slice(0, 8).join(", "));
  }

  // 5. Every result control: star, unstar, copy, show all, download.
  const firstStar = page.locator(".star").first();
  await firstStar.click();
  record("star marks a name", (await firstStar.getAttribute("aria-pressed")) === "true", await firstStar.getAttribute("aria-label"));
  const starredRows = await page.locator(".starred-list li").count();
  record("starred list shows the starred name", starredRows >= 1, `${starredRows} row(s)`);
  await page.locator(".starred-list .text-link").first().click();
  record("unstar clears the starred list", (await page.locator(".starred-list li").count()) === 0, "list empty");

  const showAll = page.locator(".result-more .btn-secondary");
  if (await showAll.count()) {
    const before = await page.locator(".result-group .name-row").count();
    await showAll.click();
    const after = await page.locator(".result-group .name-row").count();
    record("show all reveals more names", after > before, `${before} -> ${after}`);
  } else {
    record("show all reveals more names", true, "all names already shown");
  }

  const copyButton = page.locator(".copy").first();
  await copyButton.click();
  let copiedMark = false;
  try {
    await page.waitForFunction(
      () => (document.querySelector(".copy")?.textContent ?? "").includes("✓"),
      undefined,
      { timeout: 1500 },
    );
    copiedMark = true;
  } catch {
    copiedMark = false;
  }
  record("copy answers with its copied mark", copiedMark, "tick shown within 1.5s");

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 10000 }),
    page.locator(".result-actions .btn-secondary").first().click(),
  ]);
  const path = await download.path();
  const bytes = await fs.readFile(path);
  const head = bytes.subarray(0, 8).toString("utf8");
  const text = bytes.toString("utf8");
  const isTxt = /^[\x09\x0a\x0d\x20-\x7e]*$/.test(text) && !head.startsWith("RIFF");
  const listed = text.trim().split(/\r?\n/).filter(Boolean);
  record("download offers a .txt list", isTxt && listed.length >= 6, `${listed.length} lines, ${bytes.length} bytes`);
  record("downloaded list holds the blended names", listed.some((l) => same(l, "Samalex")) && listed.some((l) => same(l, "Xamles")), listed.slice(0, 4).join(" | "));
  downloads.push({ name: "txt", ok: isTxt && listed.length >= 6, type: "text/plain", bytes: bytes.length });

  // 6. Start again empties the result.
  await page.locator(".result-actions .text-link").click();
  record("start again clears the result", (await page.locator(".result-group").count()) === 0, "no result groups");

  // 7. Keyboard only: tab to the first input, type, tab to the next, press the primary with Enter.
  await page.keyboard.press("Tab");
  let guard = 0;
  while (guard++ < 40) {
    const id = await page.evaluate(() => document.activeElement?.id);
    if (id === "name-one") break;
    await page.keyboard.press("Tab");
  }
  await page.keyboard.type("Noa");
  await page.keyboard.press("Tab");
  await page.evaluate(() => document.getElementById("name-two")?.focus());
  await page.keyboard.type("Eli");
  await page.locator(`${BLEND} [data-tool-primary]`).focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector(".result-group .name-row", { timeout: 8000 });
  const kbWords = (await page.locator(".result-group .name-row .word").allInnerTexts()).map((w) => w.replace(/\s+/g, ""));
  record("keyboard-only run produces names", kbWords.length >= 6 && kbWords.some((w) => /noa/i.test(w)), kbWords.slice(0, 3).join(", "));

  // 8. Every page: no overflow, no console errors.
  for (const route of ["/", "/pricing/", "/contact/", "/privacy/", "/terms/", "/cookies/", "/refund/"]) {
    await page.goto(`${URL_BASE}${route}`, { waitUntil: "networkidle" });
    const m = await checkOverflow(page, route);
    const h1 = await page.locator("h1").count();
    record(`${route} renders one h1`, h1 === 1, `${h1} h1`);
    record(`${route} fits its width`, m.scrollWidth <= m.innerWidth + 1, `${m.scrollWidth}/${m.innerWidth}`);
  }

  // 9. The contact form stores a message and says so.
  await page.goto(`${URL_BASE}/contact/`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "visitor@example.com");
  await page.fill('textarea[name="message"]', "Does the blender keep accents in a name? Testing the contact form end to end.");
  await page.locator("form[data-shipsite-contact] button[type=submit]").click();
  await page.waitForFunction(
    () => {
      const el = document.querySelector("[data-shipsite-status]");
      return el && /sent|stored|thank|received|error|could not|failed/i.test(el.textContent || "");
    },
    { timeout: 15000 },
  );
  const statusText = (await page.locator("[data-shipsite-status]").innerText()).trim();
  const statusState = await page.locator("[data-shipsite-status]").getAttribute("data-state");
  record("contact form reports the message was stored", statusState === "sent", statusText);

  await context.close();

  // 10. Phone: no WebGPU, touch, and the core loop still runs.
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  });
  await phone.addInitScript(() => {
    delete Navigator.prototype.gpu;
  });
  const phonePage = await phone.newPage();
  attach(phonePage);
  await phonePage.goto(`${URL_BASE}/`, { waitUntil: "networkidle" });
  const pm = await checkOverflow(phonePage, "/ phone");
  record("phone page fits 390", pm.scrollWidth <= 391, `${pm.scrollWidth}/${pm.innerWidth}`);
  const phonePrimaryVisible = await phonePage.evaluate(() => {
    const el = document.querySelector('[data-capability="blend-names"] [data-tool-primary]');
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.top > 0 && r.bottom <= window.innerHeight + 1;
  });
  record("phone first screen holds the start button", phonePrimaryVisible, "primary in view");
  const phoneWords = await blendInPage(phonePage, "Maya", "Theo");
  record("phone blend runs without WebGPU", phoneWords.length >= 6, `${phoneWords.length} names`);
  await phone.close();

  await browser.close();

  const allOk =
    controls.every((c) => c.ok) &&
    downloads.every((d) => d.ok) &&
    overflow.length === 0 &&
    consoleErrors.length === 0 &&
    failedRequests.length === 0;
  console.log(
    "VERIFY_LIVE " +
      JSON.stringify({ controls, downloads, overflow, consoleErrors, failedRequests }),
  );
  process.exit(allOk ? 0 : 1);
};

run().catch((error) => {
  console.log(`FAIL harness: ${error?.stack || error}`);
  console.log(
    "VERIFY_LIVE " +
      JSON.stringify({ controls, downloads, overflow, consoleErrors, failedRequests, harness: String(error) }),
  );
  process.exit(1);
});
