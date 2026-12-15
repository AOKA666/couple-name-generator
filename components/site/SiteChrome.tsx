"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { reportPageView } from "@/lib/site-analytics";
import { SellingFunnel } from "./SellingFunnel";

type ChromeStrings = ReturnType<typeof uiStringsFor>;

type Me = { email?: string; plan?: string; subscription?: number } | null;

/**
 * The site's own visit record (P29): every page view of the tab is reported to
 * this site's Worker, and the first view of the tab carries entrance: true, so
 * the visit is measurable here and not only on the platform's sink.
 */
function SiteVisitRecord() {
  const pathname = usePathname();
  useEffect(() => {
    reportPageView(pathname ?? undefined);
  }, [pathname]);
  return null;
}

/** The header's account control: Sign in with Google when signed out, the
 * signed-in identity with the plan and a way to cancel when in. */
function AccountControl({ here }: { here: string }) {
  const [me, setMe] = useState<Me>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (!live) return;
        setMe(body?.user?.email ? { email: body.user.email, plan: body.plan, subscription: body.subscription ? 1 : 0 } : null);
      })
      .catch(() => null)
      .finally(() => {
        if (live) setReady(true);
      });
    return () => {
      live = false;
    };
  }, [here]);
  if (me?.email) {
    return (
      <span className="chrome-account">
        <span className="chrome-account-name">{me.email}</span>
        <a className="chrome-link" href="/api/pay/portal">Manage plan</a>
        <a
          className="chrome-link"
          href="#"
          onClick={async (event) => {
            event.preventDefault();
            await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
            window.location.assign(here || "/");
          }}
        >
          Sign out
        </a>
      </span>
    );
  }
  return (
    <a
      className="chrome-cta chrome-signin"
      data-shipsite-google-login
      href={`/api/auth/google/start?returnTo=${encodeURIComponent(here)}`}
    >
      Sign in<span className="chrome-signin-ctx"> with Google</span>
    </a>
  );
}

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
      <SiteVisitRecord />
      <SellingFunnel />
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
        <a className="chrome-cta" href="/#blend">Blend names</a>
        <AccountControl here={pathname ?? currentPath ?? "/"} />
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
          <a href="/#blend" onClick={() => setOpen(false)}>Blend names</a>
          <div className="phone-menu-account">
            <AccountControl here={pathname ?? currentPath ?? "/"} />
          </div>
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
