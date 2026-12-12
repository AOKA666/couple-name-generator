/**
 * The site's own event reporting (P29: the owner's growth decisions rest on
 * measured visitor behaviour).
 *
 * The platform's measurement kit (lib/shipsite-events.ts, lib/shipsite-funnel.js,
 * components/SiteEvents.tsx — platform-owned, rewritten on every build) reports
 * the funnel's own steps to *this site's* Worker as well (POST /api/_site/events,
 * handled by backend/api.mjs), which stores them in the D1 bound as DB. Studio's
 * data view reads production's own table for the owner's funnel, so the names
 * here are the contract's names:
 *
 *   - page_view      — every page view of the tab; the first one carries
 *                      props.entrance = true, the way an entrance is marked.
 *   - result         — the tools report it themselves when they produce one.
 *   - paywall_shown  — the visitor saw a paid card. The site reports this
 *                      step itself, from the paid card that was really on
 *                      screen (components/native/PlanCards.tsx), and the
 *                      platform's selling-funnel delegate reports the same
 *                      step through trackSeen, which drops its report when
 *                      the site has already sent one: a visitor is counted
 *                      once for this step.
 *   - price_view     — a priced offer was viewed, with the place it was seen.
 *   - cta_click      — the visitor pressed a buy or upgrade control. Reported
 *                      by the platform's one delegate; the site never reports
 *                      this step itself.
 *   - checkout       — the visitor started a purchase.
 *   - first_paid_use — the buyer's first paid-lane use after the purchase.
 *
 * Every event is reported through the measurement kit's own track(), so it
 * carries the visit's id and the environment the page was built for, and lands
 * in the same table as the kit's events.
 *
 * It never throws and never blocks the page; errors are swallowed on purpose.
 */
import { track } from "./shipsite-events";

const ENTRANCE_KEY = "shipsite-entrance-seen";

/**
 * Whether this page load already reported the "saw a paywall" step. The step
 * is one moment in a visit, so it is reported once even when the page shows
 * more than one paid card.
 */
let paywallShownReported = false;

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
  track("page_view", {
    path: path ?? (typeof window !== "undefined" ? window.location.pathname : ""),
    entrance,
    referrer: typeof document !== "undefined" ? document.referrer : "",
  });
}

/** The visitor took a result away. */
export function reportExport(format: string): void {
  track("export", { format });
}

/** The visitor started a purchase. */
export function reportCheckout(plan: string): void {
  track("checkout", { plan });
}

/**
 * A priced offer was viewed. Reported with the place the price was seen
 * ("pricing" for the pricing page's cards, "tool" for an offer shown beside
 * a tool), as the contract asks.
 */
export function reportPriceView(where: string): void {
  track("price_view", { where });
}

/**
 * The buyer's first paid-lane use after the purchase: the moment a subscriber
 * runs the paid job they bought. Reported once per buyer (the Worker keeps
 * the first one), so the step counts people, not sessions.
 */
export function reportFirstPaidUse(planId: string): void {
  track("first_paid_use", { plan_id: planId });
}

/**
 * The visitor saw a paid card: the step the owner's funnel was missing.
 *
 * The platform's selling delegate (lib/shipsite-funnel.js) sees the same
 * step from the card's data-shipsite-paywall mark, but only the first
 * delegate that installs wins and its report did not reach this site's own
 * event table. So this site reports the step itself, from the card the
 * visitor actually saw, and the delegate's report for the same card is
 * dropped rather than counted twice: a visitor is one person who saw the
 * offer, not two.
 *
 * The step is counted once for the visitor, not once for every paid card on
 * the page: "saw a paywall" is one moment in a visit, and a pricing page
 * with two paid offers must not count the same person twice. The offer the
 * visitor saw first is the one recorded.
 */
export function reportPaywallShown(offerId: string): void {
  if (paywallShownReported) return;
  paywallShownReported = true;
  track("paywall_shown", { offer_id: offerId });
}
