import DocPage from "./DocPage";
import type { PageContent } from "./Blocks";
import type { SiteConfig } from "../../lib/site-config";

export default function CookiesPage(props: {
  route: { path: string };
  content: PageContent;
  config: SiteConfig;
}) {
  return <DocPage {...props} variant="plain" />;
}
