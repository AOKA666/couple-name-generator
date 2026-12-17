import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import NicknameTool from "./NicknameTool";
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

/** Couple nickname generator: centred sheet on the rose band, one narrow
 * reading column below — a different skeleton from the wedding and home
 * pages, built around a tool with one style picker. */
export default function CoupleNicknameGeneratorPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as Section[];
  const updated = (content as { updated?: string }).updated;
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="tool-head">
          <div className="section-inner tool-stage-solo">
            <h1>{content.h1 ?? content.title}</h1>
          </div>
        </section>
        <section className="tool-stage" id="tool">
          <div className="section-inner tool-stage-solo">
            <NicknameTool strings={t} showOffer={false} />
            <p className="tool-lede">{content.heroText ?? content.description}</p>
            {updated ? (
              <p className="last-checked">
                {t.lastUpdated} <time dateTime={updated}>{updated}</time>
              </p>
            ) : null}
          </div>
        </section>
        {sections.map((section) => (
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
            <div className="section-inner reading-col">
              <h2>{(content as { faqTitle?: string }).faqTitle ?? t.faqTitle}</h2>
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
        <section className="tool-section" id="try-more">
          <div className="section-inner reading-col">
            <p className="closing-line">
              {/* The closing action repeats the tool's own words, so it reads
                  as the same action the visitor just learned, not a new offer. */}
              <a href="#nickname-tool">
                {t.nicknamePrimaryNotReady} and {t.nicknamePrimaryReady.charAt(0).toLowerCase()}
                {t.nicknamePrimaryReady.slice(1)}
              </a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
