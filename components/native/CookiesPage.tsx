import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { LegalPageView } from "./LegalPageView";

export function CookiesPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  return <LegalPageView content={content} config={config} />;
}
