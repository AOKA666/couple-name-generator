import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import BlendTool from "@/components/native/BlendTool";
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
              <div>
                <p className="lede">{content.description}</p>
                <BlendTool strings={t} />
              </div>
              {hero && (
                <figure className="plate">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={hero.src} alt={hero.alt} width={960} height={1200} loading="eager" />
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
              {section.items && !section.steps ? (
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
              {section.body ? <div className="prose"><Paragraphs text={section.body} /></div> : null}
            </div>
          </section>
        ))}
        {content.faq && content.faq.length > 0 && (
          <section className="tool-section" id="faq">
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
      </main>
      <SiteFooter config={config} />
    </>
  );
}
