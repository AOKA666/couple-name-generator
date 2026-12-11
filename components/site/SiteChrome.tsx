"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AccountArea } from "@/components/AccountArea";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";

type ChromeProps = { config: SiteConfig; language?: string };

/** The header's links: the site's top-level pages, grouped as the footer is. */
function headerLinks(config: SiteConfig): Array<{ label: string; href: string }> {
  const byHref = new Map<string, string>();
  for (const item of config.nav ?? []) byHref.set(item.href, item.label);
  return [
    { label: "Couple names", href: "/" },
    { label: "Wedding hashtags", href: "/wedding-hashtag-generator/" },
    { label: "Nicknames", href: "/couple-nickname-generator/" },
    { label: byHref.get("/pricing/") ?? "Pricing", href: "/pricing/" },
  ];
}

function normalize(path: string | null): string {
  if (!path) return "/";
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

function isCurrent(pathname: string | null, href: string): boolean {
  return normalize(pathname) === normalize(href);
}

export function SiteHeader({ config, language, currentPath }: ChromeProps & { currentPath?: string }) {
  const routePath = usePathname();
  const pathname = currentPath ?? routePath;
  const t: UiStrings = uiStringsFor(language ?? config.language);
  const [open, setOpen] = useState(false);
  const links = headerLinks(config);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const brandLogo = config.brandLogo ?? "/brand/logo.svg";

  return (
    <>
      <a className="skip-link" href="#main">
        {t.skipToTool}
      </a>
      <header className="site-head">
        <div className="ss-container ss-header-row">
          <a className="brand" href="/" aria-label={config.brandName}>
            <img className="brand-mark" src={brandLogo} alt="" width={34} height={34} />
            <span className="brand-name">Couple Name Generator</span>
          </a>
          <nav className="site-nav" aria-label={t.navLabel}>
            {links.map((link) => (
              <a key={link.href} href={link.href} aria-current={isCurrent(pathname, link.href) ? "page" : undefined}>
                {link.label}
              </a>
            ))}
          </nav>
          <div className="site-actions">
            <div className="header-account"><AccountArea /></div>
            <details className="site-menu" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
              <summary aria-label={t.menu}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
                <span>{t.menu}</span>
              </summary>
              <div className="site-drawer" role="navigation" aria-label={t.menu}>
                <AccountArea layout="list" />
                <a className="chrome-link chrome-signin" href="/pricing/" aria-current={isCurrent(pathname, "/pricing/") ? "page" : undefined}>
                  {t.planBadge}
                </a>
                {links.map((link) => (
                  <a key={link.href} href={link.href} aria-current={isCurrent(pathname, link.href) ? "page" : undefined}>
                    {link.label}
                  </a>
                ))}
                <a href="/contact/" aria-current={isCurrent(pathname, "/contact/") ? "page" : undefined}>
                  {t.contact}
                </a>
              </div>
            </details>
          </div>
        </div>
      </header>
    </>
  );
}

export function SiteFooter({ config, language }: ChromeProps) {
  const t: UiStrings = uiStringsFor(language ?? config.language);
  return (
    <footer className="site-foot">
      <div className="ss-container">
        <div className="ss-footer-columns">
          <div className="footer-brand">
            <a className="brand" href="/" aria-label={config.brandName}>
              <img className="brand-mark" src={config.brandLogo ?? "/brand/logo.svg"} alt="" width={34} height={34} />
              <span className="brand-name">Couple Name Generator</span>
            </a>
            <p className="footer-tagline">{t.footerTagline}</p>
          </div>
          {(config.footerGroups ?? []).map((group) => (
            <div className="footer-group" key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="ss-footer-small">{config.footerNote}</p>
      </div>
    </footer>
  );
}
