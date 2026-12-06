// The contact page: the form first, with the approved "what to write in about"
// section beside it, then what to include and what belongs elsewhere.
import { uiStringsFor } from "../../lib/ui-strings";
import type { SiteConfig } from "../../lib/site-config";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import ContactForm from "./ContactForm";
import { Faq, Prose, SectionBlock, type PageContent } from "./Blocks";

type Props = {
  route: { path: string };
  content: PageContent;
  config: SiteConfig;
};

export default function ContactPage({ route, content, config }: Props) {
  const language = config.language || "en";
  const t = uiStringsFor(language);
  const sections = content.sections ?? [];
  const first = sections[0];
  const later = sections.slice(1);

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} language={language} />
      <main id="main">
        <article className="page-article">
          <section className="field-band band-short">
            <div className="wrap">
              <h1>{content.h1}</h1>
              {content.heroText ? (
                <p className="lede">
                  <Prose text={content.heroText} />
                </p>
              ) : null}
            </div>
          </section>

          <section className="band band-paper">
            <div className="wrap">
              <div className="contact-layout">
                <div className="contact-intro">
                  {first ? <SectionBlock section={first} index={0} /> : null}
                  <p className="quiet">
                    <a href="/privacy/">{t.contactPrivacyLink}</a>
                  </p>
                </div>
                <ContactForm t={t} />
              </div>
            </div>
          </section>

          {later.map((section, index) => (
            <SectionBlock section={section} index={index + 1} key={section.id} />
          ))}

          <Faq items={content.faq ?? []} title={t.faqTitle} />
        </article>
      </main>
      <SiteFooter config={config} currentPath={route.path} language={language} />
    </>
  );
}
