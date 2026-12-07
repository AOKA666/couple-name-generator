"use client";

import { useEffect, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";

export default function ContactForm({ strings: t }: { strings: UiStrings }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [state, setState] = useState<"idle" | "working" | "success" | "error">("idle");

  // The fields are uncontrolled, so text typed before React hydrates survives
  // in the DOM; read the values from there at submit time.
  useEffect(() => {
    const emailEl = document.getElementById("contact-email") as HTMLInputElement | null;
    const msgEl = document.getElementById("contact-message") as HTMLTextAreaElement | null;
    if ((emailEl?.value ?? "").trim() || (msgEl?.value ?? "").trim()) setEmail(emailEl?.value ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailEl = document.getElementById("contact-email") as HTMLInputElement | null;
    const msgEl = document.getElementById("contact-message") as HTMLTextAreaElement | null;
    const emailValue = emailEl?.value ?? email;
    const messageValue = msgEl?.value ?? message;
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue);
    if (!emailOk || messageValue.trim().length < 2) {
      setStatus(t.contactStatusInvalid);
      setState("error");
      return;
    }
    setBusy(true);
    setState("working");
    setStatus("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailValue, message: messageValue }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus(t.contactStatusOk);
      setState("success");
      setEmail("");
      setMessage("");
      if (emailEl) emailEl.value = "";
      if (msgEl) msgEl.value = "";
    } catch {
      setStatus(t.contactStatusErr);
      setState("error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="contact-shell"
      data-shipsite-contact="true"
      data-capability="contact-message"
      data-operation="tool-spec"
      data-state={state}
      onSubmit={submit}
      noValidate
    >
      <div className="name-field">
        <label htmlFor="contact-email">{t.contactEmailLabel}</label>
        <input id="contact-email" name="email" data-tool-input="email" type="email" placeholder={t.contactEmailPh} autoComplete="email"
          defaultValue={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="name-field">
        <label htmlFor="contact-message">{t.contactMessageLabel}</label>
        <textarea id="contact-message" name="message" data-tool-input="message" rows={6} placeholder={t.contactMessagePh}
          defaultValue={message} onChange={(e) => setMessage(e.target.value)} />
      </div>
      <button type="submit" className="send-button" data-jtbd-action="run" aria-busy={busy} disabled={busy}>
        {busy ? t.contactSending : t.contactSend}
      </button>
      <p className="status-line" data-shipsite-status="true" data-tool-output="true" role="status" aria-live="polite">
        {status}
      </p>
      <p className="tool-privacy">{t.contactPrivacyLine}</p>
    </form>
  );
}
