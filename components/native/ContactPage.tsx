import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { ContactForm } from "./ContactForm";
import { FaqList, PageSectionView, Paragraphs } from "./PageSections";

/**
 * Contact: the form is the address, so it sits where the eye lands — beside the
 * heading on a desktop, directly under it on a phone. The copy's sections keep
 * their order below, and the page ends with the way back into the tool.
 */
export function ContactPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const strings = uiStringsFor((content as { language?: string }).language ?? "en");
  const closing = content.sections[content.sections.length - 1];
  const body = content.sections.filter((section) => section !== closing);

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <header className="contact-hero">
          <div className="pg-container contact-grid">
            <div className="contact-intro">
              <h1 className="pg-h1" id="page-title">
                {content.h1}
              </h1>
              <div className="pg-lede">
                <Paragraphs text={content.heroText} />
              </div>
              {content.ctas?.length ? (
                <p className="contact-intro__link">
                  <a className="pg-textlink" href={content.ctas[0].href}>
                    {content.ctas[0].label}
                  </a>
                </p>
              ) : null}
            </div>
            <ContactForm strings={strings} />
          </div>
        </header>

        {body.map((section) => (
          <PageSectionView key={section.id} section={section} />
        ))}

        <FaqList items={content.faq} />

        {closing ? (
          <section className="pg-sec pg-closing" id="back-to-tool" aria-labelledby="back-to-tool-title">
            <div className="pg-container pg-closing__inner">
              <h2 className="pg-h2" id="back-to-tool-title">
                {closing.title}
              </h2>
              {closing.body ? (
                <div className="pg-prose">
                  <Paragraphs text={closing.body} />
                </div>
              ) : null}
              <p className="pg-closing__cta">
                <a className="ss-primary pg-closing__button" href="/#blend">
                  Blend two names now
                </a>
              </p>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
