"use client";

import { useEffect, useState } from "react";

/**
 * What stands beside the offer on /pricing/: the refund and cancellation terms
 * in plain words, and this week's real result count read from the site's own
 * event rows (GET /api/stats). Nothing here is invented: when the count cannot
 * be read, or the week holds none yet, the line says so instead of putting a
 * number on the page.
 */
type Stats = { blends_7d: number | null; window_days: number };

export default function OfferProof() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (alive && body) setStats({ blends_7d: body.blends_7d ?? null, window_days: body.window_days ?? 7 });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const count = stats?.blends_7d;
  const days = stats?.window_days ?? 7;
  const countLine =
    typeof count === "number" && count > 0
      ? `${count.toLocaleString("en-US")} name blends ran in this tool in the last ${days} days, counted on this site.`
      : count === 0
        ? `This week's real blend count starts from zero: no blends have been counted in the last ${days} days yet.`
        : `This week's blend count is read from this site's own data; the numbers appear here as they come in.`;

  return (
    <div className="offer-proof">
      <p className="offer-proof-terms">
        <strong>Refunds and cancellation.</strong> Cancel any time from the billing page — cancelling stops the
        next renewal and your plan stays active to the end of the period you paid for. If the plan is not for you,
        ask for a full refund within 14 days of your first charge and you get your money back; one-off run packs
        are refunded the same way, within 14 days, while the runs are unused.
      </p>
      <p className="offer-proof-count" data-shipsite-results-count="true">
        {countLine}
      </p>
    </div>
  );
}
