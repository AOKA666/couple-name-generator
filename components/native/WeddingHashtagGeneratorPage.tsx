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

/** Sections this long read with the tool's own result beside them, so the eye
 * has something to land on in every screen of prose. */
const ASIDE_TITLES = new Set(["Choosing a tag guests will use", "How the hashtag tool builds your tags"]);

/** Wedding hashtag generator: slim rose band, the tag tool pulled up onto it,
 * an aside of the tool's own notes, then the page's sections. Its own
 * skeleton — not the home page's first-screen grid. */
export default function WeddingHashtagGeneratorPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as Section[];
  const exampleTable = sections.find((section) => section.table)?.table;
  const exampleTags = exampleTable?.rows.map((row) => row.cells[0]) ?? [];
  const phraseTag = exampleTable?.rows.find((row) => row.cells[0] === "Phrase blend")?.cells[1] ?? "";
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="tool-head">
          <div className="section-inner">
            <h1>{content.h1 ?? content.title}</h1>
            {content.heroHint ? <p className="tool-hint">{content.heroHint}</p> : null}
            {route.lastModified && (
              <p className="last-checked">
                {t.lastUpdated}{" "}
                <time dateTime={route.lastModified}>{route.lastModified}</time>
              </p>
            )}
          </div>
        </section>
        <section className="tool-stage" id="tool">
          <div className="section-inner tool-stage-inner">
            <HashtagTool strings={t} />
            <aside className="stage-aside">
              <h2>{t.hashtagAsideTitle}</h2>
              <p>{t.hashtagTipLine}</p>
            </aside>
          </div>
          <div className="section-inner tool-stage-solo">
            <p className="tool-lede">{content.heroText ?? content.description}</p>
          </div>
        </section>
        {sections.map((section) => {
          const aside = !ASIDE_TITLES.has(section.title ?? "") ? null : section.title === "How the hashtag tool builds your tags" ? (
            <aside className="section-aside">
              <figure className="aside-figure">
                <figcaption>Worked example</figcaption>
                <p className="aside-splice">Olivia + Liam</p>
                <p className="aside-result">{phraseTag || "#LiviamSaysIDo"}</p>
                <p className="aside-note">Olivia and Liam blend into “Liviam”; the tool then wraps that blend in wedding phrases guests already type.</p>
              </figure>
            </aside>
          ) : (
            <aside className="section-aside">
              <h3 className="aside-title">{exampleTable?.caption ?? "The tool's own tags"}</h3>
              <ul className="aside-tags">
                {exampleTags.map((tag) => (
                  <li key={tag}><span className="tag-word-sm">{tag}</span></li>
                ))}
              </ul>
            </aside>
          );
          return (
            <section className="tool-section" key={section.id} id={section.id}>
              <div className={aside ? "section-inner section-split" : "section-inner"}>
                {aside ? (
                  <div className="split-main">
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
                ) : (
                  <>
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
                  </>
                )}
                {aside}
              </div>
            </section>
          );
        })}
        {content.faq && content.faq.length > 0 && (
          <section className="tool-section" id="faq">
            <div className="section-inner section-split">
              <div className="split-main">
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
              <aside className="section-aside" aria-label="Quick facts">
                <h3 className="aside-title">Quick facts</h3>
                <ul className="key-numbers">
                  <li>
                    <span className="num">Free</span>
                    <span className="label">no account, no cap</span>
                  </li>
                  <li>
                    <span className="num">In-browser</span>
                    <span className="label">nothing you type is uploaded</span>
                  </li>
                  <li>
                    <span className="num">Several</span>
                    <span className="label">styles: plain blends, phrase tags, full names</span>
                  </li>
                </ul>
              </aside>
            </div>
          </section>
        )}
        <section className="tool-section">
          <div className="section-inner">
            <p className="closing-line">
              <a href="#hashtag-tool">{t.hashtagPrimaryReady}</a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
