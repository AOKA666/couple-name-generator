"use client";

import { useEffect } from "react";
import { trackSeen } from "@/lib/shipsite-events";
import { installShipsiteFunnel } from "@/lib/shipsite-funnel";

/**
 * The site's own selling-funnel measurement (the owner's step "saw a paywall").
 *
 * The measurement kit's installer lives in components/SiteEvents.tsx, a
 * platform-owned file mounted by the kit's own Layout. This site renders its
 * chrome from components/site/SiteChrome.tsx instead, so that component never
 * mounted and the funnel never ran: the pricing page's paid cards carried
 * their data-shipsite-paywall mark, but no visitor was ever counted for
 * seeing one. This component installs the same delegate on every page of the
 * site and reports through the same sink (track → /api/_site/events → D1), so
 * paywall_shown and cta_click are recorded where the other steps are.
 */
export function SellingFunnel() {
  useEffect(() => {
    try {
      // trackSeen (not track): the site's own helper reports the steps it
      // measures itself (paywall_shown from the paid card the visitor saw),
      // and trackSeen drops the delegate's report for a step the site has
      // already sent. One visitor, one step, counted once.
      installShipsiteFunnel((name, props) => trackSeen(name, props));
    } catch {
      /* the page keeps working without the funnel */
    }
  }, []);
  return null;
}
