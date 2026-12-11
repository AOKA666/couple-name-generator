"use client";

import { useId, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";

type Status = "idle" | "sending" | "sent" | "failed";

/**
 * The site's contact form. It posts to the site's own Worker (/api/contact),
 * which stores the message in D1, and reports in the status line what happened.
 */
export function ContactForm({ strings }: { strings: UiStrings }) {
  const uid = useId();
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<{ email?: string; message?: string }>({});

  const emailId = `${uid}-email`;
  const messageId = `${uid}-message`;
  const topicId = `${uid}-topic`;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    const topic = String(data.get("topic") ?? "");

    const next: { email?: string; message?: string } = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) next.email = strings.errorEmail;
    if (message.length < 10) next.message = strings.errorMessage;
    setErrors(next);
    if (next.email || next.message) return;

    setStatus("sending");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, topic, message }),
      });
      const body = (await response.json().catch(() => null)) as { ok?: boolean } | null;
      if (!response.ok || !body?.ok) throw new Error("not stored");
      setStatus("sent");
      form.reset();
    } catch {
      setStatus("failed");
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact onSubmit={onSubmit} noValidate>
      <p className="contact-form__title">{strings.contactFormTitle}</p>
      <div className="form-field">
        <label htmlFor={topicId}>{strings.contactTopic}</label>
        <div className="form-select">
          <select id={topicId} name="topic" defaultValue="result">
            <option value="result">{strings.topicResult}</option>
            <option value="feature">{strings.topicFeature}</option>
            <option value="billing">{strings.topicBilling}</option>
            <option value="privacy">{strings.topicPrivacy}</option>
          </select>
        </div>
      </div>
      <div className="form-field">
        <label htmlFor={emailId}>
          {strings.contactEmail}
          <span className="form-req">{strings.requiredMark}</span>
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          placeholder={strings.contactEmailPlaceholder}
          aria-invalid={errors.email ? "true" : undefined}
          aria-describedby={errors.email ? `${emailId}-error` : undefined}
        />
        {errors.email ? (
          <p className="field-error" id={`${emailId}-error`}>
            {errors.email}
          </p>
        ) : null}
      </div>
      <div className="form-field">
        <label htmlFor={messageId}>
          {strings.contactMessage}
          <span className="form-req">{strings.requiredMark}</span>
        </label>
        <textarea
          id={messageId}
          name="message"
          rows={6}
          placeholder={strings.contactMessagePlaceholder}
          aria-invalid={errors.message ? "true" : undefined}
          aria-describedby={errors.message ? `${messageId}-error` : `${messageId}-hint`}
        />
        {errors.message ? (
          <p className="field-error" id={`${messageId}-error`}>
            {errors.message}
          </p>
        ) : (
          <p className="form-hint" id={`${messageId}-hint`}>
            {strings.contactMessageHint}
          </p>
        )}
      </div>
      <button type="submit" className="ss-primary contact-submit" aria-busy={status === "sending"}>
        {status === "sending" ? strings.contactSending : strings.contactSubmit}
      </button>
      <p className="form-hint">{strings.contactPrivacyLine}</p>
      <p
        className="contact-status"
        data-shipsite-status
        data-ok={status === "sent" ? "true" : status === "failed" ? "false" : undefined}
        role="status"
        aria-live="polite"
      >
        {status === "sent" ? strings.contactSent : status === "failed" ? strings.contactFailed : ""}
      </p>
    </form>
  );
}
