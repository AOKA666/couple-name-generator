"use client";

import { useEffect, useRef, useState } from "react";
import { checkNames, normalizeName } from "@/lib/naming";
import { shipCandidates, type ShipCandidate } from "@/lib/ship-names";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { postEvent } from "@/lib/funnel";

const FAVORITES_KEY = "ship-name-favorites";

type ToolState = "arrival" | "ready" | "working" | "result";

function readFavorites(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === "string");
  } catch {
    return [];
  }
}

export default function ShipNameTool({ strings: t }: { strings: UiStrings }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [state, setState] = useState<ToolState>("arrival");
  const [progress, setProgress] = useState(0);
  const [candidates, setCandidates] = useState<ShipCandidate[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // The inputs are uncontrolled so text typed before hydration survives; read
  // it back on mount, exactly as the home blend tool does.
  useEffect(() => {
    const one = (document.getElementById("ship-name-a") as HTMLInputElement | null)?.value ?? "";
    const two = (document.getElementById("ship-name-b") as HTMLInputElement | null)?.value ?? "";
    if (one.trim() || two.trim()) {
      setA(one);
      setB(two);
      setState((s) => (s === "arrival" ? "ready" : s));
    }
    setFavorites(readFavorites());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setOne = (which: "a" | "b", value: string) => {
    if (which === "a") setA(value);
    else setB(value);
    setState((s) => (s === "arrival" || s === "result" ? "ready" : s));
  };

  const applyNames = (one: string, two: string) => {
    setA(one);
    setB(two);
    const elA = document.getElementById("ship-name-a") as HTMLInputElement | null;
    const elB = document.getElementById("ship-name-b") as HTMLInputElement | null;
    if (elA) elA.value = one;
    if (elB) elB.value = two;
  };

  const filled = [a, b].filter((n) => n.trim().length > 0);
  const ready = filled.length >= 2;

  const run = () => {
    const liveA = (document.getElementById("ship-name-a") as HTMLInputElement | null)?.value ?? a;
    const liveB = (document.getElementById("ship-name-b") as HTMLInputElement | null)?.value ?? b;
    const liveFilled = [liveA, liveB].filter((n) => n.trim().length > 0);
    if (liveFilled.length < 2) {
      document.getElementById(liveA.trim() ? "ship-name-b" : "ship-name-a")?.focus();
      return;
    }
    const verdict = checkNames(liveFilled[0], liveFilled[1], []);
    if (!verdict || verdict.ok === false) {
      setError(
        !verdict
          ? t.fieldErrorLetters
          : verdict.error === "letters"
            ? t.fieldErrorLetters
            : verdict.error === "short"
              ? t.fieldErrorShort
              : t.fieldErrorSame,
      );
      setCandidates([]);
      setState("result");
      return;
    }
    setError("");
    setCopied("");
    setState("working");
    postEvent("tool_start", { lane: "browser" });
    setProgress(10);
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => {
      setProgress((p) => (p >= 92 ? p : p + Math.max(4, Math.round((100 - p) * 0.2))));
    }, 90);
    setTimeout(() => {
      if (timer.current) clearInterval(timer.current);
      setProgress(100);
      const list = shipCandidates(liveFilled[0], liveFilled[1]);
      if (list.length === 0) {
        setError(t.emptyResult);
        setCandidates([]);
        setState("ready");
        return;
      }
      setCandidates(list);
      setState("result");
      postEvent("result", { count: list.length });
    }, 900);
  };

  const useExample = () => {
    applyNames("Olivia", "Liam");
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

  const toggleFavorite = (word: string) => {
    setFavorites((current) => {
      const next = current.includes(word) ? current.filter((w) => w !== word) : [...current, word];
      try {
        window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // A device that blocks local storage still keeps the list for this visit.
      }
      return next;
    });
  };

  const downloadFavorites = () => {
    const lines = ["Ship name favorites", ...favorites];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ship-name-favorites.txt";
    link.click();
    URL.revokeObjectURL(url);
  };

  const startOver = () => {
    applyNames("", "");
    setCandidates([]);
    setState("arrival");
    setProgress(0);
    setError("");
  };

  const primaryLabel =
    state === "working"
      ? t.shipPrimaryWorking
      : !ready
        ? t.shipPrimaryNotReady
        : state === "result"
          ? t.shipPrimaryAgain
          : t.shipPrimaryReady;

  return (
    <div className="sheet" id="ship-tool" data-capability="ship-names" data-operation="ship" data-state={state}>
      <div className="name-inputs">
        <div className="name-field">
          <label htmlFor="ship-name-a">{t.shipALabel}</label>
          <input
            id="ship-name-a"
            name="name-one"
            data-tool-input="name-one"
            type="text"
            placeholder={t.shipALabelPh}
            autoComplete="off"
            spellCheck={false}
            maxLength={24}
            defaultValue={a}
            onChange={(e) => setOne("a", e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") run();
            }}
          />
        </div>
        <div className="name-field">
          <label htmlFor="ship-name-b">{t.shipBLabel}</label>
          <input
            id="ship-name-b"
            name="name-two"
            data-tool-input="name-two"
            type="text"
            placeholder={t.shipBLabelPh}
            autoComplete="off"
            spellCheck={false}
            maxLength={24}
            defaultValue={b}
            onChange={(e) => setOne("b", e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") run();
            }}
          />
        </div>
      </div>
      <p className="field-hint" role={error ? "alert" : undefined}>
        {error || t.shipAsideLine}
      </p>
      <button
        type="button"
        className="go-button"
        data-operation="ship"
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
          {t.shipExampleTry}
        </button>
        <span className="example-credit" data-shipsite-example-credit="true">
          {t.shipExampleNote}
        </span>
      </div>
      <p className="tool-privacy">{t.privacyLine}</p>

      <div
        className="progress-wrap"
        role="progressbar"
        aria-label={t.shipProgressLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <div className="progress-fill" style={{ width: `${progress}%` }} />
      </div>
      <p className="working-line">
        {formatMessage(t.shipWorkingLine, {
          a: normalizeName(filled[0]) || "…",
          b: normalizeName(filled[1]) || "…",
        })}
      </p>

      {error && candidates.length === 0 && (
        <div className="result-arrival" data-tool-output="true">
          <p className="status-line" role="alert" data-tool-error="true">
            {error}
          </p>
        </div>
      )}

      {candidates.length > 0 && (
        <div className="result-arrival" data-tool-output="true">
          <p className="field-hint">{formatMessage(t.shipCountLabel, { count: candidates.length })}</p>
          <div className="name-list">
            {candidates.map((c) => (
              <div className="name-row" key={c.id}>
                <div>
                  <span className="word">{c.word}</span>
                  <p className="field-hint">{c.why}</p>
                </div>
                <div className="row-tools">
                  <button
                    type="button"
                    className="star"
                    aria-pressed={favorites.includes(c.word)}
                    aria-label={
                      favorites.includes(c.word)
                        ? formatMessage(t.saved, { name: c.word })
                        : formatMessage(t.save, { name: c.word })
                    }
                    onClick={() => toggleFavorite(c.word)}
                  >
                    ★
                  </button>
                  <button
                    type="button"
                    className="copy-button"
                    aria-label={formatMessage(t.copy, { name: c.word })}
                    onClick={() => copyOne(c.word)}
                  >
                    {copied === c.word ? "✓" : "⧉"}
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="info-card">
            <h3>{t.shipFavoritesTitle}</h3>
            {favorites.length === 0 ? (
              <p>{t.shipFavoritesEmpty}</p>
            ) : (
              <ul>
                {favorites.map((word) => (
                  <li key={word}>
                    <strong>{word}</strong>
                  </li>
                ))}
              </ul>
            )}
            <div className="result-actions">
              <button type="button" className="tool-secondary" onClick={downloadFavorites}>
                {t.shipDownloadFavorites}
              </button>
            </div>
          </div>
          <div className="result-actions">
            <button type="button" className="tool-secondary" onClick={startOver}>
              {t.startOver}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
