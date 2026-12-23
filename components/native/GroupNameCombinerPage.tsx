import { Fragment } from "react";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { Inline, Paragraphs } from "./Inline";
import { uiStringsFor } from "@/lib/ui-strings";
import GroupBlendTool from "@/components/native/GroupBlendTool";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = {
  id: string;
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: { caption?: string; columns: string[]; rows: { cells: string[]; observedAt?: string }[] };
};

/** Group name combiner: the tool comes first, exactly as the approved
 * composition draws it — a compact headline line, the working blend sheet
 * with its add-a-name control, and only then the written methods, examples
 * and tests that answer the questions below the fold. The page closes back
 * at the tool, with the tool's own verb. */
export default function GroupNameCombinerPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as Section[];
  const faqSection = sections.find((section) => section.id === "faq");
  const bodySections = sections.filter((section) => section.id !== "faq");
  const ctas = content.ctas ?? [];
  const primaryCta = ctas.find((cta) => cta.primary) ?? ctas[0];
  const otherCtas = ctas.filter((cta) => cta !== primaryCta);
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="tool-head tool-head--tight">
          <div className="section-inner">
            <h1>{content.h1 ?? content.title}</h1>
            {content.heroHint ? <p className="tool-hint"><Inline text={content.heroHint} /></p> : null}
          </div>
        </section>
        <section className="tool-section tool-section--flush" id="group-blend">
          <div className="section-inner">
            <div className="first-screen">
              <GroupBlendTool strings={t} toolId="group-blend-tool" />
            </div>
            {route.lastModified ? (
              <p className="last-checked">
                {t.lastUpdated} <time dateTime={route.lastModified}>{route.lastModified}</time>
              </p>
            ) : null}
          </div>
        </section>
        {bodySections.map((section) => (
          <section className="tool-section" key={section.id} id={section.id}>
            <div className="section-inner reading-col">
              <h2>{section.title}</h2>
              {section.body ? <div className="prose"><Paragraphs text={section.body} /></div> : null}
              {section.steps ? (
                <ol className="steps-list">
                  {section.steps.map((step) => (
                    <li key={step.title}>
                      <h3>{step.title}</h3>
                      <p><Inline text={step.body} /></p>
                    </li>
                  ))}
                </ol>
              ) : null}
              {section.items && !section.steps ? (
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
                            <td key={j}>{j === 0 ? cell : <Inline text={cell} />}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          </section>
        ))}
        {faqSection && content.faq && content.faq.length > 0 && (
          <section className="tool-section" id="faq">
            <div className="section-inner reading-col">
              <h2>{faqSection.title ?? t.faqTitle}</h2>
              <dl className="faq-list">
                {content.faq.map((qa) => (
                  <div key={qa.question}>
                    <dt>{qa.question}</dt>
                    <dd><Inline text={qa.answer} /></dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        )}
        <section className="tool-section" id="where-to-start">
          <div className="section-inner reading-col">
            <p className="closing-line">
              <a href="#group-blend">{t.groupClosingVerb}</a>
              {otherCtas.length > 0 ? (
                <>
                  {" · "}
                  {otherCtas.map((cta, i) => (
                    <Fragment key={cta.href + cta.label}>
                      {i > 0 ? " · " : null}
                      <a href={cta.href}>{cta.label}</a>
                    </Fragment>
                  ))}
                </>
              ) : null}
              {primaryCta && otherCtas.length === 0 ? (
                <>{" · "}<a href={primaryCta.href}>{primaryCta.label}</a></>
              ) : null}
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
