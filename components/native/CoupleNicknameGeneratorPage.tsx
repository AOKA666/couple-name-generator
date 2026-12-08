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
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="tool-head">
          <div className="section-inner tool-stage-solo">
            <h1>{content.h1 ?? content.title}</h1>
            <p className="lede">{content.heroText ?? content.description}</p>
          </div>
        </section>
        <section className="tool-stage" id="tool">
          <div className="section-inner tool-stage-solo">
            <NicknameTool strings={t} />
          </div>
        </section>
        <div className="section-inner reading-col">
          {sections.map((section) => (
            <section className="tool-section" key={section.id} id={section.id}>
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
          <p className="closing-line">
            <a href="#nickname-tool">{t.nicknamePrimaryReady}</a>
          </p>
          <p className="closing-line closing-related">
            <a href="/ship-name-generator/">Ship name generator</a>
            {" · "}
            <a href="/wedding-hashtag-generator/">Wedding hashtag generator</a>
          </p>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
