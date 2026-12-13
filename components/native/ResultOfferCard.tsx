"use client";

// The result moment's offer card (experiment exp-paywall-result-card-1213):
// exactly one card, directly under the finished free result — never instead
// of it and never cutting the free result short. Each tool instance carries
// its own moment registry, so the card shows under whichever tool's result
// the visitor is looking at, on the home page and every generator page.
import { OfferCard, PaywallMoments } from "@/components/Paywall";
import type { PaywallOffer } from "@/components/Paywall";
import type { UiStrings } from "@/lib/ui-strings";

export default function ResultOfferCard({ t }: { t: UiStrings }) {
  const offer: PaywallOffer = {
    id: "pro-intro",
    tierId: "pro",
    button: t.offerButton,
    terms: t.offerTerms,
    href: "/api/pay/checkout?plan=pro&offer=pro-intro",
  };
  return (
    <PaywallMoments>
      <OfferCard
        moment="result"
        offer={offer}
        title={t.offerTitle}
        bullets={[t.offerBulletAi, t.offerBulletPhone, t.offerBulletSync]}
      />
    </PaywallMoments>
  );
}
