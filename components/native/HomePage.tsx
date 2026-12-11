import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { BlendTool } from "./BlendTool";
import { FaqList, PageSections, Paragraphs } from "./PageSections";

export function HomePage({ content, config }: { content: PageContent; config: SiteConfig }) {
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
            <BlendTool t={t} preset="couple" toolId="blender" />
          </div>
        </section>

        {content.hero ? (
          <figure className="pg-hero-figure pg-container">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={content.hero.src} alt={content.hero.alt} loading="lazy" decoding="async" />
            <figcaption>
              {content.hero.caption ? <span>{content.hero.caption}</span> : null}
              {content.hero.credit ? (
                <span className="pg-credit">
                  {content.hero.sourceUrl ? (
                    <a href={content.hero.sourceUrl} rel="nofollow noopener">
                      {content.hero.credit}
                    </a>
                  ) : (
                    content.hero.credit
                  )}
                </span>
              ) : null}
            </figcaption>
          </figure>
        ) : null}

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
