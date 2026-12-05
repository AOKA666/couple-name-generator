"use client";

// Loads the owner's analytics tags (lib/site-config.json, key analyticsTags)
// on the production build only — never on a preview. Shipsite keeps
// analyticsTags current, so an id change needs no code change here.
import { useEffect } from "react";
import { siteConfig, isPreviewDeployment } from "../lib/site-config";

function addScript(src: string, attrs: Record<string, string> = {}) {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [key, value] of Object.entries(attrs)) {
    script.setAttribute(key, value);
  }
  document.head.appendChild(script);
}

export default function AnalyticsTags() {
  useEffect(() => {
    if (isPreviewDeployment()) return;
    const tags = siteConfig.analyticsTags;
    if (!tags) return;

    if (typeof tags.ga4 === "string" && tags.ga4) {
      const w = window as unknown as Record<string, unknown>;
      w.dataLayer = (w.dataLayer as unknown[] | undefined) || [];
      w.gtag = function (...args: unknown[]) {
        (w.dataLayer as unknown[]).push(args);
      };
      const callGtag = w.gtag as ((...a: unknown[]) => void) | undefined;
      if (typeof callGtag === "function") {
        callGtag("js", new Date());
        callGtag("config", tags.ga4);
      }
      addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }

    if (typeof tags.clarity === "string" && tags.clarity) {
      const w = window as unknown as Record<string, unknown>;
      w.clarity =
        (w.clarity as ((...args: unknown[]) => void) | undefined) ||
        function clarity(...args: unknown[]) {
          const fn = w.clarity as { q?: unknown[] } | undefined;
          if (fn) (fn.q = fn.q || []).push(args);
        };
      addScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }

    if (typeof tags.gtm === "string" && tags.gtm) {
      const w = window as unknown as Record<string, unknown>;
      w.dataLayer = (w.dataLayer as unknown[] | undefined) || [];
      (w.dataLayer as unknown[]).push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }

    if (typeof tags.cloudflare === "string" && tags.cloudflare) {
      addScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    const plausible = tags.plausible as { src?: string; domain?: string } | undefined;
    if (plausible && typeof plausible.src === "string" && plausible.src) {
      addScript(plausible.src, {
        "data-domain":
          typeof plausible.domain === "string" ? plausible.domain : "",
      });
    }
  }, []);

  return null;
}
