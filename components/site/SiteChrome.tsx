"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { AccountArea } from "@/components/AccountArea";

type ChromeStrings = ReturnType<typeof uiStringsFor>;

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect x="9" y="17" width="28" height="30" rx="14" fill="var(--accent)" />
      <rect x="27" y="17" width="28" height="30" rx="14" fill="none" stroke="var(--text)" strokeWidth="5" />
      <rect x="29" y="29" width="6" height="6" rx="1.5" fill="var(--on-accent)" />
    </svg>
  );
}

export function SiteHeader({
  config,
  currentPath,
}: {
  config: SiteConfig;
  currentPath?: string;
}) {
  const t = uiStringsFor(config.language);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const here = (href: string) => {
    const target = href.endsWith("/") ? href : `${href}/`;
    const path = pathname ?? currentPath ?? "";
    return path === target || path === target.slice(0, -1);
  };
  const links = config.nav ?? [];
  return (
    <header className="chrome-bar">
      <a className="skip-link" href="#main">{t.skipToContent}</a>
      <div className="chrome-inner">
        <a className="brand" href="/" aria-label={config.brandName}>
          {config.brandLogo ? (
            <img className="brand-logo" src={config.brandLogo} alt="" width={32} height={32} />
          ) : (
            <BrandMark />
          )}
          <span>{config.brandName}</span>
        </a>
        <nav className="chrome-nav" aria-label="Main">
          {links.map((link) => (
            <a key={link.href} className="chrome-link" href={link.href} aria-current={here(link.href) ? "page" : undefined}>
              {link.label}
            </a>
          ))}
        </nav>
        <AccountArea />
        <a className="chrome-cta" href="/#blend">Blend names</a>
        <button
          type="button"
          className="menu-button"
          aria-expanded={open}
          aria-controls="phone-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? t.menuClose : t.menuOpen}
        </button>
      </div>
      {open && (
        <div className="phone-menu" id="phone-menu">
          {links.map((link) => (
            <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </a>
          ))}
          <AccountArea layout="list" />
          <a href="/#blend" onClick={() => setOpen(false)}>Blend names</a>
        </div>
      )}
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const groups = config.footerGroups ?? [];
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-groups">
          {groups.map((group) => (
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
        {config.footerNote ? <p className="footer-note">{config.footerNote}</p> : null}
      </div>
    </footer>
  );
}
