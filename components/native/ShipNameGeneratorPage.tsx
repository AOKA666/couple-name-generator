import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import BlendTool from "./BlendTool";
import { Inline, Paragraphs } from "./Inline";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = {
  id: string;
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
};

/** Ship name generator: the same family as the wedding hashtag page —
 * slim rose band, the blend engine preset on the stage with an aside of
 * its own notes, then the page's sections. Its own skeleton. */
export default function ShipNameGeneratorPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as Section[];
  const ctas = content.ctas ?? [];
  const primaryCta = ctas.find((c) => c.primary) ?? ctas[0];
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
            <BlendTool strings={t} />
            <aside className="stage-aside">
              {sections.filter((s) => s.id === "example").map((s) => (
                <div key={s.id}>
                  <h2>{s.title}</h2>
                  <p>{s.body}</p>
                </div>
              ))}
              <p>{t.privacyLine}</p>
            </aside>
          </div>
        </section>
        {sections.filter((section) => section.id !== "example").map((section) => (
          <section className="tool-section" key={section.id} id={section.id}>
            <div className="section-inner">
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
              <a href="#tool">{primaryCta ? primaryCta.label : t.hashtagPrimaryReady}</a>
            </p>
            <p className="closing-line closing-related">
              <a href="/wedding-hashtag-generator/">Wedding hashtag generator</a>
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
