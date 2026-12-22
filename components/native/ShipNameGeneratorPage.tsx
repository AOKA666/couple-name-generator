import { Points } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import BlendTool from "./BlendTool";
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

/** Ship name generator: the same family as the name combiner page — slim rose
 * band, the blend tool pulled up onto it with the tool's own notes beside it
 * (BlendTool's default preset is the fandom/ship list), then the page's
 * sections. A tool variant of the home blend engine, so it reuses the engine
 * the home page runs. */
export default function ShipNameGeneratorPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as Section[];
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="tool-head">
          <div className="section-inner">
            <h1>{content.h1 ?? content.title}</h1>
            {route.lastModified && (
              <p className="last-checked">
                Last updated <time dateTime={route.lastModified}>{route.lastModified}</time>
              </p>
            )}
          </div>
        </section>
        <section className="tool-stage" id="tool">
          <div className="section-inner tool-stage-solo">
            <BlendTool strings={t} presetStyle="ship" />
            <aside className="stage-aside">
              <h2>{t.blendTitle}</h2>
              <p>{t.blendSubtitle}</p>
              <p>{t.privacyLine}</p>
            </aside>
            <p className="tool-lede">{content.heroHint}</p>
          </div>
        </section>
        {sections.map((section) => (
          <section className="tool-section" key={section.id} id={section.id}>
            <div className="section-inner">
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
              {section.items && !section.steps && section.id === "couples-vs-fandom" ? (
                <Points items={section.items.map((item) => ({
                  key: item.title,
                  title: item.title,
                  text: <Inline text={item.body} />,
                }))} />
              ) : section.items && !section.steps ? (
                <div className="info-card">
                  <ul>
                    {section.items.map((item) => (
                      <li key={item.title}>
                        <strong>{item.title}</strong> — <Inline text={item.body} />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {section.table ? (
                <div className="data-table-wrap" id={section.anchor}>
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
        <section className="tool-section">
          <div className="section-inner">
            <p className="closing-line">
              <a href="#tool">{t.primaryReady}</a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
