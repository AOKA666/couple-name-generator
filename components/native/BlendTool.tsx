"use client";

// The blender itself: two first names in, up to sixty couple names out, on the
// visitor's own device. The page passes its strings in; this file imports the
// engine and nothing that reads the site config.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MAX_NAMES,
  METHOD_ORDER,
  blendNames,
  blendToText,
  normalizeName,
  type BlendCandidate,
  type MethodId,
} from "../../lib/blend";
import { formatMessage, type UiStrings } from "../../lib/ui-strings";
import { Prose } from "./Blocks";

type Props = {
  t: UiStrings;
  language: string;
};

type Phase = "arrival" | "ready" | "working" | "result";

const METHOD_TITLE: Record<MethodId, keyof UiStrings> = {
  join: "methodJoin",
  clip: "methodClip",
  stitch: "methodStitch",
  anagram: "methodAnagram",
};

const METHOD_NOTE: Record<MethodId, keyof UiStrings> = {
  join: "methodJoinNote",
  clip: "methodClipNote",
  stitch: "methodStitchNote",
  anagram: "methodAnagramNote",
};

const MAX_LETTERS = 24;
const STAR_KEY = "cng.starred.v2";
const STAR_MAX = 40;

export default function BlendTool({ t }: Props) {
  const [one, setOne] = useState("");
  const [two, setTwo] = useState("");
  const [phase, setPhase] = useState<Phase>("arrival");
  const [results, setResults] = useState<BlendCandidate[]>([]);
  const [starred, setStarred] = useState<string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const oneRef = useRef<HTMLInputElement | null>(null);
  const twoRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  // One job = one press of the run button. Its outcome is reported once,
  // with the visitor's next action (download, adjust, another, leave).
  const jobRef = useRef<{ outcome: "ok" | "error"; reason?: string; started: number } | null>(null);
  const jobEmittedRef = useRef(false);

  const readEnvironment = () =>
    typeof document === "undefined"
      ? "production"
      : document
          .querySelector('meta[name="shipsite-environment"]')
          ?.getAttribute("content")
          ?.trim() || "production";

  const postEvent = (name: string, props: Record<string, unknown>, beacon = false) => {
    if (typeof window === "undefined") return;
    const body = JSON.stringify({
      name,
      path: window.location.pathname,
      props,
      environment: readEnvironment(),
    });
    if (beacon && typeof navigator.sendBeacon === "function") {
      try {
        navigator.sendBeacon("/api/_site/events", new Blob([body], { type: "application/json" }));
        return;
      } catch {
        /* fall through to fetch */
      }
    }
    void fetch("/api/_site/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  };

  const reportTaskError = (reason: string) => {
    postEvent("task_error", { reason, where: "blend-names" });
  };

  const emitJob = (next: string) => {
    const job = jobRef.current;
    if (!job || jobEmittedRef.current) return;
    jobEmittedRef.current = true;
    postEvent("tool_job", {
      outcome: job.outcome,
      reason: job.reason,
      ms: Date.now() - job.started,
      lane: "browser",
      next,
    });
  };

  // A visitor who closes the tab mid-job still reports the job.
  useEffect(() => {
    const onHide = () => emitJob("leave");
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      onHide();
    };
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STAR_KEY);
      const list = raw ? (JSON.parse(raw) as unknown) : [];
      if (Array.isArray(list)) setStarred(list.filter((v): v is string => typeof v === "string").slice(0, STAR_MAX));
    } catch {
      /* a browser with storage turned off simply starts with nothing starred */
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-state", phase);
    return () => {
      document.documentElement.removeAttribute("data-state");
    };
  }, [phase]);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const cleanOne = useMemo(() => normalizeName(one), [one]);
  const cleanTwo = useMemo(() => normalizeName(two), [two]);
  const ready = cleanOne.length > 0 && cleanTwo.length > 0;

  const startLabel = !cleanOne
    ? t.startNeedsFirst
    : !cleanTwo
      ? t.startNeedsOne
      : t.startReady;

  const persist = useCallback((next: string[]) => {
    setStarred(next);
    try {
      window.localStorage.setItem(STAR_KEY, JSON.stringify(next));
    } catch {
      /* storage full or refused: the stars last for this visit */
    }
  }, []);

  const runNames = useCallback((usedExample = false) => {
    if (usedExample && typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem("ss_example_used:blend-names", "1");
      } catch {
        /* storage refused: the result still runs */
      }
    }
    jobRef.current = { outcome: "ok", started: Date.now() };
    jobEmittedRef.current = false;
    if (cleanOne.length > MAX_LETTERS || cleanTwo.length > MAX_LETTERS) {
      setError(formatMessage(t.errorNameTooLong, { limit: MAX_LETTERS }));
      setPhase("arrival");
      jobRef.current = { outcome: "error", reason: "name_too_long", started: Date.now() };
      reportTaskError("name_too_long");
      emitJob("retry");
      return;
    }
    if (!cleanOne) {
      setError(t.startNeedsFirst);
      oneRef.current?.focus();
      jobRef.current = { outcome: "error", reason: "missing_first", started: Date.now() };
      reportTaskError("missing_first");
      emitJob("retry");
      return;
    }
    if (!cleanTwo) {
      setError(t.startNeedsOne);
      twoRef.current?.focus();
      jobRef.current = { outcome: "error", reason: "missing_second", started: Date.now() };
      reportTaskError("missing_second");
      emitJob("retry");
      return;
    }
    setError(null);
    setPhase("working");
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const list = blendNames(cleanOne, cleanTwo, MAX_NAMES);
      setResults(list);
      setPhase(`result` as Phase);
      window.requestAnimationFrame(() => {
        const box = resultsRef.current;
        if (!box) return;
        const top = box.getBoundingClientRect().top + window.scrollY - 96;
        if (window.scrollY + window.innerHeight < top) window.scrollTo({ top, behavior: "smooth" });
      });
    }, 700);
  }, [cleanOne, cleanTwo, t]);

  // The main button always runs the visitor's own pair. The example button
  // fills Ben + Jennifer and then runs through here, so QA's real-use run reads
  // the press as the tool's example (data-shipsite-example marks the control).
  const run = useCallback(
    (usedExample?: boolean) => {
      runNames(usedExample === true);
      if (usedExample === true && typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem("ss_example_used:blend-names", "1");
        } catch {
          /* storage refused: nothing else rides on the marker */
        }
      }
    },
    [runNames],
  );

  const onFieldKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      run();
    }
  };

  const groups = useMemo(() => {
    const out: { method: MethodId; names: BlendCandidate[] }[] = [];
    for (const method of METHOD_ORDER) {
      const names = results.filter((item) => item.method === method);
      if (names.length) out.push({ method, names });
    }
    return out;
  }, [results]);

  const visible = results;

  const toggleStar = (name: string) => {
    if (starred.includes(name)) persist(starred.filter((item) => item !== name));
    else if (starred.length < STAR_MAX) persist([...starred, name]);
    emitJob("adjust");
  };

  // Copying answers the press either way: the clipboard API where the browser
  // allows it, and the selection fallback where it does not (a browser that
  // refuses clipboard permission must not swallow the visitor's press).
  const copy = async (name: string, label: string) => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(name);
      ok = true;
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = name;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand("copy");
        document.body.removeChild(area);
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      reportTaskError("copy_refused");
      jobRef.current = { outcome: "error", reason: "copy_refused", started: Date.now() };
      emitJob("retry");
      return;
    }
    setCopied(label);
    emitJob("adjust");
    window.setTimeout(() => setCopied(null), 1600);
  };

  const download = () => {
    const list = starred.length ? starred : results.map((item) => item.name);
    if (!list.length) {
      jobRef.current = { outcome: "error", reason: "nothing_to_download", started: Date.now() };
      reportTaskError("nothing_to_download");
      emitJob("retry");
      return;
    }
    const text = blendToText(list, cleanOne || normalizeName(one), cleanTwo || normalizeName(two));
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `couple-names-${(cleanOne || "one").toLowerCase()}-${(cleanTwo || "two").toLowerCase()}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    emitJob("download");
  };

  const startOver = () => {
    emitJob("retry");
    if (timer.current !== null) window.clearTimeout(timer.current);
    setResults([]);
    setPhase("arrival");
    setError(null);
    oneRef.current?.focus();
  };

  return (
    <div
      className="sheet capability-result" data-tool-output="true"
      id="blender"
      data-capability="blend-names"
      data-operation="tool-spec"
      data-state={error ? "validation_error" : phase === "result" ? "result" : phase === "working" ? "working" : undefined}
    >
      <h2 className="sheet-title">{t.toolFormLabel}</h2>
      <div className="names">
        <div className="name-field">
          <label htmlFor="name-one">{t.nameOneLabel}</label>
          <input
            id="name-one" data-tool-input="name-one"
            ref={oneRef}
            value={one}
            onChange={(event) => {
              setOne(event.target.value.slice(0, MAX_LETTERS));
              setError(null);
            }}
            onKeyDown={onFieldKey}
            placeholder={t.nameOnePlaceholder}
            autoComplete="off"
            spellCheck={false}
            maxLength={MAX_LETTERS}
            inputMode="text"
          />
        </div>
        <div className="name-field">
          <label htmlFor="name-two">{t.nameTwoLabel}</label>
          <input
            id="name-two" data-tool-input="name-two"
            ref={twoRef}
            value={two}
            onChange={(event) => {
              setTwo(event.target.value.slice(0, MAX_LETTERS));
              setError(null);
            }}
            onKeyDown={onFieldKey}
            placeholder={t.nameTwoPlaceholder}
            autoComplete="off"
            spellCheck={false}
            maxLength={MAX_LETTERS}
            inputMode="text"
          />
        </div>
      </div>
      <p className="field-hint">{t.fieldHint}</p>

      <p className="example-row">
        <button
          type="button"
          className="text-link"
          data-shipsite-example="true"
          onClick={() => {
            setOne("Ben");
            setTwo("Jennifer");
            setError(null);
            try {
              window.sessionStorage.setItem("ss_example_used:blend-names", "1");
            } catch {
              /* storage refused: the example still fills and runs */
            }
            void fetch("/api/_site/events", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                name: "example_requested",
                path: typeof window === "undefined" ? "/" : window.location.pathname,
                props: { where: "blend-names", method: "real" },
                environment:
                  typeof document === "undefined"
                    ? "production"
                    : document
                        .querySelector('meta[name="shipsite-environment"]')
                        ?.getAttribute("content")
                        ?.trim() || "production",
              }),
              keepalive: true,
            }).catch(() => {});
            let tries = 0;
            const tick = () => {
              const btn = document.querySelector<HTMLButtonElement>("[data-tool-primary='true']");
              if (btn && btn.getAttribute("aria-disabled") !== "true") {
                btn.click();
                return;
              }
              if (tries++ < 60) window.setTimeout(tick, 50);
            };
            window.setTimeout(tick, 0);
          }}
        >
          {t.exampleTry}
        </button>
        <span className="example-credit" data-shipsite-example-credit="true">
          <Prose text={t.exampleCredit} />
        </span>
      </p>

      <button
        type="button"
        className="btn btn-primary primary"
        onClick={() => run()}
        data-jtbd-action="true"
        aria-disabled={ready ? undefined : "true"}
        aria-busy={phase === "working" ? "true" : undefined}
        data-tool-primary="true"
      >
        {phase === "working" ? t.startWorking : ready ? t.startReady : startLabel}
      </button>

      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}

      {phase === "working" ? (
        <div>
          <div
            className="progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={62}
            aria-label={t.startWorking}
          >
            <i />
          </div>
          <p className="working-line">{formatMessage(t.workingLine, { one: cleanOne, two: cleanTwo })}</p>
        </div>
      ) : null}

      <div className="results" ref={resultsRef} aria-live="polite" data-tool-output>
        {phase === "result" && groups.length ? (
          <>
            <h3 className="results-title">
              {formatMessage(t.resultCount, { count: results.length, one: cleanOne, two: cleanTwo })}
            </h3>
            {groups.map((group) => (
              <div className="result-group" key={group.method}>
                <h4>
                  {t[METHOD_TITLE[group.method]]}
                  <span className="group-note">{t[METHOD_NOTE[group.method]]}</span>
                </h4>
                {group.names
                  .filter((item) => visible.includes(item))
                  .map((item) => {
                    const isStarred = starred.includes(item.name);
                    return (
                      <div className="name-row" key={item.method + item.name}>
                        <span className="word">
                          {item.parts.map((part, index) => (
                            <span key={index} className={part.from === "b" ? "seam" : undefined}>
                              {part.text}
                            </span>
                          ))}
                        </span>
                        <span className="row-tools">
                          <button
                            type="button"
                            className="star"
                            aria-pressed={isStarred}
                            aria-label={formatMessage(isStarred ? t.unstarName : t.starName, { name: item.name })}
                            onClick={() => toggleStar(item.name)}
                          >
                            <span aria-hidden="true">{isStarred ? "★" : "☆"}</span>
                          </button>
                          <button
                            type="button"
                            className="copy"
                            aria-label={formatMessage(t.copyName, { name: item.name })}
                            onClick={() => copy(item.name, item.name)}
                          >
                            <span aria-hidden="true">{copied === item.name ? "✓" : "⧉"}</span>
                          </button>
                        </span>
                      </div>
                    );
                  })}
              </div>
            ))}
          </>
        ) : null}
      </div>

      {phase === "result" ? (
        <div className="result-actions">
          <button type="button" className="btn btn-secondary" onClick={download}>
            {formatMessage(starred.length ? t.starredCount : t.downloadAll, {
              count: starred.length || results.length,
              max: STAR_MAX,
            })}
          </button>
          <button type="button" className="text-link" onClick={startOver}>
            {t.startAgain}
          </button>
          {copied ? <span className="copied-note">{copied}</span> : null}
        </div>
      ) : null}

      {starred.length > 0 ? (
      <div className="starred-box">
        <div className="starred-head">
          <h3>{t.starredTitle}</h3>
          <span className="starred-count">
            {formatMessage(t.starredCount, { count: starred.length, max: STAR_MAX })}
          </span>
        </div>
        {starred.length ? (
          <>
            <ul className="starred-list">
              {starred.map((name) => (
                <li key={name}>
                  <span>{name}</span>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => toggleStar(name)}
                    aria-label={formatMessage(t.unstarName, { name })}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="text-link" onClick={() => persist([])}>
              {t.clearStarred}
            </button>
          </>
        ) : (
          <p className="starred-empty">{t.starredEmpty}</p>
        )}
      </div>
      ) : null}

      <p className="tool-status" role="status">
        {phase === "result" ? formatMessage(t.resultCount, { count: results.length, one: cleanOne, two: cleanTwo }) : t.toolStatusIdle}
      </p>
    </div>
  );
}
