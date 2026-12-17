"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  blendNames,
  checkNames,
  normalizeName,
  pronunciation,
  suggestedBlend,
  type Blend,
  type Preset,
} from "@/lib/naming";
import ResultOfferCard from "@/components/native/ResultOfferCard";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { newJobId, postEvent } from "@/lib/funnel";
import { reportExport } from "@/lib/site-analytics";
import { attemptId, track } from "@/lib/shipsite-events";

const PRESETS: Preset[] = ["couple", "fandom", "friends", "wedding"];
const MAX_NAMES = 5;
type ToolState = "arrival" | "ready" | "working" | "result";

function SeamedWord({ blend }: { blend: Blend }) {
  const [pre, suf] = blend.parts;
  return (
    <span className="word">
      {pre}
      <span className="seam" aria-hidden="true" />
      {suf}
    </span>
  );
}

export default function BlendTool({ strings: t }: { strings: UiStrings }) {
  const [names, setNames] = useState<string[]>(["", ""]);
  const [preset, setPreset] = useState<Preset | null>("fandom");
  const [state, setState] = useState<ToolState>("arrival");
  const [progress, setProgress] = useState(0);
  const [blends, setBlends] = useState<Blend[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  // Counters for the tool events: every press of the main button counts,
  // retries included, and every rendered result set counts as its own event.
  // Each one carries its own attempt id, so the analytics client's repeat
  // window (which dedupes on name|path|attempt_id) cannot swallow a second,
  // third or n-th try.
  const pressCount = useRef(0);
  const resultCount = useRef(0);

  // The inputs are uncontrolled, so text typed before React hydrates survives
  // in the DOM. Read it into state on mount so the tool becomes ready.
  useEffect(() => {
    const vals = names.map(
      (_, i) => (document.getElementById(`blend-name-${i}`) as HTMLInputElement | null)?.value ?? "",
    );
    if (vals.some((v) => v.trim().length > 0)) {
      setNames(vals);
      setState((s) => (s === "arrival" ? "ready" : s));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyNames = (vals: string[]) => {
    setNames(vals);
    for (let i = 0; i < vals.length; i++) {
      const el = document.getElementById(`blend-name-${i}`) as HTMLInputElement | null;
      if (el) el.value = vals[i];
    }
  };

  const filled = names.filter((n) => n.trim().length > 0);
  const ready = filled.length >= 2;

  const verdict = useMemo(() => {
    if (!ready) return null;
    return checkNames(filled[0], filled[1], filled.slice(2));
  }, [filled, ready]);

  const setResult = (list: Blend[]) => {
    setBlends(list);
    setState("result");
  };

  // The result step: fired when a result set is actually rendered, not when it
  // is computed. Each rendering of a result set is its own event (a counter in
  // the attempt id keeps the analytics client's 1s repeat window from
  // swallowing a re-render or a second run).
  useEffect(() => {
    if (blends.length === 0) return;
    resultCount.current += 1;
    track("tool_result", {
      tool: "blend_names",
      attempt_id: `${attemptId()}-${pressCount.current}-${resultCount.current}`,
      count: blends.length,
      preset: preset ?? "couple",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blends]);

  const run = () => {
    // Every press of the main button is a tool use, retries included. The
    // event goes through the site's analytics client, so it lands in the same
    // provider as the pageview tracking.
    pressCount.current += 1;
    // Read the inputs at click time: a click can arrive in the same task as
    // the input events, before React commits the new state (stale closure).
    const vals = names.map(
      (_, i) => (document.getElementById(`blend-name-${i}`) as HTMLInputElement | null)?.value ?? names[i],
    );
    const liveFilled = vals.filter((v) => v.trim().length > 0);
    track("tool_use", {
      tool: "blend_names",
      attempt_id: `${attemptId()}-${pressCount.current}`,
      names: liveFilled.length,
      preset: preset ?? "couple",
    });
    const liveReady = liveFilled.length >= 2;
    const liveVerdict = liveReady ? checkNames(liveFilled[0], liveFilled[1], liveFilled.slice(2)) : null;
    if (!liveReady) {
      const first = vals.findIndex((v) => v.trim().length === 0);
      document.getElementById(`blend-name-${first < 0 ? 0 : first}`)?.focus();
      return;
    }
    if (!liveVerdict || liveVerdict.ok === false) {
      setError(
        !liveVerdict
          ? t.namesNote
          : liveVerdict.error === "letters"
            ? t.fieldErrorLetters
            : liveVerdict.error === "short"
              ? t.fieldErrorShort
              : t.fieldErrorSame,
      );
      setBlends([]);
      setState("result");
      return;
    }
    setError("");
    setSaved([]);
    setCopied("");
    setState("working");
    const job = newJobId();
    postEvent("tool_start", { lane: "browser", job });
    setProgress(8);
    if (timer.current) clearInterval(timer.current);
    const a = normalizeName(liveFilled[0]);
    const b = normalizeName(liveFilled[1]);
    timer.current = setInterval(() => {
      setProgress((p) => {
        if (p >= 92) return p;
        return p + Math.max(3, Math.round((100 - p) * 0.18));
      });
    }, 90);
    setTimeout(() => {
      if (timer.current) clearInterval(timer.current);
      setProgress(100);
      const list = blendNames([a, b, ...liveFilled.slice(2)], preset ?? "couple");
      if (list.length === 0) {
        setError(t.emptyResult);
        setResult([]);
        setState("ready");
        postEvent("tool_error", { job, reason: "empty_result" });
        return;
      }
      setResult(list);
      setState("result");
      postEvent("result", { count: list.length, job });
    }, 1000);
  };

  const setOne = (i: number, value: string) => {
    setNames((prev) => prev.map((n, k) => (k === i ? value : n)));
    setState((s) => (s === "arrival" || s === "result" ? "ready" : s));
  };

  const addName = () => setNames((prev) => (prev.length >= MAX_NAMES ? prev : [...prev, ""]));
  const removeName = (i: number) =>
    setNames((prev) => (prev.length <= 2 ? prev : prev.filter((_, k) => k !== i)));

  const useExample = () => {
    applyNames(["Ben", "Jennifer"]);
    // The example pair is the real "Bennifer" ship name, so load it in ship mode.
    setPreset("fandom");
    setState("ready");
    setError("");
  };

  const copyOne = async (word: string) => {
    try {
      await navigator.clipboard.writeText(word);
      setCopied(word);
    } catch {
      setCopied("");
    }
  };

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(blends.map((b) => b.word).join("\n"));
      setCopied("__all__");
    } catch {
      setCopied("");
    }
  };

  const downloadList = () => {
    const ship = preset === "fandom";
    const lines = [
      `${ship ? t.shipDownloadPrefix : t.coupleDownloadPrefix} ${names.map((n) => normalizeName(n)).filter(Boolean).join(" + ")}`,
      ...blends.map((b) => b.word),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = ship ? "ship-names.txt" : "couple-names.txt";
    a.click();
    URL.revokeObjectURL(url);
    reportExport("txt");
  };

  const startOver = () => {
    applyNames(["", ""]);
    setBlends([]);
    setState("arrival");
    setProgress(0);
    setError("");
  };

  const suggested = suggestedBlend(blends);
  const rest = blends.filter((b) => b !== suggested);
  const primaryLabel =
    state === "working"
      ? t.primaryWorking
      : !ready
        ? t.primaryNotReady
        : preset === "fandom"
          ? state === "result" ? t.primaryShipAgain : t.primaryShipReady
          : state === "result" ? t.primaryAgain : t.primaryReady;

  return (
    <div className="sheet" id="blend" data-capability="blend-names" data-operation="blend" data-state={state}>
      <div className="tool-heading">
        <h2>{t.blendTitle}</h2>
        <p>{t.blendSubtitle}</p>
      </div>
      <div className="name-inputs">
        {names.map((value, i) => (
          <div className="name-field" key={i}>
            <label htmlFor={`blend-name-${i}`}>{i === 0 ? t.fieldALabel : i === 1 ? t.fieldBLabel : t.fieldMoreLabel}</label>
            <input
              id={`blend-name-${i}`}
              name={i === 0 ? "name-one" : i === 1 ? "name-two" : "extra-names"}
              data-tool-input={i === 0 ? "name-one" : i === 1 ? "name-two" : "extra-names"}
              type="text"
              placeholder={i < 2 ? (i === 0 ? t.fieldAPlaceholder : t.fieldBPlaceholder) : t.fieldMorePlaceholder}
              autoComplete="off"
              spellCheck={false}
              maxLength={24}
              defaultValue={value}
              onChange={(e) => setOne(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") run();
              }}
            />
            {names.length > 2 && i >= 2 && (
              <button type="button" className="quiet-link" onClick={() => removeName(i)}>
                {t.removeName}
              </button>
            )}
          </div>
        ))}
      </div>
      {names.length < MAX_NAMES && (
        <button type="button" className="quiet-link add-name" onClick={addName}>
          + {t.addName}
        </button>
      )}
      <p className="field-hint" role={verdict && !verdict.ok ? "alert" : undefined}>
        {!ready || !verdict ? t.namesNote : verdict.ok ? t.presetsHint : verdict.error === "letters" ? t.fieldErrorLetters : verdict.error === "short" ? t.fieldErrorShort : t.fieldErrorSame}
      </p>
      <div className="preset-row" role="group" aria-label={t.presetsLabel}>
        <span>{t.presetsLabel}</span>
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            className="preset-chip"
            aria-pressed={preset === p}
            onClick={() => setPreset((cur) => (cur === p ? null : p))}
          >
            {p === "couple" ? t.presetCouple : p === "fandom" ? t.presetFandom : p === "friends" ? t.presetFriends : t.presetWedding}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="go-button"
        data-operation="blend"
        data-tool-primary="true"
        data-jtbd-action="run"
        aria-disabled={!ready || state === "working"}
        aria-busy={state === "working"}
        onClick={run}
      >
        {primaryLabel}
      </button>
      <div className="example-row">
        <button type="button" className="example-button" data-shipsite-example="true" onClick={useExample}>
          {t.exampleTry}
        </button>
        <span className="example-credit" data-shipsite-example-credit="true">{t.exampleCredit}</span>
      </div>
      <p className="tool-privacy">{t.privacyLine}</p>

      {state === "working" && (
        <>
          <div
            className="progress-wrap"
            role="progressbar"
            aria-label={t.progressLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <p className="working-line">
            {formatMessage(t.workingLine, { a: normalizeName(filled[0]) || "…", b: normalizeName(filled[1]) || "…" })}
          </p>
        </>
      )}

      {error && <p className="status-line" role="alert" data-tool-error="true">{error}</p>}

      {error && blends.length === 0 && (
        <div className="result-arrival" data-tool-output="true">
          <p className="status-line" role="alert">{error}</p>
        </div>
      )}

      {blends.length > 0 && (
        <div className="result-arrival" data-tool-output="true">
          {preset === "fandom" && (
            <>
              <h3 className="result-title">{t.shipResultsTitle}</h3>
              <p className="result-pair">
                {formatMessage(t.shipResultsFor, {
                  a: normalizeName(filled[0]) || "",
                  b: normalizeName(filled[1]) || "",
                })}
              </p>
            </>
          )}
          {suggested && (
            <div className="suggested-card">
              <div>
                <span className="suggested-tag">{t.suggestedTag}</span>
                <div className="suggested-word"><SeamedWord blend={suggested} /></div>
                <p className="suggested-why">{pronunciation(suggested.word)} · {suggested.why}</p>
              </div>
              <div className="row-tools">
                <button
                  type="button"
                  className="star"
                  aria-pressed={saved.includes(suggested.word)}
                  aria-label={saved.includes(suggested.word) ? formatMessage(t.saved, { name: suggested.word }) : formatMessage(t.save, { name: suggested.word })}
                  onClick={() => setSaved((s) => (s.includes(suggested.word) ? s.filter((w) => w !== suggested.word) : [...s, suggested.word]))}
                >
                  ★
                </button>
                <button type="button" className="copy-button" aria-label={formatMessage(t.copy, { name: suggested.word })} onClick={() => copyOne(suggested.word)}>
                  {copied === suggested.word ? "✓" : "⧉"}
                </button>
              </div>
            </div>
          )}
          <div className="name-list">
            {rest.map((b) => (
              <div className="name-row" key={b.word}>
                <SeamedWord blend={b} />
                <div className="row-tools">
                  <button
                    type="button"
                    className="star"
                    aria-pressed={saved.includes(b.word)}
                    aria-label={saved.includes(b.word) ? formatMessage(t.saved, { name: b.word }) : formatMessage(t.save, { name: b.word })}
                    onClick={() => setSaved((s) => (s.includes(b.word) ? s.filter((w) => w !== b.word) : [...s, b.word]))}
                  >
                    ★
                  </button>
                  <button type="button" className="copy-button" aria-label={formatMessage(t.copy, { name: b.word })} onClick={() => copyOne(b.word)}>
                    {copied === b.word ? "✓" : "⧉"}
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="result-actions">
            <button type="button" className="tool-secondary" onClick={copyAll}>
              {copied === "__all__" ? t.copiedAll : t.copyAll}
            </button>
            <button type="button" className="tool-secondary" onClick={downloadList} data-shipsite-export="txt">
              {t.downloadList}
            </button>
            <button type="button" className="tool-secondary" onClick={startOver}>
              {t.startOver}
            </button>
          </div>
          <ResultOfferCard t={t} />
        </div>
      )}
    </div>
  );
}
