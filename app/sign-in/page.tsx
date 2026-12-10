import type { Metadata } from "next";

import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import SignInForms from "@/components/site/SignInForms";
import { recipeStyles } from "@/components/native/recipe-styles";
import { siteConfig } from "@/lib/site-config";
import { staticAssetHref } from "@/lib/static-assets";

// /sign-in/ — the page checkout sends a signed-out buyer to (backend/auth.mjs
// redirects there with ?returnTo=/api/pay/checkout?plan=…, and password
// sign-in returns the visitor to that exact URL). It renders its own document
// the way PageRenderer does, because the site's root layout leaves
// <html>/<head> to the page. The route is a utility page: never indexed, but
// its links are followed.
export const metadata: Metadata = {
  title: `Sign in — ${siteConfig.brandName}`,
  description: "Sign in or create an account to buy a plan, manage it or cancel it.",
  robots: { index: false, follow: true },
};

const LANGUAGE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(String(siteConfig.language || ""))
  ? String(siteConfig.language)
  : "en";

export default function SignInPage() {
  const recipeStylesHref = staticAssetHref(recipeStyles);
  return (
    <html lang={LANGUAGE}>
      <head>
        <meta charSet="utf-8" />
        <title>{`Sign in — ${siteConfig.brandName}`}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, follow" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        {recipeStylesHref ? <link rel="stylesheet" href={recipeStylesHref} /> : null}
      </head>
      <body>
        <SiteHeader config={siteConfig} />
        <main id="main">
          <section className="pricing-head">
            <div className="section-inner">
              <h1>Sign in</h1>
              <p className="lede">
                A paid plan needs an account so you can come back to it, manage it or cancel it. Blending names
                stays free, in your browser, with no account at all.
              </p>
            </div>
          </section>
          <div className="section-inner reading-col">
            <SignInForms />
          </div>
        </main>
        <SiteFooter config={siteConfig} />
      </body>
    </html>
  );
}
