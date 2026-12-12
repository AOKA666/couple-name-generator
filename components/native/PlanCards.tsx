"use client";

import { useEffect, useRef, useState } from "react";
import { reportCheckout, reportPaywallView } from "@/lib/site-analytics";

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

/** The site's own real count: results the tools produced in the last seven days. */
type RecentResults = { results: number | null; days: number; countedAt: string } | null;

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
 * The tier cards under the plan prose. Their buy controls are rendered from
 * the server: GET /api/auth/config decides the shape. While sign_in_ready is
 * false the plans are shown as coming soon with no buy control, and the page
 * says what is free now; once the owner sets up the site's Google client each
 * card turns into its own checkout link. The allowance lines come from
 * GET /api/pay/plan, never from this page's own copy.
 */
export default function PlanCards({ tiers }: { tiers: PlanCard[] }) {
  const [signInReady, setSignInReady] = useState<boolean>(false);
  const [allowances, setAllowances] = useState<Record<string, string>>({});
  const [recent, setRecent] = useState<RecentResults>(null);
  // The paid card's node is held through a callback ref, so the observer is
  // set up exactly when the card attaches — never depending on the order of
  // effects and refs.
  const paidCardRef = useRef<HTMLDivElement | null>(null);
  const paidCardObserver = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const ready = await authSignInReady();
        if (alive) setSignInReady(ready);
      } catch {
        if (alive) setSignInReady(false);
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
      try {
        const stats = await fetch("/api/stats/recent").then((r) => r.json());
        if (alive && stats && typeof stats.results === "number") {
          setRecent({ results: stats.results, days: stats.days ?? 7, countedAt: stats.countedAt ?? "" });
        }
      } catch {
        /* no count is shown rather than an invented one */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // The owner's first paid step ("saw a paywall"): recorded once, when the
  // paid card actually comes into the visitor's viewport — not when the page
  // merely carries it in the markup.
  useEffect(() => {
    const node = paidCardRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    let reported = false;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (reported || !entry.isIntersecting) continue;
          reported = true;
          reportPaywallView(node.getAttribute("data-shipsite-offer") || "paid");
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="plan-cards">
      {tiers.map((tier, i) => {
        const paid = tier.id !== "free";
        return (
          <div
            className={i === 0 ? "plan-card plan-card--lead" : "plan-card"}
            key={tier.id}
            ref={paid ? paidCardRef : undefined}
            {...(paid
              ? {
                  "data-shipsite-paywall": "true",
                  "data-shipsite-moment": "page",
                  "data-shipsite-offer": tier.id,
                }
              : {})}
          >
            <h3>{tier.name}</h3>
            <p className="plan-price">
              {tier.price}
              {tier.intro ? <span className="plan-intro"> {tier.intro}</span> : null}
            </p>
            <p className="plan-allowance">{allowances[tier.id] || "\u00a0"}</p>
            {tier.id === "free" ? (
              <a className="plan-buy plan-buy--free" href="/">
                Use the free tool
              </a>
            ) : (
              <a
                className="plan-buy"
                data-shipsite-cta="true"
                data-shipsite-moment="page"
                data-shipsite-offer={tier.id}
                data-shipsite-checkout="true"
                data-product={tier.id}
                href={`/api/pay/checkout?plan=${tier.id}`}
                aria-disabled={signInReady === false ? "true" : undefined}
                tabIndex={signInReady === false ? -1 : undefined}
                onClick={() => reportCheckout(tier.id)}
              >
                {signInReady === false ? "Coming soon" : `Buy ${tier.name}`}
              </a>
            )}
          </div>
        );
      })}
      {signInReady === false ? (
        <p className="plan-free-note">
          Paid plans are not on sale yet while sign-in is being set up. Everything here is free right
          now: blending two names, couple nicknames and wedding hashtags, with no cap and no account.
        </p>
      ) : null}
      <div className="plan-trust">
        <p className="plan-trust-count">
          {recent && Number.isFinite(recent.results) ? (
            <>
              <strong>{recent.results}</strong>{" "}
              {recent.results === 1 ? "name" : "names"} blended on this site in the last{" "}
              {recent.days ?? 7} days.
            </>
          ) : (
            <>Every blend runs on your own device, in your browser.</>
          )}
        </p>
        <p className="plan-trust-refund">
          Cancel anytime, and ask within 14 days of your first charge for a full refund &mdash; read
          the <a href="/refunds/">refund policy</a> before you buy.
        </p>
      </div>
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
      {" "}&mdash; sign in with the Google account you bought with and cancel in one click; your plan stays
      active to the end of the period you paid for.
    </p>
  );
}

/**
 * One buy control in the comparison table: a real checkout link for its own
 * tier once sign-in is ready, a coming-soon note (no buy control) before.
 */
export function AuthBuy({ tierId, label }: { tierId: string; label: string }) {
  const [ready, setReady] = useState<boolean>(false);
  useEffect(() => {
    let alive = true;
    authSignInReady().then((v) => {
      if (alive) setReady(v);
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
      aria-disabled={!ready ? "true" : undefined}
      tabIndex={!ready ? -1 : undefined}
      onClick={() => reportCheckout(tierId)}
    >
      {ready ? label : "Coming soon"}
    </a>
  );
}
