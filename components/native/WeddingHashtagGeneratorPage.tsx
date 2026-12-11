import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { BlendTool } from "./BlendTool";
import { FaqList, PageSections, Paragraphs } from "./PageSections";

export function WeddingHashtagGeneratorPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const language = (config as { language?: string }).language || "en";
  const t = uiStringsFor(language);
  const closingLabel = content.ctas?.[0]?.label || content.h1;

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="pg-hero" id="blender" aria-labelledby="page-title">
          <div className="pg-container pg-hero-inner">
            <h1 className="pg-h1" id="page-title">
              {content.h1}
            </h1>
            <div className="pg-lede">
              <Paragraphs text={content.heroText} />
            </div>
            <BlendTool t={t} preset="wedding" toolId="blender" />
          </div>
        </section>

        <PageSections sections={content.sections} />
        <FaqList items={content.faq} />

        <section className="pg-close" aria-labelledby="close-title">
          <div className="pg-container pg-close-inner">
            <h2 className="pg-h2" id="close-title">
              {content.h1}
            </h2>
            <a className="pg-primary" href="#blender">
              {closingLabel}
            </a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
