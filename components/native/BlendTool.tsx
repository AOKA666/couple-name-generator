"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { blendNames, checkNames, normalizeName, pronunciation, type Blend } from "@/lib/naming";
import type { UiStrings } from "@/lib/ui-strings";

export type BlendLayer = { key: "name" | "couple" | "funny"; title: string; note: string; items: Blend[] };

type Props = {
  t: UiStrings;
  /** The preset the page's tool is for: the couple blender, the wedding one or the nickname one. */
  preset?: "couple" | "fandom" | "friends" | "wedding";
  /** The tool frame's id, so the page's closing action can link back to it. */
  toolId?: string;
};

const LAYER_KEYS: Array<BlendLayer["key"]> = ["name", "couple", "funny"];

/** Split the ranked blends into the three layers the answer is read in. Every
 * blend lands in exactly one layer, and no layer is left empty when there are
 * enough names to fill it. */
export function layerize(blends: Blend[], t: UiStrings): BlendLayer[] {
  const buckets: Record<BlendLayer["key"], Blend[]> = { name: [], couple: [], funny: [] };
  for (const b of blends) {
    const word = b.word.toLowerCase();
    const len = [...word].length;
    const headLen = [...b.parts[0]].length;
    const tailLen = [...b.parts[1]].length;
    const doubled = /(.)\1/i.test(word);
    // A short tail is a stub ("Ben"+"en" -> "Bennen") unless the head is a
    // whole syllable and the result still reads like a given name
    // ("Mari"+"el" -> "Mariel"), which is a name, not a joke.
    const stub = tailLen <= 2 && headLen <= 3;
    if (doubled || stub || len <= 4) buckets.funny.push(b);
    else if (len >= 5 && len <= 8 && headLen >= 2) buckets.name.push(b);
    else buckets.couple.push(b);
  }
  // Rebalance: every layer shows while there are names to show, and the
  // strongest blends sit in the first layer.
  for (const key of LAYER_KEYS) {
    while (buckets[key].length < 2 && blends.length >= 3) {
      const donor = LAYER_KEYS.filter((k) => k !== key).sort((x, y) => buckets[y].length - buckets[x].length)[0];
      const moved = buckets[donor].pop();
      if (!moved) break;
      buckets[key].push(moved);
    }
  }
  for (const key of LAYER_KEYS) {
    buckets[key].sort((x, y) => y.score - x.score);
    buckets[key] = buckets[key].slice(0, 4);
  }
  const title: Record<BlendLayer["key"], string> = { name: t.layerName, couple: t.layerCouple, funny: t.layerFunny };
  const note: Record<BlendLayer["key"], string> = { name: t.layerNameNote, couple: t.layerCoupleNote, funny: t.layerFunnyNote };
  return LAYER_KEYS.map((key) => ({ key, title: title[key], note: note[key], items: buckets[key] })).filter((l) => l.items.length > 0);
}

function drawShareCard(word: string, names: string): Promise<Blob | null> {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) return resolve(null);
    ctx.fillStyle = "#B01E5B";
    ctx.fillRect(0, 0, 1200, 630);
    ctx.fillStyle = "#FFF8F6";
    ctx.font = "600 26px Georgia, serif";
    ctx.fillText("COUPLE NAME GENERATOR", 80, 110);
    ctx.font = "700 116px Georgia, serif";
    ctx.fillText(word, 80, 330);
    ctx.font = "400 34px Georgia, serif";
    ctx.fillText(names, 80, 410);
    ctx.fillStyle = "rgba(255,248,246,0.78)";
    ctx.font = "400 26px Georgia, serif";
    ctx.fillText("couplenamegenerator.online", 80, 545);
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export function BlendTool({ t, preset = "couple", toolId = "blender" }: Props) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [state, setState] = useState<"idle" | "working" | "success" | "error">("idle");
  /** The message a failed press explained: a validation error, or the engine's. */
  const [failure, setFailure] = useState<"validation" | "engine" | null>(null);
  const [progress, setProgress] = useState(0);
  const [layers, setLayers] = useState<BlendLayer[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const firstRef = useRef<HTMLInputElement>(null);
  const secondRef = useRef<HTMLInputElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const a = params.get("a") ?? "";
    const b = params.get("b") ?? "";
    if (a) setFirst(a);
    if (b) setSecond(b);
    return () => timers.current.forEach((id) => window.clearTimeout(id));
  }, []);

  const check = checkNames(first, second);
  const bothTyped = first.trim().length > 0 && second.trim().length > 0;
  const ready = bothTyped && check.ok;
  const firstError = first.trim() && !check.ok && check.error === "letters" ? t.errorLetters : first.trim() && !check.ok && check.error === "short" ? t.errorShort : null;
  const secondError = second.trim() && !check.ok && check.error === "letters" ? t.errorLetters : second.trim() && !check.ok && check.error === "short" ? t.errorShort : null;
  const sameError = check.ok === false && check.error === "same" ? t.errorSame : null;
  const validationMessage = !bothTyped
    ? t.errorShort
    : check.error === "same"
      ? t.errorSame
      : check.error === "letters"
        ? t.errorLetters
        : t.errorShort;

  const run = useCallback(() => {
    if (!bothTyped) {
      setFailure("validation");
      setState("error");
      if (!first.trim()) firstRef.current?.focus();
      else secondRef.current?.focus();
      return;
    }
    if (!check.ok) {
      setFailure("validation");
      setState("error");
      if (check.error === "same") secondRef.current?.focus();
      else if (check.error === "letters") {
        if (/[^a-z]/i.test(first)) firstRef.current?.focus();
        else secondRef.current?.focus();
      } else {
        if (first.trim().length < 2) firstRef.current?.focus();
        else secondRef.current?.focus();
      }
      return;
    }
    setFailure(null);
    setState("working");
    setProgress(12);
    setCopied(null);
    setShareNote(null);
    const tick = window.setInterval(() => setProgress((p) => (p >= 88 ? p : p + 9)), 90);
    const done = window.setTimeout(() => {
      window.clearInterval(tick);
      try {
        const blends = blendNames([first, second], preset, 30);
        if (!blends.length) throw new Error("no blends");
        setLayers(layerize(blends, t));
        setProgress(100);
        setState("success");
      } catch {
        setFailure("engine");
        setState("error");
      }
    }, 420);
    timers.current.push(done);
  }, [bothTyped, check, first, second, preset, t]);

  const copyText = useCallback(async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(key);
    window.setTimeout(() => setCopied((c) => (c === key ? null : c)), 1800);
  }, []);

  const allWords = layers.flatMap((l) => l.items.map((b) => b.word));

  const share = useCallback(async () => {
    const word = allWords[0] ?? normalizeName(first) + normalizeName(second);
    const blob = await drawShareCard(word, `${normalizeName(first)} & ${normalizeName(second)}`);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${word.toLowerCase()}-share-card.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, [allWords, first, second]);

  const shareLink = useCallback(() => {
    const url = new URL(window.location.href);
    url.search = "";
    url.searchParams.set("a", normalizeName(first));
    url.searchParams.set("b", normalizeName(second));
    void copyText(url.toString(), "__link__");
    setShareNote(t.shareCopied);
  }, [copyText, first, second, t.shareCopied]);

  const swap = useCallback(() => {
    setFirst(second);
    setSecond(first);
    setLayers([]);
    setState("idle");
  }, [first, second]);

  const example = useCallback(() => {
    setFirst("Ben");
    setSecond("Jennifer");
    setState("working");
    setProgress(20);
    window.setTimeout(() => {
      const blends = blendNames(["Ben", "Jennifer"], preset, 30);
      setLayers(layerize(blends, t));
      setProgress(100);
      setState("success");
    }, 420);
  }, [preset, t]);

  return (
    <div className="blend-tool" data-capability="couple-name-blend" data-operation="tool-spec" data-state={state} id={toolId}>
      <div className="blend-top">
        <div className="blend-field">
          <label htmlFor="blend-first">{t.firstLabel}</label>
          <input
            id="blend-first"
            ref={firstRef}
            className="blend-input"
            data-tool-input="firstname"
            name="firstname"
            type="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={40}
            placeholder={t.firstPlaceholder}
            value={first}
            aria-invalid={firstError ? true : undefined}
            aria-describedby={firstError ? "blend-first-error" : undefined}
            onChange={(e) => {
              setFirst(e.target.value);
              setState((s) => (s === "success" ? "idle" : s));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (bothTyped) run();
                else secondRef.current?.focus();
              }
            }}
          />
          {firstError ? (
            <p className="field-error" id="blend-first-error" data-field-error="firstname">
              {firstError}
            </p>
          ) : null}
        </div>
        <button type="button" className="swap-btn" onClick={swap} aria-label={t.swap} title={t.swap}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 8h13l-3-3M20 16H7l3 3" />
          </svg>
        </button>
        <div className="blend-field">
          <label htmlFor="blend-second">{t.secondLabel}</label>
          <input
            id="blend-second"
            ref={secondRef}
            className="blend-input"
            data-tool-input="secondname"
            name="secondname"
            type="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={40}
            placeholder={t.secondPlaceholder}
            value={second}
            aria-invalid={secondError || sameError ? true : undefined}
            aria-describedby={secondError || sameError ? "blend-second-error" : undefined}
            onChange={(e) => {
              setSecond(e.target.value);
              setState((s) => (s === "success" ? "idle" : s));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                run();
              }
            }}
          />
          {secondError || sameError ? (
            <p className="field-error" id="blend-second-error" data-field-error="secondname">
              {secondError ?? sameError}
            </p>
          ) : null}
        </div>
      </div>

      <div className="blend-actions">
        <button
          type="button"
          className="ss-primary primary"
          data-shipsite-primary="couple-name-blend"
          data-jtbd-action="couple-name-blend"
          aria-busy={state === "working" ? "true" : undefined}
          onClick={run}
        >
          {state === "working" ? t.primaryWorking : t.primaryReady}
        </button>
        <button type="button" className="example-btn" data-shipsite-example="true" onClick={example}>
          {t.exampleTry}
        </button>
        <p className="example-credit" data-shipsite-example-credit="true">
          {t.exampleCredit}
        </p>
      </div>
      {state !== "working" ? (
        <p className="tool-privacy">{t.privacyLine}</p>
      ) : (
        <div className="working-box" role="status" aria-live="polite">
          <div className="progress-wrap" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label={t.workingLine}>
            <div className="progress-fill" style={{ inlineSize: `${progress}%` }} />
          </div>
          <p>{t.workingLine}</p>
        </div>
      )}

      {state === "error" ? (
        <div className="tool-error" role="alert" data-tool-error>
          <p>{failure === "validation" ? validationMessage : t.errorEngine}</p>
          <button type="button" className="linklike" onClick={run}>
            {t.retry}
          </button>
        </div>
      ) : null}

      <div className="blend-result" data-tool-output data-state={state} aria-live="polite">
        {state === "success" && layers.length ? (
          <>
            <h2 className="sr-only">{t.resultsTitle}</h2>
            {layers.map((layer) => (
              <section className="layer" key={layer.key} data-layer={layer.key}>
                <div className="layer-head">
                  <h3>{layer.title}</h3>
                  <span>{layer.note}</span>
                </div>
                <ul className="blend-list">
                  {layer.items.map((b) => (
                    <li className="blend-row" key={b.word} data-blend-word={b.word}>
                      <div>
                        <span className="blend-word">
                          <span>{b.parts[0]}</span>
                          <span className="seam" aria-hidden="true">
                            <i />
                            <i />
                            <i />
                          </span>
                          <span>{b.parts[1]}</span>
                        </span>
                        <span className="blend-meta">
                          {b.why} · <span className="say">{pronunciation(b.word)}</span>
                        </span>
                      </div>
                      <button type="button" className="copy-btn" data-copied={copied === b.word ? "" : undefined} aria-label={t.copyLabel.replace("{name}", b.word)} onClick={() => void copyText(b.word, b.word)}>
                        {copied === b.word ? t.copied : t.copy}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <div className="result-actions">
              <button type="button" className="copy-btn" onClick={() => void copyText(allWords.join(", "), "__all__")}>
                {copied === "__all__" ? t.copiedAll : t.copyAll}
              </button>
              <button type="button" className="copy-btn" onClick={() => void share()}>
                {t.shareCard}
              </button>
              <button type="button" className="copy-btn" onClick={shareLink}>
                {shareNote ?? t.shareLink}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
