import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { Inline, Paragraphs } from "./Inline";
import PlanCards, { BillingPortalLink } from "./PlanCards";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = {
  id: string;
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
};

// The pricing contract's tiers, each with its own checkout link. Both the
// monthly and the annual set are rendered, so every tier for sale is buyable.
const TIERS = [
  { id: "free", name: "Free", price: "$0", period: "forever", intro: "no account needed" },
  { id: "pro", name: "Pro", price: "$9/month", period: "month", intro: "$2 for your first month, then $9/month" },
  { id: "pro-annual", name: "Pro", price: "$7.50/mo", period: "year", intro: "billed $90 yearly — saves $18 a year vs the regular monthly price" },
  { id: "studio", name: "Studio", price: "$19/month", period: "month" },
  { id: "studio-annual", name: "Studio", price: "$15.83/mo", period: "year", intro: "billed $190 yearly — the full 640-run allowance still lands fresh every month, not as one upfront batch" },
  { id: "pack-100", name: "100 AI runs", price: "$6 once", period: "once" },
  { id: "pack-300", name: "300 AI runs", price: "$15 once", period: "once" },
];

/** Pricing, the way the owner asked for it: the plan cards carry every price
 * once — no comparison table, no second price list. Each paid card carries
 * its own checkout link; checkout asks the visitor to sign in first. */
export default function PricingPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as Section[];
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="pricing-head">
          <div className="section-inner">
            <h1>{content.h1 ?? content.title}</h1>
            <p className="lede">{content.heroText ?? content.description}</p>
            {route.lastModified && (
              <p className="last-checked">
                {t.lastUpdated}{" "}
                <time dateTime={route.lastModified}>{route.lastModified}</time>
              </p>
            )}
          </div>
        </section>
        <div className="section-inner reading-col">
          {sections.map((section) => (
            <section className="tool-section" key={section.id} id={section.id}>
              <h2>{section.title}</h2>
              {section.body ? <div className="prose"><Paragraphs text={section.body} /></div> : null}
              {section.id === "plans" ? (
                <>
                  <PlanCards tiers={TIERS} />
                  <BillingPortalLink />
                </>
              ) : null}
              {section.items && section.id !== "plans" ? (
                <div className="info-card">
                  <ul className="fact-list">
                    {section.items.map((item) => (
                      <li key={item.title}>
                        <h3>{item.title}</h3>
                        <p><Inline text={item.body} /></p>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          ))}
          {content.faq && content.faq.length > 0 && (
            <section className="tool-section" id="faq">
              <h2>{t.faqTitle}</h2>
              <dl className="faq-list">
                {content.faq.map((qa) => (
                  <div key={qa.question}>
                    <dt>{qa.question}</dt>
                    <dd><Inline text={qa.answer} /></dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <p className="closing-line">
            {content.ctas && content.ctas.length > 0 ? (
              <a href={content.ctas[0].href}>{content.ctas[0].label}</a>
            ) : null}
          </p>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
