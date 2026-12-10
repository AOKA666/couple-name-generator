"use client";

import { useEffect, useState } from "react";

import { postEvent } from "@/lib/funnel";

/**
 * The end of the buying flow: Waffo sends the buyer back through
 * /api/pay/return, which lands on /pricing/?purchase=<tier>. This reads that
 * mark and asks the Worker who is signed in (GET /api/auth/me), so the buyer
 * sees their purchase acknowledged on the pricing page instead of a silent
 * redirect. The plan named here is the one the webhook actually granted to the
 * account — never a guess from the query string alone.
 */
type Me = { email?: string; plan?: string | null; subscription?: string | null };

const TIER_NAMES: Record<string, string> = {
  pro: "Pro",
  "pro-annual": "Pro (annual)",
  studio: "Studio",
  "studio-annual": "Studio (annual)",
  "pack-100": "100 runs",
  "pack-300": "300 runs",
};

export default function PurchaseReturn() {
  const [tier, setTier] = useState("");
  const [me, setMe] = useState<Me | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const bought = params.get("purchase") || "";
    if (!bought) return;
    setTier(bought);
    // Measurement, step "paid": the provider sent this buyer back to the site
    // through the site's own return route, so the funnel records the payment
    // return once, with the tier the query names.
    postEvent("checkout_completed", { tier: bought, where: "payment-return" });
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        setMe(body && body.account ? body.account : null);
      })
      .catch(() => undefined)
      .finally(() => setChecked(true));
  }, []);

  if (!tier) return null;

  const bought = TIER_NAMES[tier] ?? tier;
  const plan = me?.plan || "";
  const active = !checked
    ? `Payment for ${bought} received — confirming it with our payment provider now.`
    : plan
      ? `Payment received. Your ${plan} plan is active${me?.email ? ` on ${me.email}` : ""}.`
      : `Payment for ${bought} received. It can take a moment to reach your account — sign in again with the same email if the plan does not show here.`;

  return (
    <div className="purchase-return" role="status" data-shipsite-purchase-return="true">
      <p>
        <strong>{active}</strong>
      </p>
      <p>
        <a href="/api/pay/portal" data-shipsite-billing-portal="true">
          Manage or cancel your plan
        </a>{" "}
        — cancelling stops the next renewal and keeps the plan to the end of the period you paid for.
      </p>
    </div>
  );
}
