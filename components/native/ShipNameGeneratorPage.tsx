import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import ShipNameTool from "./ShipNameTool";
import { Inline } from "./Inline";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = {
  id: string;
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
};

/** Ship name generator: the same slim rose band and section skeleton as the
 * wedding hashtag page, with the ampersand tool pulled up onto it, an aside
 * of the tool's own notes, then the page's sections. */
export default function ShipNameGeneratorPage({ route, content, config }: NativeRouteProps) {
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
            <ShipNameTool strings={t} />
            <aside className="stage-aside">
              <h2>{t.shipAsideTitle}</h2>
              <p>{t.shipAsideLine}</p>
              <p>{t.privacyLine}</p>
            </aside>
          </div>
        </section>
        {sections.map((section) => (
          <section className="tool-section" key={section.id} id={section.id}>
            <div className="section-inner">
              <h2>{section.title}</h2>
              {section.body ? (
                <div className="prose">
                  {section.body.split(/\n\n+/).map((para, i) => (
                    <p key={i}>
                      <Inline text={para} />
                    </p>
                  ))}
                </div>
              ) : null}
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
            </div>
          </section>
        ))}
        <section className="tool-section">
          <div className="section-inner">
            <p className="closing-line">
              <a href="#ship-tool">{t.shipPrimaryReady}</a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
