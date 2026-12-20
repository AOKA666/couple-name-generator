"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import configJson from "@/lib/site-config.json";
import type { SiteConfig } from "@/lib/site-config";

const NAV_LABEL = "Main";
const MENU_LABEL = "Menu";
const MENU_OPEN = "Open menu";
const MENU_CLOSE = "Close menu";

/** The site's own config: the JSON file, typed as the shared SiteConfig. */
const siteConfig = configJson as unknown as SiteConfig;

function isActive(href: string, pathname: string): boolean {
  if (!href || href === "#") return false;
  const clean = href.replace(/\/+$/, "") || "/";
  const here = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/") return here === "/";
  return here === clean || here.startsWith(`${clean}/`);
}

/**
 * The site's own chrome. The plan puts the tool first on every page, so the
 * header is quiet: the brand on the left, a short group of links close
 * together, and nothing else. The site is free and needs no account, so no
 * sign-in control is rendered.
 *
 * The `config` prop is optional: pages that already hold the site config pass
 * it, and the rest fall back to the site's own config file. `currentPath` is
 * optional too and only marks the active link when a page knows its own path.
 */
export function SiteHeader({
  config: propConfig,
  currentPath,
}: {
  config?: SiteConfig;
  currentPath?: string;
} = {}) {
  const config = propConfig ?? siteConfig;
  const pathname = usePathname() ?? "/";
  const routePath = currentPath ?? pathname;

  return (
    <>
      <a href="#main" className="skip-link">Skip to main content</a>
      <header className="chrome-bar">
      <div className="chrome-inner">
        <Link href="/" className="brand" aria-label={config.brandName}>
          {config.brandLogo ? (
            <img className="brand-logo" src={config.brandLogo} alt="" width={32} height={32} />
          ) : (
            <span className="brand-mark" aria-hidden="true">
              <span className="brand-seam" />
            </span>
          )}
          <span className="brand-name">{config.brandName}</span>
        </Link>
        <nav className="chrome-nav" aria-label={NAV_LABEL}>
          {config.nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="chrome-link"
              aria-current={isActive(item.href, routePath) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <PhoneMenu nav={config.nav} brandName={config.brandName} pathname={routePath} />
      </div>
      </header>
    </>
  );
}

function PhoneMenu({
  nav,
  brandName,
  pathname,
}: {
  nav: { label: string; href: string }[];
  brandName: string;
  pathname: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="menu-button"
        aria-expanded={open}
        aria-controls="phone-menu"
        aria-label={open ? MENU_CLOSE : MENU_OPEN}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="menu-button-label">{MENU_LABEL}</span>
        <span className="menu-button-lines" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>
      <div className="phone-menu" id="phone-menu" hidden={!open}>
        <nav aria-label={NAV_LABEL}>
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="phone-menu-link"
              aria-current={isActive(item.href, pathname) ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <p className="phone-menu-brand">{brandName}</p>
      </div>
    </>
  );
}

/**
 * The site's own footer. Every published page is reachable from here, so the
 * groups map the whole site rather than a selection of it.
 */
export function SiteFooter({ config: propConfig }: { config?: SiteConfig } = {}) {
  const config = propConfig ?? siteConfig;
  const year = 2026;

  return (
    <footer className="chrome-foot">
      <div className="chrome-foot-inner">
        <div className="foot-brand">
          <span className="brand-mark" aria-hidden="true">
            <span className="brand-seam" />
          </span>
          <span className="brand-name">{config.brandName}</span>
        </div>
        <div className="foot-groups">
          {config.footerGroups?.map((group) => (
            <div className="foot-group" key={group.title}>
              <h2 className="foot-group-title">{group.title}</h2>
              <ul className="foot-links">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="foot-link">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="chrome-foot-small">
        <p className="foot-copy">&copy; {year} {config.brandName}. All rights reserved.</p>
        {config.footerNote ? <p className="footer-note">{config.footerNote}</p> : null}
      </div>
    </footer>
  );
}
