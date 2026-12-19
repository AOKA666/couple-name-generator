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
 * it, and the rest fall back to the site's own config file.
 */
export function SiteHeader({ config }: { config?: SiteConfig } = {}) {
  const cfg = config ?? siteConfig;
  const nav = cfg.nav ?? [];
  const pathname = usePathname() ?? "/";

  return (
    <header className="chrome-bar">
      <div className="chrome-inner">
        <Link href="/" className="brand" aria-label={cfg.brandName}>
          <span className="brand-mark" aria-hidden="true">
            <span className="brand-seam" />
          </span>
          <span className="brand-logo">{cfg.brandName}</span>
        </Link>
        <nav className="chrome-nav" aria-label={NAV_LABEL}>
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="chrome-link"
              aria-current={isActive(item.href, pathname) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <PhoneMenu nav={nav} brandName={cfg.brandName} pathname={pathname} />
      </div>
    </header>
  );
}

type NavItem = { label: string; href: string };

function PhoneMenu({ nav, brandName, pathname }: { nav: NavItem[]; brandName: string; pathname: string }) {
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
export function SiteFooter({ config }: { config?: SiteConfig } = {}) {
  const cfg = config ?? siteConfig;
  const groups = cfg.footerGroups ?? [];
  const year = 2026;

  return (
    <footer className="chrome-foot">
      <div className="chrome-foot-inner">
        <div className="foot-brand">
          <span className="brand-mark" aria-hidden="true">
            <span className="brand-seam" />
          </span>
          <span className="brand-logo">{cfg.brandName}</span>
        </div>
        <div className="foot-groups">
          {groups.map((group) => (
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
        <p className="foot-copy">&copy; {year} {cfg.brandName}. All rights reserved.</p>
        {cfg.footerNote ? <p className="footer-note">{cfg.footerNote}</p> : null}
      </div>
    </footer>
  );
}
