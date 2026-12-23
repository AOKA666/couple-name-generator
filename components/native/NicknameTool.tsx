"use client";

import { useEffect, useRef, useState } from "react";
import { checkNames, coupleNicknames, normalizeName, type Nickname } from "@/lib/naming";
import { jobAction, jobBegin, jobEnd, jobFail } from "@/lib/tool-job";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import ResultOfferCard from "@/components/native/ResultOfferCard";

type Style = Nickname["style"] | "all";
type ToolState = "arrival" | "ready" | "working" | "result" | "validation_error" | "error";
const STYLES = ["all", "portmanteau", "pet-name", "social-handle", "ship-name"] as const;

const STYLE_LABEL = {
  all: "nicknameStyleLabelAll",
  portmanteau: "nicknameStyleLabelPortmanteau",
  "pet-name": "nicknameStyleLabelPetName",
  "social-handle": "nicknameStyleLabelSocialHandle",
  "ship-name": "nicknameStyleLabelShipName",
} as const;

/**
 * The tool's own privacy note. It is shown when the page has not already
 * stated the same thing: on the home page the note appears once, in the
 * blend tool above, so it is not repeated here.
 */
export default function NicknameTool({
  strings: t,
  showPrivacy = true,
  showOffer = true,
}: {
  strings: UiStrings;
  showPrivacy?: boolean;
  /** The result-moment offer card. Off where the page sells nothing —
   * the couple-nickname page is a pure free tool with no paid offer. */
  showOffer?: boolean;
}) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [style, setStyle] = useState<Style>("portmanteau");
  const [state, setState] = useState<ToolState>("arrival");
  const [progress, setProgress] = useState(0);
  const [names, setNames] = useState<Nickname[]>([]);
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
    const va = (document.getElementById("nick-a") as HTMLInputElement | null)?.value ?? "";
    const vb = (document.getElementById("nick-b") as HTMLInputElement | null)?.value ?? "";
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
    const liveA = (document.getElementById("nick-a") as HTMLInputElement | null)?.value ?? a;
    const liveB = (document.getElementById("nick-b") as HTMLInputElement | null)?.value ?? b;
    const liveReady = liveA.trim().length > 0 && liveB.trim().length > 0;
    const liveOk = liveReady && checkNames(liveA, liveB)?.ok === true;
    if (!liveReady) {
      (document.getElementById(liveA.trim() ? "nick-b" : "nick-a") as HTMLInputElement | null)?.focus();
      return;
    }
    if (!liveOk) {
      setState("validation_error");
      return;
    }
    setState("working");
    setProgress(8);
    setCopied("");
    // The job id the measurement contract wants: the input, kept in memory
    // only, so the same pair pressed again reports "retry" and a new pair
    // reports "another". Never sent to the server.
    jobBegin(`${liveA.trim().toLowerCase()}|${liveB.trim().toLowerCase()}|${style}`);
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
      const made = coupleNicknames(liveA, liveB, style);
      setNames(made);
      if (made.length === 0) {
        setState("error");
        jobFail("empty_result");
        return;
      }
      setState("result");
      jobEnd(made.length);
    }, 1000);
  };

  const copyOne = async (word: string) => {
    jobAction("download");
    try {
      await navigator.clipboard.writeText(word);
      setCopied(word);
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
    for (const id of ["nick-a", "nick-b"]) {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (el) el.value = "";
    }
    setA(""); setB(""); setNames([]); setCopied(""); setState("arrival"); setProgress(0);
  };

  const primaryLabel =
    state === "working" ? t.nicknamePrimaryWorking : !ready ? t.nicknamePrimaryNotReady : state === "result" ? t.nicknamePrimaryAgain : t.nicknamePrimaryReady;

  return (
    <div className="sheet" id="nickname-tool" data-capability="couple-nickname-generator" data-operation="couple-nicknames" data-state={state}>
      <div className="name-inputs">
        <div className="name-field">
          <label htmlFor="nick-a">{t.nicknameALabel}</label>
          <input id="nick-a" name="name-one" data-tool-input="name-one" type="text" autoComplete="off" spellCheck={false} maxLength={24} defaultValue={a}
            onChange={(e) => { setA(e.target.value); setState((s) => (s === "arrival" || s === "validation_error" || s === "result" || s === "error" ? "ready" : s)); jobAction("adjust"); }} />
        </div>
        <div className="name-field">
          <label htmlFor="nick-b">{t.nicknameBLabel}</label>
          <input id="nick-b" name="name-two" data-tool-input="name-two" type="text" autoComplete="off" spellCheck={false} maxLength={24} defaultValue={b}
            onChange={(e) => { setB(e.target.value); setState((s) => (s === "arrival" || s === "validation_error" || s === "result" || s === "error" ? "ready" : s)); jobAction("adjust"); }} />
        </div>
      </div>
      {!ready ? (
        <p className="field-hint">{t.nicknamePrimaryNotReady}</p>
      ) : !ok ? (
        <p className="field-hint" role="alert" data-tool-error="true">{verdict?.error === "letters" ? t.fieldErrorLetters : verdict?.error === "short" ? t.fieldErrorShort : t.fieldErrorSame}</p>
      ) : null}
      <div className="style-picker">
        <label className="select-label" htmlFor="nick-style">{t.nicknameStylesLabel}</label>
        <select id="nick-style" name="style" data-tool-input="style" className="style-select"
          value={style} onChange={(e) => { setStyle(e.target.value as Style); setState((s) => (s === "validation_error" || s === "result" || s === "error" ? "ready" : s)); jobAction("adjust"); }}>
          {STYLES.map((s) => (
            <option key={s} value={s}>{t[STYLE_LABEL[s]]}</option>
          ))}
        </select>
      </div>
      <button type="button" className="go-button" data-operation="couple-nicknames" data-tool-primary="true"
        data-jtbd-action="run"
        aria-disabled={!ready || state === "working"} aria-busy={state === "working"} onClick={run}>
        {primaryLabel}
      </button>
      {showPrivacy ? <p className="tool-privacy">{t.privacyLine}</p> : null}

      {state === "working" && (
        <>
          <div className="progress-wrap" role="progressbar" aria-label={t.nicknameProgressLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <p className="working-line">
            {formatMessage(t.nicknameWorkingLine, { a: normalizeName(a) || "…", b: normalizeName(b) || "…" })}
          </p>
        </>
      )}

      {names.length > 0 && (
        <div className="result-arrival" data-tool-output="true">
          <div className="tag-list">
            {names.map((n) => (
              <div className="tag-row" key={n.word}>
                <span className="tag-word">
                  <span className="seam" aria-hidden="true" />
                  {n.word}
                </span>
                <span className="tag-pattern">{n.style}</span>
                <button type="button" className="copy-button" aria-label={`${t.copy}: ${n.word}`} onClick={() => copyOne(n.word)}>
                  {copied === n.word ? "✓" : "⧉"}
                </button>
              </div>
            ))}
          </div>
          <div className="result-actions">
            <button type="button" className="tool-secondary" onClick={startOver}>{t.startOver}</button>
          </div>
          {showOffer ? <ResultOfferCard t={t} /> : null}
        </div>
      )}
    </div>
  );
}
