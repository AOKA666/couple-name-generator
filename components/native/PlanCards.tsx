"use client";

import { useEffect, useState } from "react";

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
 * The tier cards under the plan prose. Every paid plan carries its own
 * checkout link: buying asks the visitor to sign in first, and the site's own
 * email sign-in on this page works now. The allowance lines come from
 * GET /api/pay/plan, never from this page's own copy.
 */
export default function PlanCards({ tiers }: { tiers: PlanCard[] }) {
  const [allowances, setAllowances] = useState<Record<string, string>>({});

  useEffect(() => {
    let alive = true;
    (async () => {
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
    <div className="plan-cards">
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
          >
            {`Buy ${tier.name}`}
          </a>
        </div>
      ))}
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
      {" "}&mdash; sign in with the email address you bought with and cancel in one click; your plan stays
      active to the end of the period you paid for.
    </p>
  );
}

/** One buy control in the comparison table: a real checkout link for its tier. */
export function AuthBuy({ tierId, label }: { tierId: string; label: string }) {
  return (
    <a
      className="plan-buy"
      data-shipsite-checkout="true"
      data-product={tierId}
      href={`/api/pay/checkout?plan=${tierId}`}
    >
      {label}
    </a>
  );
}
