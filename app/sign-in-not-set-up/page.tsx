import type { Metadata } from "next";
import { recipeStyles } from "@/components/native/recipe-styles";

/**
 * Where /api/auth/google/start sends a browser while the owner has not
 * connected a Google client (no GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET on the
 * Worker). It is a real page of this site, out of the index and the sitemap:
 * nothing on the pages links sign-in, so only a direct call reaches it.
 */
export const metadata: Metadata = {
  title: "Sign-in is not set up yet",
  description: "Sign-in is not connected on this site yet. The couple name generator is free and needs no account.",
  robots: { index: false, follow: false },
};

export default function SignInNotSetUpPage() {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <title>Sign-in is not set up yet</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        {recipeStyles ? <style data-shipsite-sheet="recipe" dangerouslySetInnerHTML={{ __html: recipeStyles }} /> : null}
      </head>
      <body>
    <main id="main" className="page narrow-page">
      <section id="sign-in-not-set-up" className="section">
        <h1>Sign-in is not set up yet</h1>
        <p>
          This site does not have an account system connected yet, so there is nothing to sign in to. The couple name
          generator is free, needs no account and runs in your browser.
        </p>
        <p>
          <a className="btn btn-primary primary" href="/">
            Blend two names
          </a>
        </p>
        <p>
          Something else? <a href="/contact/">Send a message</a> to the person who runs the site.
        </p>
      </section>
    </main>
      </body>
    </html>
  );
}
