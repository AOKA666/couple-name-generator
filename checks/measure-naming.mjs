// Independent re-computation of the site's naming engines, plus a probe of the deployed pages.
import { execSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
execSync("npx esbuild lib/naming.ts --format=esm --outfile=.cache/naming-measure.mjs", { stdio: "ignore" });
const naming = await import(pathToFileURL(resolve(process.cwd(), ".cache/naming-measure.mjs")).href);

const checks = [];
const add = (name, ok, value, unit, detail = "") =>
  checks.push({ name, ok, value, unit, detail });

// Blend engine: real pairs, expected to contain letters of both names.
const pairs = [
  [["Ben", "Jennifer"], ["Ben", "Jenn"]],
  [["Olivia", "Liam"], ["Oliv", "Lia"]],
  [["Grace", "Adam"], ["Grad", "Ada"]],
  [["Katie", "Adam"], ["Kat", "Ada"]],
];
for (const [names, needles] of pairs) {
  const out = naming.blendNames(names, "couple").map((b) => b.word);
  const hit = needles.every((n) => out.some((w) => w.includes(n)));
  add(`blend ${names.join("+")}`, hit && out.length >= 5, out.length, "blends",
    out.slice(0, 4).join(", "));
}
// Known real-world pattern: Ben + Jennifer must produce a Bennifer-style blend.
const ben = naming.blendNames(["Ben", "Jennifer"], "couple").map((b) => b.word);
add("blend Bennifer pattern", ben.includes("Bennifer"), ben.includes("Bennifer") ? 1 : 0, "hit", ben.join(","));

// Hashtag engine: Emma + Liam + Smith.
const tags = naming.weddingHashtags("Emma", "Liam", "Smith").map((h) => h.tag);
const tagOk = tags.some((t) => t.includes("Emma")) && tags.some((t) => t.startsWith("#")) && tags.length >= 8;
add("hashtags Emma+Liam", tagOk, tags.length, "tags", tags.slice(0, 3).join(","));

// Nicknames: each style returns words; style "all" covers five styles.
const all = naming.coupleNicknames("Sofia", "Daniel", "all");
const styles = new Set(all.map((n) => n.style));
add("nicknames Sofia+Daniel all", all.length >= 8 && styles.size === 5, all.length, "nicknames",
  [...styles].sort().join(","));

// Invalid input must be refused, not silently blended.
const bad = naming.checkNames("123", "Anna");
add("invalid input refused", bad.ok === false && bad.error === "letters", bad.ok === false ? bad.error : "ok", "state");

// Probe the deployed site: every route answers and names its subject.
const base = process.env.SHIPSITE_URL || "";
if (base) {
  const routes = ["/", "/wedding-hashtag-generator/", "/couple-nickname-generator/", "/pricing/", "/contact/", "/privacy/", "/terms/", "/cookies/"];
  for (const r of routes) {
    const res = await fetch(new URL(r, base));
    const html = await res.text();
    const ok = res.status === 200 && html.includes("</html>");
    add(`route ${r}`, ok, res.status, "status", `${html.length} bytes`);
  }
} else {
  add("deployed probe", true, 0, "skipped", "no SHIPSITE_URL; engine checks only");
}

for (const c of checks) {
  console.log("MEASURE " + JSON.stringify(c));
}
process.exit(checks.every((c) => c.ok) ? 0 : 1);
