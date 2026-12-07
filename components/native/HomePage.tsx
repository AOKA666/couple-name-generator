// The home page: the comp's first screen — the h1 and one sentence on the
// accent field, the blender's white sheet beside the pair plate — then the
// sections of approved copy in their own order, and the page ends back at the
// blender.
import { uiStringsFor } from "../../lib/ui-strings";
import type { SiteConfig } from "../../lib/site-config";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import BlendTool from "./BlendTool";
import ContactForm from "./ContactForm";
import PageEvents from "./PageEvents";
import { ClosingBand, Faq, Prose, SectionBlock, type PageContent } from "./Blocks";

type Props = {
  route: { path: string };
  content: PageContent;
  config: SiteConfig;
};

export default function HomePage({ route, content, config }: Props) {
  const language = config.language || "en";
  const t = uiStringsFor(language);
  const sections = content.sections ?? [];

  return (
    <>
      <PageEvents path={route.path} />
      <SiteHeader config={config} currentPath={route.path} language={language} />
      <main id="main">
        <section className="field-band">
          <div className="wrap">
            <h1>{content.h1}</h1>
            {content.heroText ? (
              <p className="lede">
                <Prose text={content.heroText} />
              </p>
            ) : null}
            <div className="first-screen">
              <div className="col-left">
                <BlendTool t={t} language={language} />
                <div className="quiet-links">
                  <a href="#how-it-works">{t.howItWorks}</a>
                  <a href="/couple-nickname-generator/#styles">{t.theMethods}</a>
                  <a href="/pricing/">{config.nav?.[0]?.label ?? "Pricing"}</a>
                <a href="/couple-nickname-generator/">
                  {config.nav?.find((n) => n.href === "/couple-nickname-generator/")?.label ?? "Nicknames"}
                </a>
                </div>
              </div>
              <figure className="plate">
                <img
                  src="/images/couple-names-hero.png"
                  alt={t.plateAlt}
                  width={720}
                  height={900}
                  loading="eager"
                />
                <figcaption>{t.plateCaption}</figcaption>
              </figure>
            </div>
          </div>
        </section>

        {sections.map((section, index) => (
          <SectionBlock section={section} index={index} key={section.id} />
        ))}

        <Faq items={content.faq ?? []} title={t.faqTitle} />

        <section className="band band-paper" id="contact">
          <div className="wrap">
            <div className="contact-layout">
              <div className="contact-intro">
                <h2>{t.contactTitle}</h2>
                <p>{t.contactLead}</p>
              </div>
              <ContactForm t={t} />
            </div>
          </div>
        </section>

        <ClosingBand title={t.closingTitle} body={t.closingBody} label={t.startReady} />
      </main>
      <SiteFooter config={config} currentPath={route.path} language={language} />
    </>
  );
}
