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
  table?: {
    caption?: string;
    columns: string[];
    rows: { cells: string[]; recordKey?: string; observedAt?: string }[];
    lastCheckedAt?: string;
  };
};

/** Pricing on this site is informational: one plan, $0, nothing for sale. There
 * is no checkout link on this page, no billing toggle and no sign-in. */
export default function PricingPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as Section[];
  const lastChecked = sections.find((s) => s.table?.lastCheckedAt)?.table?.lastCheckedAt;

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="pricing-head">
          <div className="section-inner">
            <h1>{content.h1 ?? content.title}</h1>
            <p className="lede">{content.heroText ?? content.description}</p>
            <p className="pricing-cta">
              <a className="button button--primary" href="/" data-cta="primary">
                {content.ctas?.[0]?.label ?? "Blend two names free"}
              </a>
              <a className="quiet-link" href="/name-combiner/">Try the name combiner</a>
            </p>
          </div>
        </section>

        <div className="section-inner reading-col">
          {sections.map((section) => (
            <section className="tool-section" key={section.id} id={section.id}>
              {section.title ? <h2>{section.title}</h2> : null}

              {section.items && section.items.length > 0 ? (
                <div className={section.id === "free-plan" ? "free-plan" : "plan-cards"}>
                  {section.items.map((item) => (
                    <div className={section.id === "free-plan" ? "free-plan-card" : "plan-card"} key={item.title}>
                      <h3>{item.title}</h3>
                      <p><Inline text={item.body} /></p>
                    </div>
                  ))}
                </div>
              ) : null}

              {section.body ? <div className="prose"><Paragraphs text={section.body} /></div> : null}

              {section.steps && section.steps.length > 0 ? (
                <ol className="step-list">
                  {section.steps.map((step) => (
                    <li key={step.title}>
                      <h3>{step.title}</h3>
                      <p><Inline text={step.body} /></p>
                    </li>
                  ))}
                </ol>
              ) : null}

              {section.table ? (
                <>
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
                              <td key={j} data-label={section.table?.columns[j]}>
                                <Inline text={cell} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {section.table.lastCheckedAt ? (
                    <p className="last-checked">
                      {t.lastUpdated}{" "}
                      <time dateTime={section.table.lastCheckedAt}>{section.table.lastCheckedAt}</time>
                    </p>
                  ) : null}
                </>
              ) : null}
            </section>
          ))}

          {content.faq && content.faq.length > 0 ? (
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
          ) : null}

          {lastChecked ? null : route.lastModified ? (
            <p className="last-checked">
              {t.lastUpdated} <time dateTime={route.lastModified}>{route.lastModified}</time>
            </p>
          ) : null}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
