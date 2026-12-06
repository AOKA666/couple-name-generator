"use client";

// The contact form: email, topic, message, one button, and a status line that
// says whether the site's own Worker stored it.
import { useState } from "react";
import type { UiStrings } from "../../lib/ui-strings";

type Props = { t: UiStrings };

type State = "idle" | "sending" | "sent" | "failed" | "invalid";

export default function ContactForm({ t }: Props) {
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<State>("idle");
  const [status, setStatus] = useState(t.contactStatusIdle);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !message.trim()) {
      setState("invalid");
      setStatus(t.contactInvalid);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setState("invalid");
      setStatus(t.contactInvalidEmail);
      return;
    }
    setState("sending");
    setStatus(t.contactSending);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), topic, message: message.trim() }),
      });
      if (!response.ok) throw new Error(String(response.status));
      setState("sent");
      setStatus(t.contactSent);
      setMessage("");
      setTopic("");
    } catch {
      setState("failed");
      setStatus(t.contactFailed);
    }
  };

  return (
    <form
      className="contact-form"
      data-shipsite-contact="true"
      data-capability="send-message"
      data-operation="contact"
      data-state={state}
      onSubmit={submit}
      noValidate
    >
      <h2 className="form-title">{t.contactFormLabel}</h2>
      <div className="field">
        <label htmlFor="contact-email">{t.contactEmail}</label>
        <input
          id="contact-email"
          type="email"
          name="email" data-tool-input="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder={t.contactEmailPlaceholder}
          autoComplete="email"
          required
        />
      </div>
      <div className="field">
        <label htmlFor="contact-topic">{t.contactTopic}</label>
        <select
          id="contact-topic"
          name="topic" data-tool-input="topic"
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
        >
          <option value="">{t.contactTopicPlaceholder}</option>
          <option value="result">{t.contactTopicResult}</option>
          <option value="feature">{t.contactTopicFeature}</option>
          <option value="billing">{t.contactTopicBilling}</option>
          <option value="privacy">{t.contactTopicPrivacy}</option>
          <option value="other">{t.contactTopicOther}</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="contact-message">{t.contactMessage}</label>
        <textarea
          id="contact-message"
          name="message" data-tool-input="message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder={t.contactMessagePlaceholder}
          rows={6}
          required
        />
      </div>
      <div className="capability-actions form-actions">
        <button
          type="submit"
          className="btn btn-primary primary"
          aria-busy={state === "sending" ? "true" : undefined}
          data-jtbd-action="true"
          data-tool-primary="true"
          data-shipsite-primary="true"
        >
          {state === "sending" ? t.contactSending : t.contactSend}
        </button>
      </div>
      <p className="form-status" data-shipsite-status="true" role="status" aria-live="polite" data-state={state}>
        {status}
      </p>
    </form>
  );
}
