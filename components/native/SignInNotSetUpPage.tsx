import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { Paragraphs } from "./Inline";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = { id: string; title?: string; body?: string };

/** The honest landing page a visitor reaches when sign-in or checkout is
 * clicked while neither is configured on this deployment. */
export default function SignInNotSetUpPage({ content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as Section[];
  const cta = content.ctas?.[0];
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
              {section.title ? <h2>{section.title}</h2> : null}
              {section.body ? <div className="prose"><Paragraphs text={section.body} /></div> : null}
            </section>
          ))}
          <p className="closing-line">
            {cta ? <a href={cta.href}>{cta.label}</a> : null}
          </p>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
