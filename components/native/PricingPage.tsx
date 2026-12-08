import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { Inline, Paragraphs } from "./Inline";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = {
  id: string;
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: { caption?: string; columns: string[]; rows: { cells: string[]; observedAt?: string; recordKey?: string }[] };
};

/** Pricing: a conventional, scannable pricing page — plan cards, one
 * comparison table, how payment works, FAQ. The owner sells nothing from
 * this page: it renders the plans as content, with the free tool as the
 * action. */
export default function PricingPage({ route, content, config }: NativeRouteProps) {
  // content/pricing.json's recordKeys map onto the pricing contract's tier ids
  const TIER_ID: Record<string, string> = {
    "plan-pro": "pro",
    "plan-pro-yearly": "pro-annual",
    "plan-studio": "studio",
    "plan-studio-yearly": "studio-annual",
    "pack-100": "pack-100",
    "pack-300": "pack-300",
  };
  const tierIdFor = (key: string) => TIER_ID[key] ?? key;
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
                              {j === 0 && row.recordKey ? (
                                <>{" "}
                                  <a
                                    className="plan-buy"
                                    href={`/api/pay/checkout?plan=${tierIdFor(row.recordKey)}`}
                                    data-shipsite-checkout
                                    data-product={tierIdFor(row.recordKey)}
                                  >
                                    Get {cell}
                                  </a>
                                </>
                              ) : null}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {section.table.rows.some((r) => r.observedAt) && (
                    <p className="table-note">
                      {t.tableCheckedPrefix}{" "}
                      <time dateTime={section.table.rows.find((r) => r.observedAt)?.observedAt}>
                        {section.table.rows.find((r) => r.observedAt)?.observedAt}
                      </time>
                    </p>
                  )}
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
          <section className="tool-section" id="manage-subscription">
            <h2>Manage or cancel your subscription</h2>
            <p>
              Monthly plans renew until you cancel. The “Manage your subscription” link opens your
              billing portal, where you can change your plan, update your card or cancel — the same
              place the terms and the questions above point to.
            </p>
            <p className="closing-line">
              <a className="plan-buy" href="/api/pay/portal" data-shipsite-billing-portal>
                Manage your subscription
              </a>
            </p>
          </section>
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
