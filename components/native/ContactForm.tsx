"use client";

import { useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";

export default function ContactForm({ strings: t }: { strings: UiStrings }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!emailOk || message.trim().length < 2) {
      setStatus(t.contactStatusInvalid);
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, message }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus(t.contactStatusOk);
      setEmail("");
      setMessage("");
    } catch {
      setStatus(t.contactStatusErr);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="contact-shell" data-shipsite-contact="true" onSubmit={submit} noValidate>
      <div className="name-field">
        <label htmlFor="contact-email">{t.contactEmailLabel}</label>
        <input id="contact-email" name="email" data-tool-input="email" type="email" placeholder={t.contactEmailPh} autoComplete="email"
          value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="name-field">
        <label htmlFor="contact-message">{t.contactMessageLabel}</label>
        <textarea id="contact-message" name="message" data-tool-input="message" rows={6} placeholder={t.contactMessagePh}
          value={message} onChange={(e) => setMessage(e.target.value)} />
      </div>
      <button type="submit" className="send-button" aria-busy={busy} disabled={busy}>
        {busy ? t.contactSending : t.contactSend}
      </button>
      <p className="status-line" data-shipsite-status="true" data-tool-output="true" role="status" aria-live="polite">
        {status}
      </p>
      <p className="tool-privacy">{t.contactPrivacyLine}</p>
    </form>
  );
}
