import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import BlendTool from "@/components/native/BlendTool";
import HashtagTool from "@/components/native/HashtagTool";
import NicknameTool from "@/components/native/NicknameTool";
import ContactForm from "@/components/native/ContactForm";
import { uiStringsFor } from "@/lib/ui-strings";
import { Inline, Paragraphs } from "./Inline";
import type { NativeRouteProps } from "@/components/native/registry";

/** Home: the rose field band, the blend tool sheet and the photo plate side
 * by side, exactly as the approved first-screen comp draws them. */
export default function HomePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const h1 = (content as { h1?: string }).h1 ?? content.title;
  const hero = content.hero;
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
        {content.sections.map((section) => (
          <section className="tool-section" key={section.id} id={section.id}>
            <div className="section-inner">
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
                  <ul>
                    {section.items.map((item) => (
                      <li key={item.title}>
                        <strong>{item.title}</strong> — {item.body}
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
        {content.faq && content.faq.length > 0 && (
          <section className="tool-section" id="faq-answers">
            <div className="section-inner">
              <h2>{(content as { faqTitle?: string }).faqTitle ?? "Questions"}</h2>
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
