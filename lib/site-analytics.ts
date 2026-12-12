/**
 * The site's own event reporting (P29: the owner's growth decisions rest on
 * measured visitor behaviour).
 *
 * The platform's measurement kit reports to the platform's own sink. This
 * module reports the same key moments to *this site's* Worker
 * (POST /api/_site/events, handled by backend/api.mjs), which stores them in
 * the D1 bound as DB. The three moments QA looked for and did not find here:
 *
 *   - page_view  — every page view of the tab; the first one carries
 *                  props.entrance = true, the way an entrance is marked.
 *   - export    — the visitor takes a result away (download of the blend list).
 *   - checkout  — the visitor starts a purchase.
 *
 * It never throws and never blocks the page; errors are swallowed on purpose.
 */
import { postEvent } from "./funnel";

const ENTRANCE_KEY = "shipsite-entrance-seen";

/** True the first time it is called in this tab, false afterwards. */
function firstViewInTab(): boolean {
  try {
    if (sessionStorage.getItem(ENTRANCE_KEY)) return false;
    sessionStorage.setItem(ENTRANCE_KEY, "1");
    return true;
  } catch {
    // Without sessionStorage the first call cannot be told from the rest;
    // report it as an entrance rather than losing the visit.
    return true;
  }
}

/** One page view of the tab. The first one of the tab is the entrance. */
export function reportPageView(path?: string): void {
  const entrance = firstViewInTab();
  postEvent("page_view", {
    path: path ?? (typeof window !== "undefined" ? window.location.pathname : ""),
    entrance,
    referrer: typeof document !== "undefined" ? document.referrer : "",
  });
}

/** The visitor took a result away. */
export function reportExport(format: string): void {
  postEvent("export", { format });
}

/** The visitor started a purchase. */
export function reportCheckout(plan: string): void {
  postEvent("checkout", { plan });
}

/** The visitor saw the paid offer. The first paid step of the funnel, so the
 * site knows how many people reached it (the owner's step "saw a paywall").
 *
 * Reported once per offer, from the card's own place on the page, when the
 * card actually comes into view — not when the page merely contains it. The
 * name is the site's own ("paywall_view") so it never doubles the platform
 * kit's "paywall_shown" row in the same table. */
export function reportPaywallView(offer: string): void {
  postEvent("paywall_view", { offer });
}
