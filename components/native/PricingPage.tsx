import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { Inline, Paragraphs } from "./Inline";
import { uiStringsFor } from "@/lib/ui-strings";
import PriceView from "@/components/PriceView";
import type { NativeRouteProps } from "@/components/native/registry";

type PlanItem = {
  title: string;
  body?: string;
  plan?: string;
  lead?: string;
  price?: string;
  priceNote?: string;
  runs?: string;
  billing?: string;
  features?: string[];
  cta?: { label: string; href: string };
};

type Section = {
  id: string;
  title?: string;
  body?: string;
  items?: PlanItem[];
  paymentMarks?: string;
  steps?: { title: string; body: string }[];
  table?: { caption?: string; columns: string[]; rows: { cells: string[]; observedAt?: string }[] };
};

/** Pricing: a conventional, scannable pricing page — plan cards side by side,
 * one comparison table, how payment works, FAQ. Every paid card's button goes
 * straight to that plan's checkout. */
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
          </div>
        </section>
        <div className="section-inner reading-col">
          <PriceView />
          {sections.map((section) => (
            <section className="tool-section" key={section.id} id={section.id}>
              <h2>{section.title}</h2>
              {section.items && !section.table ? (
                <>
                  <div className="plan-cards">
                    {section.items.map((item, i) => (
                      <div
                        className={
                          item.plan === "pro" || (!item.plan && i === 0)
                            ? "plan-card plan-card--lead"
                            : "plan-card"
                        }
                        key={item.plan ?? item.title}
                      >
                        <h3>{item.title}</h3>
                        {item.lead ? <p className="plan-lead">{item.lead}</p> : null}
                        {item.price ? (
                          <p className="plan-price">
                            <strong>{item.price}</strong>
                            {item.priceNote ? <span className="plan-price-note">{item.priceNote}</span> : null}
                          </p>
                        ) : null}
                        {item.runs ? <p className="plan-fact">{item.runs}</p> : null}
                        {item.billing ? <p className="plan-fact plan-billing">{item.billing}</p> : null}
                        {item.features && item.features.length ? (
                          <ul className="plan-features">
                            {item.features.map((line) => (
                              <li key={line}>{line}</li>
                            ))}
                          </ul>
                        ) : null}
                        {item.body ? <p><Inline text={item.body} /></p> : null}
                        {item.plan && item.plan !== "free" && item.price ? (
                          <a
                            className="go-button"
                            href={`/api/pay/checkout?plan=${item.plan}`}
                            data-shipsite-checkout=""
                            data-product={item.plan}
                          >
                            {item.billing === "One-time" ? `Buy ${item.title}` : `Choose ${item.title}`}
                          </a>
                        ) : item.cta ? (
                          <a className="go-button" href={item.cta.href}>{item.cta.label}</a>
                        ) : null}
                      </div>
                    ))}
                  </div>
                  {sections.flatMap((s) => s.paymentMarks ? [s.paymentMarks] : [])[0] === section.paymentMarks && section.paymentMarks ? (
                    <p className="payment-marks">{section.paymentMarks}</p>
                  ) : null}
                </>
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
                          {row.cells.map((cell, j) => <td key={j}>{cell}</td>)}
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
