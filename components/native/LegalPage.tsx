import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { Inline, Paragraphs } from "./Inline";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = {
  id: string;
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
};

/** Shared document layout for the legal pages (privacy, terms, cookies):
 * a quiet reading column, each policy section its own heading. */
export default function LegalPage({ route, content, config }: NativeRouteProps) {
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
            </section>
          ))}
          {content.ctas && content.ctas.length > 0 && (
            <p className="closing-line">
              <a href={content.ctas[0].href}>{content.ctas[0].label}</a>
            </p>
          )}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
