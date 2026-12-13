"use client";

import { useEffect, useRef, useState } from "react";
import { reportCheckout, reportPaywallShown, reportPriceView } from "@/lib/site-analytics";
import {
  RECENT_RESULTS_FALLBACK,
  RECENT_RESULTS_SLOT,
  recentResultsSentence,
} from "@/lib/recent-results";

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

/**
 * The site's own real count: results the tools produced in the last seven days.
 */
type RecentResults = { results: number | null; days: number; countedAt: string } | null;

/**
 * The count the Worker read from the live events table and put in the served
 * HTML (meta[name="shipsite-recent-results"]). Reading it here means the
 * first paint on a page already shows the site's own number instead of
 * waiting for a request to come back. Nothing is shown when the counter
 * could not be read: a made-up number never stands in for the real one.
 *
 * The day the count was taken comes back with it, so the sentence the client
 * renders is the very same sentence the Worker wrote into the served HTML.
 */
function recentFromDocument(): RecentResults {
  if (typeof document === "undefined") return null;
  const meta = document.querySelector('meta[name="shipsite-recent-results"]');
  const value = Number(meta?.getAttribute("content"));
  if (!meta || !Number.isFinite(value)) return null;
  const days = Number(meta.getAttribute("data-days")) || 7;
  return { results: value, days, countedAt: meta.getAttribute("data-counted-at") ?? "" };
}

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
 * The terms that sit beside each offer, so a buyer sees what happens after
 * they pay without hunting for it. What each line may say is fixed by the
 * pricing contract: a renewing plan states what it renews at and that it can
 * be cancelled, a one-time pack states that it never expires and does not
 * renew. The refund terms are the site's own (content/refunds.json): a plan
 * bought is refunded in full when the refund is asked for within 14 days of
 * the first charge, and a pack is refunded while its runs are unused.
 */
function termsLine(tier: PlanCard, primary: boolean): string {
  if (tier.period === "once") {
    // The full terms are stated once, on the first pack; the second pack
    // keeps its own terms without repeating the same sentence verbatim.
    return primary
      ? "One-time payment: these runs never expire and do not renew. Refundable while the runs are unused."
      : "One-time payment: no subscription and nothing to cancel; the runs stay in your account until you spend them.";
  }
  const renewal = tier.period === "year" ? "yearly" : "monthly";
  // The refund terms are stated once, on the first renewing card; the other
  // renewing cards keep their renewal and cancellation terms.
  return primary
    ? `Renews ${renewal}. Cancel anytime. Full refund if you ask within 14 days of your first charge.`
    : `Renews ${renewal}. Cancel anytime.`;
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
  const [recent, setRecent] = useState<RecentResults>(() => recentFromDocument());
  // Each paid card's node is held in its own slot, so every paid offer is
  // observed on its own: one shared ref would keep only the last card, and
  // the owner's funnel would lose the offers above it.
  const paidCardNodes = useRef(new Map<string, HTMLDivElement>());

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
    })();
    return () => {
      alive = false;
    };
  }, []);

  // The owner's "saw the price" step: recorded once per paid offer, when that
  // card actually comes into the visitor's viewport — not when the page
  // merely carries it in the markup. A card is watched on its own, so the
  // offer a visitor scrolled to is the offer that is counted.
  //
  // The "saw a paywall" step: the owner's missing funnel step. It is
  // reported here, from the paid card the visitor actually saw, because the
  // platform delegate's report for the same card is dropped when the site has
  // reported it itself (components/site/SellingFunnel.tsx reports the
  // delegate's steps through trackSeen, which skips a step the site's own
  // helper already sent). One visitor, one step, counted once.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const reported = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const offer = (entry.target as HTMLElement).getAttribute("data-shipsite-offer");
          if (!offer || reported.has(offer) || !entry.isIntersecting) continue;
          reported.add(offer);
          reportPriceView("pricing");
          // The owner's step "saw a paywall": the visitor really has this
          // paid card in front of them now (half of it on screen).
          reportPaywallShown(offer);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.5 },
    );
    for (const node of paidCardNodes.current.values()) observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // The card that states the full terms: the first renewing plan and the
  // first one-time pack. The rest keep their own terms without repeating
  // the same sentence.
  const firstRenewing = tiers.findIndex((t) => t.id !== "free" && t.period !== "once");
  const firstOnce = tiers.findIndex((t) => t.period === "once");
  return (
    <div className="plan-cards">
      {tiers.map((tier, i) => {
        const paid = tier.id !== "free";
        return (
          <div
            className={i === 0 ? "plan-card plan-card--lead" : "plan-card"}
            key={tier.id}
            ref={
              paid
                ? (node: HTMLDivElement | null) => {
                    if (node) paidCardNodes.current.set(tier.id, node);
                    else paidCardNodes.current.delete(tier.id);
                  }
                : undefined
            }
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
            {paid ? (
              <p className="plan-terms">
                {termsLine(tier, i === firstRenewing || i === firstOnce)} <a href="/refunds/">Refund policy</a>
              </p>
            ) : null}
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
        {/*
          The count paragraph. The Worker reads the site's own events table and
          writes the real sentence into this paragraph in the served HTML; the
          client renders the very same sentence from the meta tag the Worker
          left beside it, so the first paint carries the number and hydration
          matches the page. With no count to show, the honest line stands
          instead: a number is never invented.
        */}
        <p className="plan-trust-count" {...{ [RECENT_RESULTS_SLOT]: "true" }}>
          {recent && Number.isFinite(recent.results) && recent.results !== null
            ? recentResultsSentence(recent.results, recent.days ?? 7, recent.countedAt)
            : RECENT_RESULTS_FALLBACK}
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
