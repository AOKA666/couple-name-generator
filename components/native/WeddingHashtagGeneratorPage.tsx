import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import HashtagTool from "./HashtagTool";
import { Inline, Paragraphs } from "./Inline";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = {
  id: string;
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: { caption?: string; columns: string[]; rows: { cells: string[]; observedAt?: string }[] };
};

/** Wedding hashtag generator: slim rose band, the tag tool pulled up onto it,
 * an aside of the tool's own notes, then the page's sections. Its own
 * skeleton — not the home page's first-screen grid. */
export default function WeddingHashtagGeneratorPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as Section[];
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="tool-head">
          <div className="section-inner">
            <h1>{content.h1 ?? content.title}</h1>
            <p className="lede">{content.heroText ?? content.description}</p>
          </div>
        </section>
        <section className="tool-stage" id="tool">
          <div className="section-inner tool-stage-inner">
            <HashtagTool strings={t} />
            <aside className="stage-aside">
              <h2>{t.hashtagAsideTitle}</h2>
              <p>{t.hashtagTipLine}</p>
              <p>{t.privacyLine}</p>
            </aside>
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
              {section.items && !section.steps ? (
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
        <section className="tool-section">
          <div className="section-inner">
            <p className="closing-line">
              <a href="#hashtag-tool">{t.hashtagPrimaryReady}</a>
            </p>
            <p className="closing-line closing-related">
              <a href="/ship-name-generator/">Ship name generator</a>
              {" · "}
              <a href="/couple-nickname-generator/">Couple nickname generator</a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
