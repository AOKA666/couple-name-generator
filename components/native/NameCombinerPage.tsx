import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import BlendTool from "./BlendTool";
import { Inline, Paragraphs } from "./Inline";
import siteConfig from "@/lib/site-config.json";
import { uiStringsFor } from "@/lib/ui-strings";
import content from "@/content/name-combiner.json";

/** Name combiner: the home blend tool embedded on its own keyword page, at
 * its plain couple preset (the plan's variant of blend-couple-names). The
 * composition the plan draws: one compact h1 over the paper tool card, the
 * sample-recipe table full width, a 7/5 split of how-it-works and the
 * techniques behind the recipes, keep-blending, then one underlined action
 * in the tool's own verb back to this page's tool. Never a link-only page. */

type Section = {
  id: string;
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: {
    caption?: string;
    columns: string[];
    rows: { cells: string[]; observedAt?: string }[];
  };
};

export default function NameCombinerPage() {
  const t = uiStringsFor(siteConfig.language);
  const sections = content.sections as Section[];

  const sectionBody = (section: Section) => (
    <>
      {section.title ? <h2>{section.title}</h2> : null}
      {section.body ? <Paragraphs text={section.body} /> : null}
      {section.items ? (
        <ul className="fact-list">
          {section.items.map((item) => (
            <li key={item.title}>
              <h3>{item.title}</h3>
              <p>{renderCopy(item.body)}</p>
            </li>
          ))}
        </ul>
      ) : null}
      {section.steps ? (
        <ol className="fact-list">
          {section.steps.map((step) => (
            <li key={step.title}>
              <h3>{step.title}</h3>
              <p>{renderCopy(step.body)}</p>
            </li>
          ))}
        </ol>
      ) : null}
      {section.table ? (
        <div className="data-table-wrap">
          <table className="data-table">
            {section.table.caption ? <caption>{section.table.caption}</caption> : null}
            <thead>
              <tr>
                {section.table.columns.map((col) => (
                  <th key={col} scope="col">
                    {col}
                  </th>
                ))}
              </tr>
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
    </>
  );

  // Sections render in the content array's order; how-it-works and techniques
  // share one 7/5 row as the plan draws them, everything else stands alone.
  const blocks: ReactNode[] = [];
  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];
    if (section.id === "how-it-works" && sections[i + 1]?.id === "techniques") {
      blocks.push(
        <section className="tool-section" key="how-it-works-techniques">
          <div className="section-inner section-split section-split--lead">
            <div className="split-main">{sectionBody(section)}</div>
            <aside className="section-aside">{sectionBody(sections[i + 1])}</aside>
          </div>
        </section>
      );
      i += 1;
      continue;
    }
    blocks.push(
      <section
        className="tool-section"
        key={section.id}
        id={section.id === "tool" ? "combiner-notes" : section.id}
      >
        <div className="section-inner reading-col">{sectionBody(section)}</div>
      </section>
    );
  }

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <section className="tool-head">
          <div className="section-inner">
            <h1>{content.h1}</h1>
          </div>
        </section>
        <section className="tool-stage" id="tool">
          <div className="section-inner tool-stage-solo">
            <BlendTool strings={t} />
            <p className="tool-lede">{content.heroText ?? content.description}</p>
          </div>
        </section>
        {blocks}
        {content.faq && content.faq.length > 0 && (
          <section className="tool-section" id="faq">
            <div className="section-inner reading-col">
              <h2>{t.faqTitle}</h2>
              <dl className="faq-list">
                {content.faq.map((item) => (
                  <div key={item.question}>
                    <dt>{item.question}</dt>
                    <dd>
                      <Inline text={item.answer} />
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        )}
        <section className="tool-section">
          <div className="section-inner">
            <p className="closing-line">
              <a href="#tool">{content.ctas[0].label}</a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
