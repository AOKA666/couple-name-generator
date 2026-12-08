"use client";

import { useEffect } from "react";

import { postEvent } from "@/lib/funnel";

/** The selling funnel's price_view: fired once when a page shows prices. */
export default function PriceView() {
  useEffect(() => {
    postEvent("price_view", {});
  }, []);
  return null;
}
