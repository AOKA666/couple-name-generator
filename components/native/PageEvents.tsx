"use client";

import { useEffect } from "react";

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
      body: JSON.stringify({ name: "page_view", path, props: { entrance: true } }),
      keepalive: true,
    }).catch(() => {});
  }, [path]);

  return null;
}
