#!/usr/bin/env node
// Writes the site's IndexNow key as plain text at public/indexnow-key.txt so
// the live build serves it. The key is a public identifier (owner-accounts.md,
// "IndexNow"), but it only exists as an environment variable on the owner's
// runner, so the file is generated at build time and never committed. When
// the variable is absent (a build from a plain git checkout) the step does
// nothing instead of failing the build.
import { mkdirSync, writeFileSync } from "node:fs";

const key = process.env.SHIPSITE_SECRET_INDEXNOW_KEY;
if (!key) {
  console.log("[indexnow] SHIPSITE_SECRET_INDEXNOW_KEY not set; skipped");
  process.exit(0);
}
mkdirSync("public", { recursive: true });
writeFileSync("public/indexnow-key.txt", `${key}\n`);
console.log("[indexnow] wrote public/indexnow-key.txt");
