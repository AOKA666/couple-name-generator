"use client";

// A paid plan's buy control, gated on the site's sign-in being ready
// (GET /api/auth/config's sign_in_ready). While sign-in is not set up no
// visitor can buy, so the plan renders as "coming soon" with no buy
// control at all; once the owner connects Google sign-in the same spot
// becomes the checkout link (data-shipsite-checkout).

import { useEffect, useState } from "react";

type Readiness = "checking" | "ready" | "soon";

let cached: Readiness | null = null;
const listeners = new Set<() => void>();

function setReadiness(next: Readiness): void {
  cached = next;
  listeners.forEach((listener) => listener());
}

function useSignInReady(): Readiness {
  const [state, setState] = useState<Readiness>(() => cached ?? "checking");
  useEffect(() => {
    const listener = () => setState(cached ?? "checking");
    listeners.add(listener);
    if (cached === null) {
      fetch("/api/auth/config", { credentials: "same-origin", headers: { accept: "application/json" }, cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .then((body) => setReadiness(body?.sign_in_ready ? "ready" : "soon"))
        .catch(() => setReadiness("soon"));
    }
    return () => { listeners.delete(listener); };
  }, []);
  return state;
}

/** One paid plan's call to action: the checkout link once sign-in is ready, otherwise a plain "coming soon" note with no buy control. */
export function PlanBuy({ plan, label, soon }: { plan: string; label: string; soon?: string }) {
  const readiness = useSignInReady();
  if (readiness !== "ready") {
    return <span className="plan-soon">{soon ?? "Coming soon"}</span>;
  }
  return (
    <a className="plan-buy" href={`/api/pay/checkout?plan=${plan}`} data-shipsite-checkout data-product={plan}>
      {label}
    </a>
  );
}

/** The billing-portal link, gated the same way: it needs a signed-in session to be usable. */
export function PortalBuy({ label }: { label: string }) {
  const readiness = useSignInReady();
  if (readiness !== "ready") {
    return <span className="plan-soon">Billing portal opens once sign-in is available</span>;
  }
  return (
    <a className="plan-buy" href="/api/pay/portal" data-shipsite-billing-portal>
      {label}
    </a>
  );
}
