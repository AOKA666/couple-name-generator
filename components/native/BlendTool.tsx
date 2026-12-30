"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  blendCandidates,
  checkNames,
  normalizeName,
  pronunciation,
  RESULT_STYLE_OPTIONS,
  type BlendCategory,
  type Candidate,
  type ResultStyle,
} from "@/lib/naming";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { jobAction, jobBegin, jobEnd, jobFail } from "@/lib/tool-job";
import { attemptId, track } from "@/lib/shipsite-events";

const LAYER_ORDER: BlendCategory[] = ["name-like", "couple-like", "funny"];

/** The pair the tool opens with: the worked example from the acceptance
 *  samples, and the one the page's own worked-example aside shows. */
const DEFAULT_NAMES = ["Ben", "Jennifer"];

/** The pair the worked example below shows: the same one the page's own
 *  worked-example aside uses, so the sample and the "try it" button agree. */
const SAMPLE_NAMES = DEFAULT_NAMES;

/** The sample's answer, produced by this page's own engine at load time, so
 *  the box under the inputs always shows what the tool really returns. */
const SAMPLE_RESULT: Candidate[] = blendCandidates(SAMPLE_NAMES).candidates.slice(0, 3);

type ToolState = "arrival" | "ready" | "working" | "result" | "validation_error" | "error";

/** The signature mark: three madder dashes where two names were stitched. */
function SeamMark() {
  return (
    <span className="seam" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

/** A blended word, drawn with the seam where the two names meet. */
function SeamedWord({ candidate }: { candidate: Candidate }) {
  const [pre, ...rest] = candidate.parts;
  const suf = rest.join("");
  if (candidate.parts.length >= 2 && suf) {
    return (
      <span className="word">
        {pre}
        <SeamMark />
        {suf}
      </span>
    );
  }
  return <span className="word">{candidate.word}</span>;
}

export default function BlendTool({
  strings: t,
  presetStyle = "all",
  toolId = "blend",
  capability = "blend-two-names",
}: {
  strings: UiStrings;
  /** The style this page is about. The select still lets the visitor widen
   *  the pattern, but the page opens on its own question. */
  presetStyle?: ResultStyle;
  /** The id the page's closing link and the tool's own DOM hook share. */
  toolId?: string;
  /** The capability name the platform's checks read off the tool root. */
  capability?: string;
}) {
  // The fields open filled with the tool's worked example, so the first press
  // of the primary action runs a real job instead of asking the visitor to
  // type first. The visitor can clear or change either name at any time.
  const [names, setNames] = useState<string[]>([DEFAULT_NAMES[0], DEFAULT_NAMES[1]]);
  const [style, setStyle] = useState<ResultStyle>(presetStyle);
  const [state, setState] = useState<ToolState>("arrival");
  const [progress, setProgress] = useState(0);
  const [layers, setLayers] = useState<Record<BlendCategory, Candidate[]>>({
    "name-like": [],
    "couple-like": [],
    funny: [],
  });
  const [total, setTotal] = useState(0);
  const [runSeq, setRunSeq] = useState(0);
  const [expandedLayers, setExpandedLayers] = useState<Partial<Record<BlendCategory, boolean>>>({});
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");
  const [optionsOpen, setOptionsOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressCount = useRef(0);
  const resultCount = useRef(0);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  // The inputs are uncontrolled so text typed before React hydrates survives in
  // the DOM. Read it into state on mount so the tool becomes ready.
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

  const setResult = (next: Record<BlendCategory, Candidate[]>, count: number) => {
    setLayers(next);
    setTotal(count);
    setExpandedLayers({});
    setRunSeq((s) => s + 1);
    setState("result");
  };

  // The result step: fired when a result set is actually rendered, not when it
  // is computed. Each rendering is its own event (a counter in the attempt id
  // keeps the analytics client's repeat window from swallowing a re-render).
  useEffect(() => {
    if (runSeq === 0 || total === 0) return;
    resultCount.current += 1;
    track("tool_result", {
      tool: "blend_names",
      attempt_id: `${attemptId()}-${pressCount.current}-${resultCount.current}`,
      count: total,
      style,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runSeq]);

  const run = (liveNames?: string[], liveStyle?: ResultStyle) => {
    if (state === "working") return;
    pressCount.current += 1;
    // Read the inputs at click time: a click can arrive in the same task as the
    // input events, before React commits the new state (stale closure).
    const vals = liveNames ?? names.map(
      (_, i) => (document.getElementById(`blend-name-${i}`) as HTMLInputElement | null)?.value ?? names[i],
    );
    const useStyle = liveStyle ?? style;
    const liveFilled = vals.filter((v) => v.trim().length > 0);
    track("tool_use", {
      tool: "blend_names",
      attempt_id: `${attemptId()}-${pressCount.current}`,
      names: liveFilled.length,
      preset: useStyle,
    });
    const liveReady = liveFilled.length >= 2;
    if (!liveReady) {
      const first = vals.findIndex((v) => v.trim().length === 0);
      document.getElementById(`blend-name-${first < 0 ? 0 : first}`)?.focus();
      return;
    }
    const liveVerdict = checkNames(liveFilled[0], liveFilled[1], liveFilled.slice(2));
    if (!liveVerdict.ok) {
      setError(
        liveVerdict.error === "letters"
          ? t.fieldErrorLetters
          : liveVerdict.error === "short"
            ? t.fieldErrorShort
            : liveVerdict.error === "same"
              ? t.fieldErrorSame
              : t.namesNote,
      );
      setTotal(0);
      setLayers({ "name-like": [], "couple-like": [], funny: [] });
      // The panel says it is in a validation error, not merely idle: the
      // message sits in the field's own area and the tool stays ready to be
      // pressed again once the name is fixed.
      setState("validation_error");
      return;
    }
    setError("");
    setCopied("");
    setState("working");
    // The job key the measurement contract wants: the input, kept in memory
    // only, so the same pair pressed again reports "retry" and a new pair
    // reports "another". Never sent to the server.
    jobBegin(liveFilled.map((v) => v.trim().toLowerCase()).join("|") + `|${useStyle}`);
    setProgress(8);
    if (timer.current) clearInterval(timer.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timer.current = setInterval(() => {
      setProgress((p) => {
        if (p >= 92) return p;
        return p + Math.max(3, Math.round((100 - p) * 0.18));
      });
    }, 90);
    const a = normalizeName(liveFilled[0]);
    const b = normalizeName(liveFilled[1]);
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      if (timer.current) {
        clearInterval(timer.current);
        timer.current = null;
      }
      setProgress(100);
      const { candidates, layers: nextLayers } = blendCandidates([a, b, ...liveFilled.slice(2)], useStyle);
      if (candidates.length === 0) {
        setError(t.emptyResult);
        setTotal(0);
        setLayers({ "name-like": [], "couple-like": [], funny: [] });
        setState("error");
        jobFail("empty_result");
        return;
      }
      setResult(nextLayers, candidates.length);
      jobEnd(candidates.length);
    }, 900);
  };

  const setOne = (i: number, value: string) => {
    jobAction("adjust");
    const nextNames = names.map(
      (n, k) => (k === i ? value : (document.getElementById(`blend-name-${k}`) as HTMLInputElement | null)?.value ?? n),
    );
    setNames(nextNames);
    // A name that carries numbers or symbols can never be blended, so the
    // panel says so while the visitor is still in the field. Keep the error
    // until no non-empty input contains invalid characters.
    const hasInvalid = nextNames.some((n) => {
      const trimmed = n.trim();
      return trimmed.length > 0 && /[^\p{L}\p{M}]/u.test(trimmed);
    });
    if (hasInvalid) {
      setError(t.fieldErrorLetters);
      setState("validation_error");
      return;
    }
    setError("");
    setState((s) => (s === "arrival" || s === "result" || s === "validation_error" || s === "error" ? "ready" : s));
  };

  const useExample = () => {
    const example = ["Ben", "Jennifer"];
    applyNames(example);
    setStyle("all");
    setError("");
    setState("ready");
    // The example fills the inputs and runs the tool in one press, so a
    // visitor sees the answer without typing.
    run(example, "all");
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

  const copyAll = async () => {
    const words = LAYER_ORDER.flatMap((key) => layers[key].map((c) => c.word));
    if (words.length === 0) return;
    jobAction("download");
    try {
      await navigator.clipboard.writeText(words.join("\n"));
      setCopied("__all__");
    } catch {
      setCopied("");
    }
  };

  const downloadList = () => {
    const words = LAYER_ORDER.flatMap((key) => layers[key].map((c) => c.word));
    if (words.length === 0) return;
    const lines = [
      `${t.coupleDownloadPrefix} ${names.map((n) => normalizeName(n)).filter(Boolean).join(" + ")}`,
      ...words,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "couple-names.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    // export itself is the kit's (the pressed control carries
    // data-shipsite-export); the job only says what the visitor did next.
    jobAction("download");
  };

  /** A shareable picture of the answer, drawn in the browser from the real
   * result: the seam between the two names, in the site's own colours. */
  const saveCard = () => {
    const items = LAYER_ORDER.flatMap((key) => layers[key]).slice(0, 12);
    if (items.length === 0) return;
    const canvas = document.createElement("canvas");
    const scale = 2;
    const W = 1000;
    const lineH = 92;
    const H = 260 + items.length * lineH;
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(scale, scale);
    ctx.fillStyle = "#F7F8F5";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#A6253F";
    ctx.fillRect(0, 0, W, 12);
    ctx.fillStyle = "#1E2A2E";
    ctx.font = "600 40px Fraunces, Georgia, serif";
    ctx.fillText("Our name", 64, 96);
    ctx.fillStyle = "#3A5A72";
    ctx.font = "400 26px 'Hanken Grotesk', system-ui, sans-serif";
    ctx.fillText(names.map((n) => normalizeName(n)).filter(Boolean).join(" + "), 64, 146);
    ctx.font = "600 44px Fraunces, Georgia, serif";
    items.forEach((candidate, i) => {
      const y = 240 + i * lineH;
      ctx.fillStyle = "#1E2A2E";
      ctx.fillText(candidate.word, 64, y);
      // the seam: three madder dashes at the real splice join
      if (candidate.parts.length >= 2 && candidate.parts[1]) {
        const seamX = 64 + ctx.measureText(candidate.parts[0]).width;
        ctx.fillStyle = "#A6253F";
        for (let d = 0; d < 3; d++) {
          ctx.fillRect(seamX - 16 + d * 12, y - 20, 7, 26);
        }
      }
    });
    ctx.fillStyle = "#3A5A72";
    ctx.font = "400 22px 'Hanken Grotesk', system-ui, sans-serif";
    ctx.fillText("couplenamegenerator.online", 64, H - 40);
    const link = document.createElement("a");
    link.download = "our-name.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
    jobAction("download");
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
    applyNames(["", ""]);
    setTotal(0);
    setLayers({ "name-like": [], "couple-like": [], funny: [] });
    setExpandedLayers({});
    setCopied("");
    setState("arrival");
    setProgress(0);
    setError("");
  };

  const primaryLabel =
    state === "working"
      ? t.primaryWorking
      : !ready
        ? t.primaryNotReady
        : state === "result"
          ? t.primaryAgain
          : t.primaryReady;

  const hasResult = total > 0;

  return (
    <div
      className="sheet"
      id={toolId}
      data-capability={capability}
      data-operation="blend"
      data-tool-id={toolId}
      data-state={state}
    >
      <div className="name-inputs">
        <div className="name-field">
          <label htmlFor="blend-name-0">{t.fieldALabel}</label>
          <input
            id="blend-name-0"
            name="name-one"
            data-tool-input="name-one"
            type="text"
            placeholder={t.fieldAPlaceholder}
            autoComplete="off"
            spellCheck={false}
            maxLength={24}
            defaultValue={names[0]}
            onChange={(e) => setOne(0, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") run();
            }}
          />
        </div>
        <div className="name-field">
          <label htmlFor="blend-name-1">{t.fieldBLabel}</label>
          <input
            id="blend-name-1"
            name="name-two"
            data-tool-input="name-two"
            type="text"
            placeholder={t.fieldBPlaceholder}
            autoComplete="off"
            spellCheck={false}
            maxLength={24}
            defaultValue={names[1]}
            onChange={(e) => setOne(1, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") run();
            }}
          />
        </div>
      </div>

      {error && <p className="field-hint field-hint--error" role="alert" data-tool-error="true">{error}</p>}
      {verdict && verdict.ok === false && !error && (
        <p className="field-hint field-hint--error" role="alert">
          {verdict.error === "letters"
            ? t.fieldErrorLetters
            : verdict.error === "short"
              ? t.fieldErrorShort
              : t.fieldErrorSame}
        </p>
      )}

      <button
        type="button"
        className="go-button"
        data-operation="blend"
        data-tool-primary="true"
        data-jtbd-action="run"
        aria-disabled={!ready || state === "working"}
        aria-busy={state === "working"}
        onClick={() => run()}
      >
        {primaryLabel}
      </button>

      <div className="example-row">
        <button type="button" className="quiet-link" data-shipsite-example="true" onClick={useExample}>
          {t.exampleTry}
        </button>
        <span className="example-credit" data-shipsite-example-credit="true">{t.exampleCredit}</span>
      </div>

      {/* The worked example, shown so a visitor can see the tool's answer
        before pressing anything. It is produced by this same engine from the
        pair below, and it is not the visitor's own result: the sample sits
        in its own box and the visitor's run appears further down. */}
      <div className="example-sample" data-shipsite-sample="true">
        <p className="example-sample-title">{t.exampleTitle}</p>
        <p className="example-sample-line">
          <span className="example-sample-key">{t.exampleInputLabel}</span>{" "}
          <span className="example-sample-value">{SAMPLE_NAMES[0]} + {SAMPLE_NAMES[1]}</span>
        </p>
        <p className="example-sample-line">
          <span className="example-sample-key">{t.exampleOutputLabel}</span>{" "}
          <span className="example-sample-value example-sample-words">
            {SAMPLE_RESULT.map((c, i) => (
              <span className="example-sample-word" key={c.word}>
                {i > 0 ? " " : null}
                <SeamedWord candidate={c} />
              </span>
            ))}
          </span>
        </p>
        <p className="example-sample-note">{t.exampleResultLabel}</p>
      </div>

      <details
        className="options"
        open={optionsOpen}
        onToggle={(e) => setOptionsOpen((e.currentTarget as HTMLDetailsElement).open)}
      >
        <summary className="options-summary">{t.moreOptions}</summary>
        <div className="options-body">
          <label className="options-label" htmlFor="blend-style">{t.styleLabel}</label>
          <select
            id="blend-style"
            className="select"
            data-tool-input="style"
            value={style}
            onChange={(e) => { setStyle(e.target.value as ResultStyle); jobAction("adjust"); }}
          >
            {RESULT_STYLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <p className="field-hint">{t.styleHint}</p>
        </div>
      </details>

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

      {hasResult && (
        <div className="result-arrival" data-tool-output="true">
          <p className="result-count">{formatMessage(t.resultCount, { count: total })}</p>
          <div className="layers">
            {LAYER_ORDER.map((key) => {
              const rows = layers[key];
              if (rows.length === 0) return null;
              const isExpanded = Boolean(expandedLayers[key]);
              const visibleRows = isExpanded ? rows : rows.slice(0, 8);
              return (
                <section className="layer" key={key} aria-labelledby={`layer-${key}`}>
                  <h3 className="layer-title" id={`layer-${key}`}>{t[`layer_${key.replace("-", "_")}` as "layer_name_like"]}</h3>
                  <ul className="layer-list">
                    {visibleRows.map((c) => (
                      <li className="layer-row" key={c.word}>
                        <SeamedWord candidate={c} />
                        <span className="layer-splice">{c.splice}</span>
                        <span className="layer-said">{pronunciation(c.word)}</span>
                        <button
                          type="button"
                          className="copy-button"
                          aria-label={formatMessage(t.copy, { name: c.word })}
                          onClick={() => copyOne(c.word)}
                        >
                          {copied === c.word ? "✓" : "⧉"}
                        </button>
                      </li>
                    ))}
                  </ul>
                  {rows.length > 8 && (
                    <button
                      type="button"
                      className="layer-more"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
                    >
                      {isExpanded ? "Show fewer" : `Show all (${rows.length})`}
                    </button>
                  )}
                </section>
              );
            })}
          </div>
          <div className="result-actions">
            <button type="button" className="tool-secondary" onClick={copyAll}>
              {copied === "__all__" ? t.copiedAll : t.copyAll}
            </button>
            <button type="button" className="tool-secondary" onClick={saveCard} data-shipsite-export="png">
              {t.saveCard}
            </button>
            <button type="button" className="tool-secondary" onClick={downloadList} data-shipsite-export="txt">
              {t.downloadList}
            </button>
            <button type="button" className="tool-secondary" onClick={startOver}>
              {t.startOver}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
