// Legal pages: the approved policy copy, its sections in order, one aside that
// tells the reader where they are, and a way back to the blender.
import { uiStringsFor } from "../../lib/ui-strings";
import type { SiteConfig } from "../../lib/site-config";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { Prose, SectionBlock, formatDate, type PageContent } from "./Blocks";

type Props = {
  route: { path: string };
  content: PageContent;
  config: SiteConfig;
  variant?: "toc" | "plain";
};

export default function DocPage({ route, content, config, variant = "plain" }: Props) {
  const language = config.language || "en";
  const t = uiStringsFor(language);
  const sections = content.sections ?? [];

  return (
    <>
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
          </div>
        </section>

        <section className="band band-paper">
          <div className="wrap">
            <div className={variant === "toc" ? "doc-layout doc-with-toc" : "doc-layout"}>
              {variant === "toc" ? (
                <nav className="doc-toc" aria-label={t.legalTocTitle}>
                  <p className="doc-toc-title">{t.legalTocTitle}</p>
                  <ol>
                    {sections.map((section) => (
                      <li key={section.id}>
                        <a href={`#${section.id}`}>{section.title}</a>
                      </li>
                    ))}
                  </ol>
                </nav>
              ) : null}
              <article className="doc-body">
                {content.lastCheckedAt ? (
                  <p className="doc-updated">
                    {t.legalUpdated} <time dateTime={content.lastCheckedAt}>{formatDate(content.lastCheckedAt)}</time>
                  </p>
                ) : null}
                {sections.map((section) => (
                  <section className="doc-section" id={section.id} key={section.id}>
                    <h2>{section.title}</h2>
                    {section.body ? (
                      <p>
                        <Prose text={section.body} />
                      </p>
                    ) : null}
                    {section.items?.length ? (
                      <dl className="doc-items">
                        {section.items.map((item, index) =>
                          typeof item === "string" ? (
                            <div key={index}>
                              <dd>
                                <Prose text={item} />
                              </dd>
                            </div>
                          ) : (
                            <div key={index}>
                              {item.title ? <dt>{item.title}</dt> : null}
                              {item.body ? (
                                <dd>
                                  <Prose text={item.body} />
                                </dd>
                              ) : null}
                            </div>
                          ),
                        )}
                      </dl>
                    ) : null}
                  </section>
                ))}
                <p className="doc-back">
                  <a className="btn btn-secondary" href="/#blender">
                    {t.legalBackToTool}
                  </a>
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter config={config} currentPath={route.path} language={language} />
    </>
  );
}

export { SectionBlock };
