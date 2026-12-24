import { Points } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { Inline, Paragraphs } from "./Inline";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = {
  id: string;
  anchor?: string;
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: { caption?: string; columns: string[]; rows: { cells: string[]; observedAt?: string }[] };
};

/** Name combiner guide: the same family as the wedding hashtag page — slim
 * rose band with the page's lede and a hand-off to the homepage blend tool
 * (the dual-name combiner, which runs in the visitor's browser), then the
 * page's sections, FAQ and final hand-off. The tool itself lives on the home
 * page; this page explains the splices and links there. */
export default function NameCombinerPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as Section[];
  const handoff = (content as { handoff?: Section }).handoff;
  const updated = (content as { updated?: string }).updated ?? route.lastModified;
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="tool-head">
          <div className="section-inner">
            <h1>{content.h1 ?? content.title}</h1>
          </div>
        </section>
        <section className="tool-stage" id="name-combiner">
          <div className="section-inner tool-stage-solo">
            <p className="tool-lede">{content.heroText ?? content.description}</p>
            {updated ? (
              <p className="last-checked">
                {t.lastUpdated} <time dateTime={updated}>{updated}</time>
              </p>
            ) : null}
            <p className="closing-line">
              <a href="/#blend">{t.primaryReady}</a>
            </p>
          </div>
        </section>
        {sections.map((section) => (
          <section className="tool-section" key={section.id} id={section.id}>
            <div className="section-inner">
              {section.anchor ? <span id={section.anchor} className="anchor-target" aria-hidden="true" /> : null}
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
              {section.items && !section.steps && section.id === "how-it-works" ? (
                <Points items={section.items.map((item) => ({
                  key: item.title,
                  title: item.title,
                  text: <Inline text={item.body} />,
                }))} />
              ) : section.items && !section.steps ? (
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
            </div>
          </section>
        ))}
        {content.faq && content.faq.length > 0 && (
          <section className="tool-section" id="faq">
            <div className="section-inner">
              <h2>{t.faqTitle}</h2>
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
        {handoff && (
          <section className="tool-section" id={handoff.id}>
            <div className="section-inner">
              <h2>{handoff.title}</h2>
              {handoff.body ? <div className="prose"><Paragraphs text={handoff.body} /></div> : null}
            </div>
          </section>
        )}
        <section className="tool-section">
          <div className="section-inner">
            <p className="closing-line">
              <a href="/#blend">{t.primaryReady}</a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
