import DocPage from "./DocPage";
import type { PageContent } from "./Blocks";
import type { SiteConfig } from "../../lib/site-config";

export default function RefundPage(props: {
  route: { path: string };
  content: PageContent;
  config: SiteConfig;
}) {
  return <DocPage {...props} variant="plain" />;
}
