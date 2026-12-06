// The couple nickname generator page: a tool_variant beside the home blend.
// Same chrome, bands and sections as /pricing/, with the home BlendTool
// embedded under #tool — the copy's CTA and hero both point there. The
// nicknames come from the same on-device engine; nothing new to run.
import { uiStringsFor } from "../../lib/ui-strings";
import type { SiteConfig } from "../../lib/site-config";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import BlendTool from "./BlendTool";
import PageEvents from "./PageEvents";
import { Faq, Prose, SectionBlock, type PageContent } from "./Blocks";

type Props = {
  route: { path: string };
  content: PageContent;
  config: SiteConfig;
};

export default function CoupleNicknameGeneratorPage({ route, content, config }: Props) {
  const language = config.language || "en";
  const t = uiStringsFor(language);
  const sections = content.sections ?? [];

  return (
    <>
      <PageEvents path={route.path} />
      <SiteHeader config={config} currentPath={route.path} language={language} />
      <main id="main">
        <section className="field-band band-short">
          <div className="wrap">
            <h1>{content.h1}</h1>
            {content.heroText ? (
              <p className="lede">
                <Prose text={content.heroText} />
              </p>
            ) : null}
            {content.ctas?.length ? (
              <p className="pr-hero-ctas">
                {content.ctas.map((cta) => (
                  <a
                    key={cta.label}
                    className={cta.primary ? "btn btn-primary" : "btn btn-quiet"}
                    href={cta.href}
                  >
                    {cta.label}
                  </a>
                ))}
              </p>
            ) : null}
          </div>
        </section>

        <section className="band" id="tool">
          <div className="wrap">
            <BlendTool t={t} language={language} />
          </div>
        </section>

        {sections.map((section, index) => (
          <SectionBlock section={section} index={index} key={section.id} />
        ))}

        <Faq items={content.faq ?? []} title={t.faqTitle} />

        <section className="band band-closing" id="back-to-tool">
          <div className="wrap closing">
            <h2>{content.ctas?.[0]?.label ?? t.startReady}</h2>
            {content.sections?.find((s) => s.id === "how")?.body ? (
              <p className="closing-body">
                <Prose
                  text={content.sections.find((s) => s.id === "how")!.body!.split(". ")[0] + "."}
                />
              </p>
            ) : null}
            <a className="btn btn-primary closing-btn" href="#tool">
              {content.ctas?.[0]?.label ?? t.startReady}
            </a>
            <div className="quiet-links">
              <a href="/">Couple names</a>
              <a href="/pricing/">{config.nav?.find((n) => n.href === "/pricing/")?.label ?? "Pricing"}</a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter config={config} currentPath={route.path} language={language} />
    </>
  );
}
