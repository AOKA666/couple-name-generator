"use client";

// The site's own header and footer. Every page renders them.
//
// Header: the two-ring mark, the wordmark, the short nav row and the one
// action that starts the blender. Footer: the brand line, the link groups
// the site config carries (every published page is in one of them) and the
// small print.
//
// The current page comes from usePathname, so aria-current is right even
// when a page forgets to pass currentPath.
import { usePathname } from "next/navigation";
import type { SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";

type ChromeProps = {
  config: SiteConfig;
  currentPath?: string;
  language?: string;
};

function sameHref(a: string, b: string): boolean {
  const strip = (v: string) => v.replace(/\/+$/, "") || "/";
  return strip(a) === strip(b);
}

export function SiteHeader({ config, currentPath = "/", language }: ChromeProps) {
  const pathname = usePathname();
  const here = pathname && pathname.length > 0 ? pathname : currentPath;
  const t = uiStringsFor(language || config.language || "en");
  const brand = config.brandName || "Couple Name Generator";
  const nav = config.nav ?? [];
  const brandLogo = config.brandLogo || "/brand/logo.svg";

  return (
    <>
      <a className="skip-link" href="#main">
        {t.skipToContent}
      </a>
      <header className="site-header">
        <div className="wrap">
          <a className="brand" href="/" aria-current={sameHref("/", here) ? "page" : undefined}>
            <img src={brandLogo} alt="" width={34} height={34} />
            <span>{brand}</span>
          </a>
          <nav className="nav-links" aria-label={t.navLabel}>
            {nav.map((link) => (
              <a
                key={link.href}
                href={link.href}
                aria-current={sameHref(link.href, here) ? "page" : undefined}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <a className="nav-action" href="/#blender">
            {t.startReady}
          </a>
        </div>
      </header>
    </>
  );
}

// The date the site's approved copy was last revised. It is fixed in the code
// (not new Date()) so every render and every build shows the same day.
const lastUpdated = "2026-12-05";
const lastUpdatedLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
}).format(new Date(`${lastUpdated}T00:00:00Z`));

export function SiteFooter({ config, language }: ChromeProps) {
  const t = uiStringsFor(language || config.language || "en");
  const brand = config.brandName || "Couple Name Generator";
  const groups = config.footerGroups ?? [];
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="foot-brand">
          <p className="foot-name">{brand}</p>
          {config.footerNote ? <p className="foot-note">{config.footerNote}</p> : null}
        </div>
        <nav className="foot-groups" aria-label={t.footerNavLabel}>
          {groups.map((group) => (
            <div key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href + link.label}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <p className="foot-small">
          © {year} {brand}. <a href="https://shipsite.ai/">{t.builtWith}</a>{" "}
          <span className="foot-updated">
            Last updated{" "}
            <time dateTime={lastUpdated}>{lastUpdatedLabel}</time>
          </span>
        </p>
      </div>
    </footer>
  );
}
