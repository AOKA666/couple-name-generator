import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { FaqList, PageSectionView, Paragraphs } from "./PageSections";

/** The shared reading page: one centred measure, sections in the copy's order. */
export function LegalPageView({ content, config }: { content: PageContent; config: SiteConfig }) {
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <header className="pg-doc-head">
          <div className="pg-container pg-doc">
            <h1 className="pg-h1 pg-h1--doc" id="page-title">
              {content.h1}
            </h1>
            <div className="pg-lede">
              <Paragraphs text={content.heroText} />
            </div>
            {content.ctas?.length ? (
              <p className="pg-doc-cta">
                <a className="pg-textlink" href={content.ctas[0].href}>
                  {content.ctas[0].label}
                </a>
              </p>
            ) : null}
          </div>
        </header>
        <div className="pg-container pg-doc pg-doc-body">
          {content.sections.map((section) => (
            <PageSectionView key={section.id} section={section} plain />
          ))}
          <FaqList items={content.faq} plain />
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
