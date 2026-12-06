"use client";

import { useEffect } from "react";

/**
 * The environment this page was served in, read from the meta tag the Worker
 * writes into every HTML page (<meta name="shipsite-environment" content="…">).
 * A page without the tag (an older cached copy) reports as the live site, which
 * is what a visitor of the production site is.
 */
function readEnvironment(): string {
  if (typeof document === "undefined") return "production";
  const meta = document.querySelector('meta[name="shipsite-environment"]');
  const value = meta?.getAttribute("content")?.trim();
  return value || "production";
}

/**
 * The site's own page view reporter: one beacon per visit, sent to the Worker's
 * /api/_site/events sink (owner-accounts.md, "The events"). It reports nothing
 * about the visitor's input — the names never leave the browser — only that a
 * path was viewed, so the owner's funnel has an entrance to count from.
 */
export default function PageEvents({ path }: { path: string }) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const seen = `ss_pv:${path}`;
      if (window.sessionStorage.getItem(seen) === "1") return;
      window.sessionStorage.setItem(seen, "1");
    } catch {
      // Private mode with storage refused: report anyway, without dedupe.
    }
    void fetch("/api/_site/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "page_view",
        path,
        props: { entrance: true },
        environment: readEnvironment(),
      }),
      keepalive: true,
    }).catch(() => {});
  }, [path]);

  return null;
}
