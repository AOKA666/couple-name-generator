import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { Inline, Paragraphs } from "./Inline";
import PlanCards, { AuthBuy, BillingPortalLink } from "./PlanCards";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = {
  id: string;
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: { caption?: string; columns: string[]; rows: { cells: string[]; recordKey?: string; observedAt?: string }[] };
};

// recordKey in content/pricing.json → tier id the Worker's checkout charges.
const TIER_BY_RECORD: Record<string, string> = {
  "plan-pro": "pro",
  "plan-pro-yearly": "pro-annual",
  "plan-studio": "studio",
  "plan-studio-yearly": "studio-annual",
  "pack-100": "pack-100",
  "pack-300": "pack-300",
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

/** Pricing: a conventional, scannable pricing page — plan cards, one
 * comparison table, how payment works, FAQ. Every paid plan carries its own
 * checkout link; checkout asks the visitor to sign in first. */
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
              {section.items && !section.table ? (
                <div className="plan-cards">
                  {section.items.map((item, i) => (
                    <div className={i === 0 ? "plan-card plan-card--lead" : "plan-card"} key={item.title}>
                      <h3>{item.title}</h3>
                      <p><Inline text={item.body} /></p>
                    </div>
                  ))}
                </div>
              ) : null}
              {section.body ? <div className="prose"><Paragraphs text={section.body} /></div> : null}
              {section.id === "plans" ? (
                <>
                  <PlanCards tiers={TIERS} />
                  <BillingPortalLink />
                </>
              ) : null}
              {section.table ? (
                <div className="data-table-wrap">
                  <table className="data-table">
                    {section.table.caption ? <caption>{section.table.caption}</caption> : null}
                    <thead>
                      <tr>{section.table.columns.map((col) => <th key={col} scope="col">{col}</th>)}</tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row, i) => (
                        <tr key={i}>
                          {row.cells.map((cell, j) => (
                            <td key={j}>
                              {cell}
                              {j === 1 && row.recordKey && TIER_BY_RECORD[row.recordKey] ? (
                                <>
                                  {" "}
                                  <AuthBuy tierId={TIER_BY_RECORD[row.recordKey]} label="Buy" />
                                </>
                              ) : null}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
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
