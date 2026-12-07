"use client";

// The owner's analytics tags, loaded on the production build only. The ids
// live in lib/site-config.json (analyticsTags) — Shipsite keeps them current
// from the owner's settings, so an id change needs no code change here. The
// component renders nothing: a useEffect appends each vendor's loader script
// to document.head, with the vendor's bootstrap written as ordinary code.
// Preview builds (NEXT_PUBLIC_BUILD_ENV !== "production") never load any tag.
import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

const PRODUCTION_BUILD = process.env.NEXT_PUBLIC_BUILD_ENV === "production";

export function Analytics() {
  useEffect(() => {
    if (!PRODUCTION_BUILD) return;
    const tags = siteConfig.analyticsTags;
    if (!tags || typeof tags !== "object") return;

    const addScript = (src: string, attrs: Record<string, string> = {}) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
      document.head.appendChild(script);
    };

    // Google Analytics 4 (gtag.js).
    if (typeof tags.ga4 === "string" && tags.ga4) {
      const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        w.dataLayer!.push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }

    // Microsoft Clarity.
    if (typeof tags.clarity === "string" && tags.clarity) {
      const w = window as unknown as {
        clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
      };
      w.clarity =
        w.clarity ||
        function clarity(...args: unknown[]) {
          (w.clarity!.q = w.clarity!.q || []).push(args);
        };
      addScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }

    // Google Tag Manager.
    if (typeof tags.gtm === "string" && tags.gtm) {
      const w = window as unknown as { dataLayer?: Record<string, unknown>[] };
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }

    // Cloudflare Web Analytics.
    if (typeof tags.cloudflare === "string" && tags.cloudflare) {
      addScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    // Plausible (self-hosted src from the owner's config).
    if (tags.plausible && typeof tags.plausible.src === "string" && tags.plausible.src) {
      addScript(tags.plausible.src, {
        "data-domain": typeof tags.plausible.domain === "string" ? tags.plausible.domain : "",
        defer: "true",
      });
    }
  }, []);

  return null;
}
