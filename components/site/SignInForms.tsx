"use client";

import { useEffect, useState } from "react";

// The site's own sign-in: email and a password, handled by the Worker
// (POST /api/auth/password/signin and /signup, backend/auth.mjs), so a visitor
// can sign in and buy a plan today. Google sign-in appears beside it only when
// the owner's Google client is on the Worker (/api/auth/config → google_ready).
const ERRORS: Record<string, string> = {
  invalid_credentials: "That email and password do not match an account. Check them, or create an account below.",
  weak_password: "Choose a password of at least 8 characters.",
  invalid_email: "Enter a valid email address.",
  account_exists: "An account with that email already exists — sign in with it instead.",
  google_not_configured: "Google sign-in is not switched on for this site yet. Use your email and password below.",
};

export default function SignInForms() {
  const [returnTo, setReturnTo] = useState("/");
  const [error, setError] = useState("");
  const [googleReady, setGoogleReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const back = params.get("returnTo") || "";
    if (back.startsWith("/") && !back.startsWith("//")) setReturnTo(back);
    const code = params.get("error") || "";
    if (code) setError(ERRORS[code] ?? "That did not work. Try again.");
    fetch("/api/auth/config")
      .then((r) => r.json())
      .then((c) => setGoogleReady(Boolean(c?.google_ready)))
      .catch(() => undefined);
  }, []);

  return (
    <div className="signin-wrap">
      {error ? (
        <p className="signin-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="sheet signin-sheet">
        <h2>Sign in</h2>
        <form method="post" action="/api/auth/password/signin" className="signin-form">
          <input type="hidden" name="returnTo" value={returnTo} />
          <div className="name-field">
            <label htmlFor="signin-email">Email</label>
            <input id="signin-email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="name-field">
            <label htmlFor="signin-password">Password</label>
            <input id="signin-password" name="password" type="password" autoComplete="current-password" required />
          </div>
          <button type="submit" className="plan-buy">
            Sign in
          </button>
        </form>
        {googleReady ? (
          <p className="signin-google">
            <a href={`/api/auth/google/start?returnTo=${encodeURIComponent(returnTo)}`}>Continue with Google</a>
          </p>
        ) : null}
      </div>

      <div className="sheet signin-sheet">
        <h2>Create an account</h2>
        <p className="signin-hint">
          A paid plan needs an account so you can come back to it and cancel it. The name blender itself stays
          free and needs no account.
        </p>
        <form method="post" action="/api/auth/password/signup" className="signin-form">
          <input type="hidden" name="returnTo" value={returnTo} />
          <div className="name-field">
            <label htmlFor="signup-email">Email</label>
            <input id="signup-email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="name-field">
            <label htmlFor="signup-password">Password</label>
            <input id="signup-password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          </div>
          <button type="submit" className="plan-buy">
            Create account and continue
          </button>
        </form>
      </div>

      <p className="signin-back">
        <a href="/">Back to the free couple name generator</a>
      </p>
    </div>
  );
}
