"use client";

import { useEffect, useRef, useState } from "react";
import { checkNames, normalizeName, weddingHashtags, type Hashtag } from "@/lib/naming";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import ResultOfferCard from "@/components/native/ResultOfferCard";
import { jobAction, jobBegin, jobEnd, jobFail } from "@/lib/tool-job";

type ToolState = "arrival" | "ready" | "working" | "result" | "validation_error" | "error";

/**
 * The tool's own privacy note. It is shown when the page has not already
 * stated the same thing: on the home page the note appears once, in the
 * blend tool above, so it is not repeated here.
 */
export default function HashtagTool({
  strings: t,
  showPrivacy = true,
}: {
  strings: UiStrings;
  showPrivacy?: boolean;
}) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [surname, setSurname] = useState("");
  const [state, setState] = useState<ToolState>("arrival");
  const [progress, setProgress] = useState(0);
  const [tags, setTags] = useState<Hashtag[]>([]);
  const [copied, setCopied] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  // The inputs are uncontrolled, so text typed before React hydrates survives
  // in the DOM. Read it into state on mount so the tool becomes ready.
  useEffect(() => {
    const va = (document.getElementById("tag-a") as HTMLInputElement | null)?.value ?? "";
    const vb = (document.getElementById("tag-b") as HTMLInputElement | null)?.value ?? "";
    if (va.trim() || vb.trim()) {
      setA(va);
      setB(vb);
      setState((s) => (s === "arrival" ? "ready" : s));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ready = a.trim().length > 0 && b.trim().length > 0;
  const verdict = ready ? checkNames(a, b) : null;
  const ok = verdict?.ok === true;

  const run = () => {
    if (state === "working") return;
    // Read the inputs at click time: a click can arrive in the same task as
    // the input events, before React commits the new state (stale closure).
    const liveA = (document.getElementById("tag-a") as HTMLInputElement | null)?.value ?? a;
    const liveB = (document.getElementById("tag-b") as HTMLInputElement | null)?.value ?? b;
    const liveSurname = (document.getElementById("tag-surname") as HTMLInputElement | null)?.value ?? surname;
    const liveReady = liveA.trim().length > 0 && liveB.trim().length > 0;
    const liveOk = liveReady && checkNames(liveA, liveB)?.ok === true;
    if (!liveReady) {
      (document.getElementById(liveA.trim() ? "tag-b" : "tag-a") as HTMLInputElement | null)?.focus();
      return;
    }
    if (!liveOk) {
      setState("validation_error");
      return;
    }
    setState("working");
    setProgress(8);
    setCopied("");
    // The job key the measurement contract wants: the input, kept in memory
    // only, so the same pair pressed again reports "retry" and a new pair
    // reports "another". Never sent to the server.
    jobBegin(`${liveA.trim().toLowerCase()}|${liveB.trim().toLowerCase()}|${liveSurname.trim().toLowerCase()}`);
    if (timer.current) clearInterval(timer.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timer.current = setInterval(() => {
      setProgress((p) => (p >= 92 ? p : p + Math.max(3, Math.round((100 - p) * 0.2))));
    }, 80);
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      if (timer.current) {
        clearInterval(timer.current);
        timer.current = null;
      }
      setProgress(100);
      const made = weddingHashtags(liveA, liveB, liveSurname);
      setTags(made);
      if (made.length === 0) {
        setState("error");
        jobFail("empty_result");
        return;
      }
      setState("result");
      jobEnd(made.length);
    }, 1050);
  };

  const copyOne = async (tag: string) => {
    jobAction("download");
    try {
      await navigator.clipboard.writeText(tag);
      setCopied(tag);
    } catch {
      setCopied("");
    }
  };

  const copyAll = async () => {
    jobAction("download");
    try {
      await navigator.clipboard.writeText(tags.map((x) => x.tag).join("\n"));
      setCopied("__all__");
    } catch {
      setCopied("");
    }
  };

  const startOver = () => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    for (const id of ["tag-a", "tag-b", "tag-surname"]) {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (el) el.value = "";
    }
    setA(""); setB(""); setSurname("");
    setTags([]); setCopied(""); setState("arrival"); setProgress(0);
  };

  const primaryLabel =
    state === "working" ? t.hashtagPrimaryWorking : !ready ? t.hashtagPrimaryNotReady : state === "result" ? t.hashtagPrimaryAgain : t.hashtagPrimaryReady;

  return (
    <div className="sheet" id="hashtag-tool" data-capability="wedding-hashtag-generator" data-operation="wedding-hashtags" data-state={state}>
      <div className="name-inputs">
        <div className="name-field">
          <label htmlFor="tag-a">{t.hashtagALabel}</label>
          <input id="tag-a" name="name-one" data-tool-input="name-one" type="text" placeholder={t.hashtagALabelPh} autoComplete="off" spellCheck={false} maxLength={24} defaultValue={a}
            onChange={(e) => { setA(e.target.value); setState((s) => (s === "arrival" || s === "validation_error" || s === "result" || s === "error" ? "ready" : s)); jobAction("adjust"); }} />
        </div>
        <div className="name-field">
          <label htmlFor="tag-b">{t.hashtagBLabel}</label>
          <input id="tag-b" name="name-two" data-tool-input="name-two" type="text" placeholder={t.hashtagBLabelPh} autoComplete="off" spellCheck={false} maxLength={24} defaultValue={b}
            onChange={(e) => { setB(e.target.value); setState((s) => (s === "arrival" || s === "validation_error" || s === "result" || s === "error" ? "ready" : s)); jobAction("adjust"); }} />
        </div>
      </div>
      <div className="name-field">
        <label htmlFor="tag-surname">{t.hashtagSurnameLabel}</label>
        <input id="tag-surname" name="surname" data-tool-input="surname" type="text" placeholder={t.hashtagSurnamePh} autoComplete="off" spellCheck={false} maxLength={24} defaultValue={surname}
          onChange={(e) => { setSurname(e.target.value); setState((s) => (s === "validation_error" || s === "result" || s === "error" ? "ready" : s)); jobAction("adjust"); }} />
      </div>
      {!ready ? (
        <p className="field-hint">{t.hashtagPrimaryNotReady}</p>
      ) : !ok ? (
        <p className="field-hint" role="alert" data-tool-error="true">{verdict?.error === "letters" ? t.fieldErrorLetters : verdict?.error === "short" ? t.fieldErrorShort : t.fieldErrorSame}</p>
      ) : null}
      <button type="button" className="go-button" data-operation="wedding-hashtags" data-tool-primary="true"
        data-jtbd-action="run"
        aria-disabled={!ready || state === "working"} aria-busy={state === "working"} onClick={run}>
        {primaryLabel}
      </button>
      {showPrivacy ? <p className="tool-privacy">{t.privacyLine}</p> : null}

      {state === "working" && (
        <>
          <div className="progress-wrap" role="progressbar" aria-label={t.hashtagProgressLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <p className="working-line">
            {formatMessage(t.hashtagWorkingLine, { a: normalizeName(a) || "…", b: normalizeName(b) || "…" })}
          </p>
        </>
      )}

      {tags.length > 0 && (
        <div className="result-arrival" data-tool-output="true">
          <p className="status-line">{formatMessage(t.hashtagCountLabel, { count: tags.length })}</p>
          <div className="tag-list">
            {tags.map((x) => (
              <div className="tag-row" key={x.tag}>
                <span className="tag-word">
                  <span className="seam" aria-hidden="true" />
                  {x.tag}
                </span>
                <span className="tag-pattern">{x.pattern}</span>
                <button type="button" className="copy-button" aria-label={formatMessage(t.copy, { name: x.tag })} onClick={() => copyOne(x.tag)}>
                  {copied === x.tag ? "✓" : "⧉"}
                </button>
              </div>
            ))}
          </div>
          <div className="result-actions">
            <button type="button" className="tool-secondary" onClick={copyAll}>{copied === "__all__" ? t.copiedAll : t.copyAll}</button>
            <button type="button" className="tool-secondary" onClick={startOver}>{t.startOver}</button>
          </div>
          <ResultOfferCard t={t} />
          <p className="tool-privacy">{t.hashtagTipLine}</p>
        </div>
      )}
    </div>
  );
}
