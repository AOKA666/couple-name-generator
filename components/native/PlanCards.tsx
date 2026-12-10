"use client";

import { useEffect, useRef, useState } from "react";

import { postEvent } from "@/lib/funnel";

let configPromise: Promise<boolean> | null = null;
/** Sign-in readiness, fetched once per page from the Worker's own config. */
function authSignInReady(): Promise<boolean> {
  if (!configPromise) {
    configPromise = fetch("/api/auth/config")
      .then((r) => r.json())
      .then((c) => Boolean(c?.sign_in_ready))
      .catch(() => false);
  }
  return configPromise;
}

export type PlanCard = {
  id: string;
  name: string;
  price: string;
  period: string;
  intro?: string;
};

type Limits = {
  ai_runs_per_month?: number;
  ai_runs_total?: number;
  pairs_per_run?: number;
  saved_results?: number;
  never_expires?: boolean;
};

/** Human line for one plan's limits, built from the /api/pay/plan answer. */
function limitsLine(limits: Limits | undefined, period: string): string {
  if (!limits) return "";
  const bits: string[] = [];
  if (typeof limits.ai_runs_per_month === "number" && limits.ai_runs_per_month > 0) {
    bits.push(`${limits.ai_runs_per_month} AI naming runs a month`);
  }
  if (typeof limits.ai_runs_total === "number") {
    bits.push(`${limits.ai_runs_total} AI naming runs that never expire`);
  }
  if (typeof limits.pairs_per_run === "number" && limits.pairs_per_run > 1) {
    bits.push(`blends up to ${limits.pairs_per_run} names per run`);
  }
  if (typeof limits.saved_results === "number" && limits.saved_results > 0) {
    bits.push(`${limits.saved_results} saved results`);
  }
  if (!bits.length) bits.push(period === "month" || period === "year" ? "no AI naming runs" : "");
  return bits.join(", ");
}

/**
 * The tier cards under the plan prose. Each card is a real checkout link from
 * the first paint: buying needs an account, and the site's sign-in works now
 * (email and password, Google once the owner sets up its client), so the
 * Worker's GET /api/pay/checkout sends a signed-out buyer to /sign-in/ and
 * brings them back to the checkout. Only if GET /api/auth/config answers that
 * sign-in is not set up at all (sign_in_ready false) do the cards fall back to
 * a coming-soon note with no buy control. The allowance lines come from
 * GET /api/pay/plan, never from this page's own copy.
 */
export default function PlanCards({ tiers }: { tiers: PlanCard[] }) {
  const [signInReady, setSignInReady] = useState<boolean | null>(null);
  const notReady = signInReady === false;
  const [allowances, setAllowances] = useState<Record<string, string>>({});
  const cardsRef = useRef<HTMLDivElement | null>(null);

  // Measurement, step "saw a paywall": the plan cards are the paywall, so the
  // event fires once the cards actually reach the visitor's viewport (a card
  // below the fold never seen is not counted). The buy click is its own step.
  useEffect(() => {
    const node = cardsRef.current;
    if (!node) return;
    let seen = false;
    const markSeen = () => {
      if (seen) return;
      seen = true;
      postEvent("price_view", { where: "pricing-plan-cards" });
    };
    if (typeof IntersectionObserver === "undefined") {
      markSeen();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          markSeen();
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const ready = await authSignInReady();
        if (alive) setSignInReady(ready);
      } catch {
        /* the Worker did not answer: keep the working checkout link rather
           than pretending the plans are not on sale */
      }
      try {
        const plan = await fetch("/api/pay/plan").then((r) => r.json());
        if (alive && Array.isArray(plan?.plans)) {
          const next: Record<string, string> = {};
          for (const p of plan.plans) next[p.id] = limitsLine(p.limits, p.period);
          setAllowances(next);
        }
      } catch {
        /* the allowance lines stay empty rather than inventing numbers */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="plan-cards" ref={cardsRef}>
      {tiers.map((tier, i) => (
        <div className={i === 0 ? "plan-card plan-card--lead" : "plan-card"} key={tier.id}>
          <h3>{tier.name}</h3>
          <p className="plan-price">
            {tier.price}
            {tier.intro ? <span className="plan-intro"> {tier.intro}</span> : null}
          </p>
          <p className="plan-allowance">{allowances[tier.id] || "\u00a0"}</p>
          <a
            className="plan-buy"
            data-shipsite-checkout="true"
            data-product={tier.id}
            href={`/api/pay/checkout?plan=${tier.id}`}
            aria-disabled={notReady ? "true" : undefined}
            tabIndex={notReady ? -1 : undefined}
            onClick={() => postEvent("checkout", { tier: tier.id, where: "pricing-plan-cards" })}
          >
            {notReady ? "Coming soon" : `Buy ${tier.name}`}
          </a>
        </div>
      ))}
      {notReady ? (
        <p className="plan-free-note">
          Paid plans are not on sale yet while sign-in is being set up. Everything here is free right
          now: blending two names, couple nicknames and wedding hashtags, with no cap and no account.
        </p>
      ) : null}
    </div>
  );
}

/** The signed-in buyer's own place to manage or cancel the plan. */
export function BillingPortalLink() {
  return (
    <p className="billing-portal-line">
      <a href="/api/pay/portal" data-shipsite-billing-portal="true">
        Manage or cancel your plan
      </a>
      {" "}&mdash; sign in with the email and password you bought with (or Google once it is switched on) and
      cancel in one click; your plan stays active to the end of the period you paid for.
    </p>
  );
}

/**
 * One buy control in the comparison table: a real checkout link for its own
 * tier, the same as the cards, and a coming-soon note only when the Worker
 * says sign-in is not set up at all.
 */
export function AuthBuy({ tierId, label }: { tierId: string; label: string }) {
  const [ready, setReady] = useState<boolean | null>(null);
  const notReady = ready === false;
  useEffect(() => {
    let alive = true;
    authSignInReady()
      .then((v) => {
        if (alive) setReady(v);
      })
      .catch(() => {
        /* keep the working checkout link */
      });
    return () => {
      alive = false;
    };
  }, []);
  return (
    <a
      className="plan-buy"
      data-shipsite-checkout="true"
      data-product={tierId}
      href={`/api/pay/checkout?plan=${tierId}`}
      aria-disabled={notReady ? "true" : undefined}
      tabIndex={notReady ? -1 : undefined}
      onClick={() => postEvent("checkout", { tier: tierId, where: "pricing-compare-table" })}
    >
      {notReady ? "Coming soon" : label}
    </a>
  );
}
