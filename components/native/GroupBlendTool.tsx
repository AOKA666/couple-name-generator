"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  RESULT_STYLE_OPTIONS,
  blendCandidates,
  checkNames,
  normalizeName,
  pronunciation,
  type BlendCategory,
  type Candidate,
  type ResultStyle,
} from "@/lib/naming";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { jobAction, jobBegin, jobEnd, jobFail } from "@/lib/tool-job";
import { attemptId, track } from "@/lib/shipsite-events";

const LAYER_ORDER: BlendCategory[] = ["name-like", "couple-like", "funny"];

function SeamedWord({ candidate }: { candidate: Candidate }) {
  const [pre, ...rest] = candidate.parts;
  const suf = rest.join("");
  if (candidate.parts.length >= 2 && suf) {
    return (
      <span className="word seam-word">
        {pre}
        <span className="seam" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        {suf}
      </span>
    );
  }
  return <span className="word seam-word">{candidate.word}</span>;
}

/** The group variant of the blend tool: the same engine, but the visitor
 *  brings three to five names instead of two. The extra names are optional
 *  and optional-looking — the first two are the pair the tool blends, the
 *  rest widen the set. Everything the tool shows, the three labelled layers,
 *  the seam, the copy and the download, is the same as on the home page, so
 *  a visitor who has used the home tool finds the same instrument here. */
export default function GroupBlendTool({
  strings: t,
  toolId = "group-blend",
  capability = "group-blend-two-names",
  maxNames = 5,
}: {
  strings: UiStrings;
  toolId?: string;
  capability?: string;
  maxNames?: number;
}) {
  const [names, setNames] = useState<string[]>(["Ben", "Jennifer"]);
  const [style, setStyle] = useState<ResultStyle>("all");
  const [state, setState] = useState<"arrival" | "ready" | "working" | "result" | "error">("arrival");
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
  const pendingFocusIndexRef = useRef<number | null>(null);
  const pressCount = useRef(0);
  const resultCount = useRef(0);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (pendingFocusIndexRef.current === null) return;
    const idx = pendingFocusIndexRef.current;
    pendingFocusIndexRef.current = null;
    const el = document.getElementById(`group-name-${idx}`) as HTMLInputElement | null;
    el?.focus();
  }, [names.length]);

  useEffect(() => {
    const vals = names.map(
      (_, i) => (document.getElementById(`group-name-${i}`) as HTMLInputElement | null)?.value ?? "",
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
      const el = document.getElementById(`group-name-${i}`) as HTMLInputElement | null;
      if (el) el.value = vals[i];
    }
  };

  const filled = names.filter((n) => n.trim().length > 0);
  const ready = filled.length >= 2;

  const verdict = useMemo(() => {
    if (!ready) return null;
    return checkNames(filled[0], filled[1], filled.slice(2));
  }, [filled, ready]);

  const run = () => {
    if (state === "working") return;
    pressCount.current += 1;
    const vals = names.map(
      (_, i) => (document.getElementById(`group-name-${i}`) as HTMLInputElement | null)?.value ?? names[i],
    );
    const liveFilled = vals.filter((v) => v.trim().length > 0);
    track("tool_use", {
      tool: "group_blend_names",
      attempt_id: `${attemptId()}-${pressCount.current}`,
      names: liveFilled.length,
      preset: style,
    });
    if (liveFilled.length < 2) {
      const first = vals.findIndex((v) => v.trim().length === 0);
      document.getElementById(`group-name-${first < 0 ? 0 : first}`)?.focus();
      return;
    }
    const liveVerdict = checkNames(liveFilled[0], liveFilled[1], liveFilled.slice(2));
    if (!liveVerdict.ok) {
      setError(
        liveVerdict.error === "letters"
          ? t.fieldErrorLetters
          : liveVerdict.error === "short"
            ? t.fieldErrorShort
            : t.fieldErrorSame,
      );
      setTotal(0);
      setLayers({ "name-like": [], "couple-like": [], funny: [] });
      setState("error");
      return;
    }
    setError("");
    setCopied("");
    setState("working");
    // The job key the measurement contract wants: the input, kept in memory
    // only, so the same names pressed again report "retry" and other names
    // report "another". Never sent to the server.
    jobBegin(liveFilled.map((v) => v.trim().toLowerCase()).join("|") + `|${style}`);
    setProgress(8);
    if (timer.current) clearInterval(timer.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timer.current = setInterval(() => {
      setProgress((p) => {
        if (p >= 92) return p;
        return p + Math.max(3, Math.round((100 - p) * 0.18));
      });
    }, 90);
    const normalized = liveFilled.map(normalizeName);
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      if (timer.current) {
        clearInterval(timer.current);
        timer.current = null;
      }
      setProgress(100);
      const { candidates, layers: nextLayers } = blendCandidates(normalized, style);
      if (candidates.length === 0) {
        setError(t.emptyResult);
        setTotal(0);
        setLayers({ "name-like": [], "couple-like": [], funny: [] });
        setState("error");
        jobFail("empty_result");
        return;
      }
      setLayers(nextLayers);
      setTotal(candidates.length);
      setExpandedLayers({});
      setRunSeq((s) => s + 1);
      setState("result");
      jobEnd(candidates.length);
    }, 900);
  };

  useEffect(() => {
    if (runSeq === 0 || total === 0) return;
    resultCount.current += 1;
    track("tool_result", {
      tool: "group_blend_names",
      attempt_id: `${attemptId()}-${pressCount.current}-${resultCount.current}`,
      count: total,
      style,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runSeq]);

  const setOne = (i: number, value: string) => {
    jobAction("adjust");
    const nextNames = names.map(
      (n, k) => (k === i ? value : (document.getElementById(`group-name-${k}`) as HTMLInputElement | null)?.value ?? n),
    );
    setNames(nextNames);
    const hasInvalid = nextNames.some((n) => {
      const trimmed = n.trim();
      return trimmed.length > 0 && /[^\p{L}\p{M}]/u.test(trimmed);
    });
    if (hasInvalid) {
      setError(t.fieldErrorLetters);
      setState("error");
      return;
    }
    setError("");
    setState((s) => (s === "arrival" || s === "result" || s === "error" ? "ready" : s));
  };

  const addName = () => {
    if (names.length >= maxNames) return;
    jobAction("adjust");
    const next = [...names, ""];
    pendingFocusIndexRef.current = next.length - 1;
    applyNames(next);
    setState("ready");
  };

  const removeName = (i: number) => {
    if (names.length <= 2) return;
    jobAction("adjust");
    const next = names.filter((_, k) => k !== i);
    applyNames(next);
    setState("ready");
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
      `${t.groupDownloadPrefix} ${filled.map(normalizeName).filter(Boolean).join(" + ")}`,
      ...words,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "group-names.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    // export itself is the kit's (the pressed control carries
    // data-shipsite-export); the job only says what the visitor did next.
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
    applyNames(names.map(() => ""));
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
      ? t.groupWorking
      : !ready
        ? t.groupNotReady
        : state === "result"
          ? t.groupAgain
          : t.groupReady;

  const hasResult = total > 0;

  return (
    <div
      className="sheet sheet--group"
      id={toolId}
      data-capability={capability}
      data-operation="blend"
      data-tool-id={toolId}
      data-state={state}
    >
      <div className="name-inputs">
        <div className="name-field">
          <label htmlFor="group-name-0">{t.groupFieldLabel.replace("{n}", "1")}</label>
          <input
            id="group-name-0"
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
          <label htmlFor="group-name-1">{t.groupFieldLabel.replace("{n}", "2")}</label>
          <input
            id="group-name-1"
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

      {names.slice(2).map((_, k) => {
        const i = k + 2;
        return (
          <div className="name-field name-field--extra" key={i}>
            <label htmlFor={`group-name-${i}`}>
              {t.groupFieldLabel.replace("{n}", String(i + 1))}
            </label>
            <div className="name-field-row">
              <input
                id={`group-name-${i}`}
                name={`name-more-${i + 1}`}
                data-tool-input={`name-more-${i + 1}`}
                type="text"
                placeholder={t.fieldMorePlaceholder}
                autoComplete="off"
                spellCheck={false}
                maxLength={24}
                defaultValue={names[i]}
                onChange={(e) => setOne(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") run();
                }}
              />
              <button
                type="button"
                className="remove-name"
                aria-label={t.groupRemoveName.replace("{n}", String(i + 1))}
                onClick={() => removeName(i)}
              >
                ×
              </button>
            </div>
          </div>
        );
      })}

      {names.length < maxNames ? (
        <button type="button" className="add-name" onClick={addName} data-tool-input="add-name">
          + {t.groupAddName}
        </button>
      ) : null}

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
        onClick={run}
      >
        {primaryLabel}
      </button>

      <details
        className="options"
        open={optionsOpen}
        onToggle={(e) => setOptionsOpen((e.currentTarget as HTMLDetailsElement).open)}
      >
        <summary className="options-summary">{t.moreOptions}</summary>
        <div className="options-body">
          <label className="options-label" htmlFor="group-style">{t.styleLabel}</label>
          <select
            id="group-style"
            className="select"
            data-tool-input="style"
            value={style}
            onChange={(e) => setStyle(e.target.value as ResultStyle)}
          >
            {RESULT_STYLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <p className="field-hint">{t.styleHint}</p>
        </div>
      </details>

      <p className="tool-privacy">{t.groupPrivacyLine}</p>

      {state === "working" && (
        <>
          <div
            className="progress-wrap"
            role="progressbar"
            aria-label={t.groupProgressLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <p className="working-line">
            {formatMessage(t.groupWorkingLine, {
              a: normalizeName(filled[0]) || "…",
              b: normalizeName(filled[1]) || "…",
            })}
          </p>
        </>
      )}

      {hasResult && (
        <div className="result-arrival" data-tool-output="true">
          <p className="result-count">{formatMessage(t.groupResultCount, { count: total })}</p>
          <div className="layers">
            {LAYER_ORDER.map((key) => {
              const rows = layers[key];
              if (rows.length === 0) return null;
              const isExpanded = Boolean(expandedLayers[key]);
              const visibleRows = isExpanded ? rows : rows.slice(0, 8);
              return (
                <section className="layer" key={key} aria-labelledby={`group-layer-${key}`}>
                  <h3 className="layer-title" id={`group-layer-${key}`}>
                    {t[`layer_${key.replace("-", "_")}` as "layer_name_like"]}
                  </h3>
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
            <button type="button" className="tool-secondary" onClick={downloadList} data-shipsite-export="txt">
              {t.groupDownloadList}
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
