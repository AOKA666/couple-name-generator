import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { Inline, Paragraphs } from "./Inline";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = {
  id: string;
  /** Extra anchor targets rendered inside the section, so links like
   * /privacy/#paid-runs can land on the section that answers them. */
  anchors?: string[];
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
  table?: { caption?: string; columns: string[]; rows: { cells: string[] }[] };
};

/** Shared document layout for the legal pages (privacy, terms, cookies):
 * a quiet reading column, each policy section its own heading, the cookie
 * table, the FAQ list and every closing call to action rendered. */
export default function LegalPage({ route, content, config }: NativeRouteProps) {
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
              {section.anchors?.map((anchor) => (
                <span key={anchor} id={anchor} />
              ))}
              <h2>{section.title}</h2>
              {section.body ? <div className="prose"><Paragraphs text={section.body} /></div> : null}
              {section.items ? (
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
          {content.ctas && content.ctas.length > 0 && (
            <p className="closing-line">
              {content.ctas.map((cta: { label: string; href: string }, i: number) => (
                <span key={cta.href}>
                  {i > 0 ? " · " : ""}
                  <a href={cta.href}>{cta.label}</a>
                </span>
              ))}
            </p>
          )}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
