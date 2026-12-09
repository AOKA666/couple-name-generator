"use client";

import { useState, type FormEvent } from "react";

type Mode = "signin" | "signup";

/** The plan the visitor was buying, so sign-in can continue into checkout. */
function currentPlan(): string | null {
  if (typeof window === "undefined") return null;
  const plan = new URLSearchParams(window.location.search).get("plan");
  return plan ? plan.replace(/[^a-z0-9-]/gi, "") : null;
}

function messageFor(code: unknown): string {
  switch (code) {
    case "invalid_email":
      return "That email address does not look right. Check it and try again.";
    case "weak_password":
      return "Choose a password of at least 8 characters.";
    case "email_taken":
      return "There is already an account with that email. Sign in with your password instead.";
    case "invalid_credentials":
      return "That email and password do not match an account here.";
    case "storage_unavailable":
      return "Accounts are not available right now. Try again in a moment.";
    default:
      return "We could not sign you in. Try again in a moment.";
  }
}

/**
 * The site's own email-and-password sign-in. It works now, before the owner's
 * Google client is connected, and it is the same account the Google flow
 * creates, so a plan bought with one is seen by the other.
 */
export default function SignInForm({ compact = false }: { compact?: boolean }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const endpoint = mode === "signin" ? "/api/auth/email/login" : "/api/auth/email/register";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.ok) {
        setError(messageFor(data?.error));
        setBusy(false);
        return;
      }
      const plan = currentPlan();
      if (plan) {
        window.location.href = `/api/pay/checkout?plan=${encodeURIComponent(plan)}`;
        return;
      }
      setDone(true);
      setBusy(false);
    } catch {
      setError("We could not reach the server. Try again in a moment.");
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="signin-form signin-form--done">
        <p className="signin-ok">You are signed in. Your plan, AI runs and billing portal live in this account.</p>
        <p>
          <a className="signin-next" href="/pricing/#plans">
            Back to the plans
          </a>
        </p>
      </div>
    );
  }

  return (
    <form
      className={compact ? "signin-form signin-form--compact" : "signin-form"}
      onSubmit={submit}
      data-shipsite-signin="email"
    >
      <div className="signin-modes" role="group" aria-label="Sign in or create an account">
        <button
          type="button"
          className={mode === "signin" ? "signin-mode is-active" : "signin-mode"}
          aria-pressed={mode === "signin"}
          onClick={() => {
            setMode("signin");
            setError("");
          }}
        >
          Sign in
        </button>
        <button
          type="button"
          className={mode === "signup" ? "signin-mode is-active" : "signin-mode"}
          aria-pressed={mode === "signup"}
          onClick={() => {
            setMode("signup");
            setError("");
          }}
        >
          Create an account
        </button>
      </div>

      <div className="signin-field">
        <label htmlFor="signin-email">Email address</label>
        <input
          id="signin-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div className="signin-field">
        <label htmlFor="signin-password">Password</label>
        <input
          id="signin-password"
          name="password"
          type="password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          minLength={8}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>

      {error ? (
        <p className="signin-error" role="alert">
          {error}
        </p>
      ) : null}

      <button type="submit" className="signin-submit" disabled={busy}>
        {busy ? "Working…" : mode === "signin" ? "Sign in" : "Create account"}
      </button>
    </form>
  );
}
