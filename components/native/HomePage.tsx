import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import BlendTool from "@/components/native/BlendTool";
import HashtagTool from "@/components/native/HashtagTool";
import NicknameTool from "@/components/native/NicknameTool";
import ContactForm from "@/components/native/ContactForm";
import { uiStringsFor } from "@/lib/ui-strings";
import { Inline, Paragraphs } from "./Inline";
import type { NativeRouteProps } from "@/components/native/registry";

/** The page's own quick facts (stated in "Free, and private"), as an aside the
 * eye can land on beside a long column of prose. */
function KeyNumbers() {
  const rows: [string, string][] = [
    ["Free", "no account, no cap"],
    ["In your browser", "nothing is uploaded"],
    ["Any two words", "up to five names"],
  ];
  return (
    <aside className="section-aside" aria-label="Quick facts">
      <h3 className="aside-title">Quick facts</h3>
      <ul className="key-numbers">
        {rows.map(([num, label]) => (
          <li key={num}>
            <span className="num">{num}</span>
            <span className="label">{label}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** The aside a long reading section takes beside it, so no screen of prose is
 * an empty half. Every fact shown here is already stated on the page. */
function asideFor(title: string): ReactNode {
  if (title === "How it works") {
    return (
      <aside className="section-aside">
        <figure className="aside-figure">
          <figcaption>Worked example</figcaption>
          <p className="aside-splice">Ben + Jennifer</p>
          <p className="aside-result">
            Ben<span className="seam" aria-hidden="true" />nifer
          </p>
          <p className="aside-note">The real “Bennifer” pair — Ben Affleck and Jennifer Lopez. The tool tries both orders.</p>
        </figure>
      </aside>
    );
  }
  if (title === "Ship names, explained") {
    return (
      <aside className="section-aside">
        <h3 className="aside-title">What the tool returns</h3>
        <ul className="aside-tags">
          <li><span className="tag-word-sm">Most name-like</span></li>
          <li><span className="tag-word-sm">Most couple-like</span></li>
          <li><span className="tag-word-sm">Funniest</span></li>
        </ul>
        <p className="aside-note">Every blend arrives sorted into these three labelled layers.</p>
      </aside>
    );
  }
  if (title === "Tips for a better blend") {
    return <KeyNumbers />;
  }
  return null;
}

/** Home: the rose field band, the blend tool sheet and the photo plate side
 * by side, exactly as the approved first-screen comp draws them. The content
 * sections read with an aside beside them, the tool sections sit before the
 * questions, and the page closes back at the tool. */
export default function HomePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const h1 = (content as { h1?: string }).h1 ?? content.title;
  const hero = content.hero;
  const sections = content.sections.filter((section) => section.id !== "faq");
  const faqSection = content.sections.find((section) => section.id === "faq");
  const renderSectionBody = (section: (typeof content.sections)[number]) => (
    <>
      <h2>{section.title}</h2>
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
      {section.body ? <div className="prose"><Paragraphs text={section.body} /></div> : null}
      {section.items ? (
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
  );
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="field-band" data-route={route.path}>
          <div className="band-inner">
            <h1>{h1}</h1>
            <div className="first-screen">
              <BlendTool strings={t} />
            </div>
            <div className="band-follow">
              <div>
                <p className="lede">{content.description}</p>
                {route.lastModified && (
                  <p className="updated-note">
                    {t.lastUpdated}{" "}
                    <time dateTime={route.lastModified}>{route.lastModified}</time>
                  </p>
                )}
              </div>
              {hero && (
                <figure className="plate">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={hero.src} alt={hero.alt} width={960} height={1200} loading="lazy" />
                  <figcaption>
                    {hero.caption}
                    {hero.credit ? ` ${hero.credit}` : ""}
                  </figcaption>
                </figure>
              )}
            </div>
          </div>
        </section>
        {sections.map((section) => {
          const aside = asideFor(section.title);
          return (
            <section className="tool-section" key={section.id} id={section.id}>
              <div className={aside ? "section-inner section-split" : "section-inner"}>
                {aside ? (
                  <div className="split-main">{renderSectionBody(section)}</div>
                ) : (
                  renderSectionBody(section)
                )}
                {aside}
              </div>
            </section>
          );
        })}
        <section className="tool-section" id="wedding-hashtag-generator" data-capability="wedding-hashtag-generator">
          <div className="section-inner">
            <h2>Wedding hashtag generator</h2>
            <p className="section-lede">
              Turn the same two names into wedding hashtags — the announcement tag, the photo tag, the
              thank-you tag — in one step.
            </p>
            <HashtagTool strings={t} showPrivacy={false} />
          </div>
        </section>
        <section className="tool-section" id="couple-nickname-generator" data-capability="couple-nickname-generator">
          <div className="section-inner">
            <h2>Couple nickname generator</h2>
            <p className="section-lede">
              The same two names, one nickname each of you can actually say out loud — five styles to
              pick from.
            </p>
            <NicknameTool strings={t} showPrivacy={false} />
          </div>
        </section>
        <section className="tool-section" id="contact" data-capability="contact-message">
          <div className="section-inner">
            <h2>Contact us</h2>
            <p className="section-lede">
              A blend that reads badly, a hashtag that won't say, a name we mangle — tell us and we fix
              the rule.
            </p>
            <ContactForm strings={t} />
          </div>
        </section>
        {faqSection && (
          <section className="tool-section" id="faq">
            <div className="section-inner section-split section-split--lead">
              <KeyNumbers />
              <div className="split-main">
                <h2>{faqSection.title}</h2>
                {faqSection.body ? <div className="prose"><Paragraphs text={faqSection.body} /></div> : null}
                {content.faq && content.faq.length > 0 && (
                  <dl className="faq-list">
                    {content.faq.map((qa) => (
                      <div key={qa.question}>
                        <dt>{qa.question}</dt>
                        <dd><Inline text={qa.answer} /></dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>
          </section>
        )}
        <section className="tool-section" id="start-blending">
          <div className="section-inner">
            <p className="closing-line">
              <a href="#blend">Add both names — blend yours free</a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
