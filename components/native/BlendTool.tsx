"use client";

// The blend tool: two (or up to five) names in, 40–60 ranked blends out,
// laid over three labelled layers. Every card carries its technique, its
// syllable reading and an expandable "how this was made"; every result can
// be copied and saved (localStorage — saved names survive a reload); the
// top pick exports a PNG share card, and every name carries a link to
// check whether the handle is already taken. Everything runs in this tab:
// the names never leave the visitor's browser.
import { useEffect, useMemo, useRef, useState } from "react";

import {
  blendNames,
  checkNames,
  normalizeName,
  type Blend,
  type Layer,
  type Preset,
  type Technique,
} from "@/lib/naming";
import ResultOfferCard from "@/components/native/ResultOfferCard";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { newJobId, postEvent } from "@/lib/funnel";
import { reportExport } from "@/lib/site-analytics";
import { attemptId, track } from "@/lib/shipsite-events";

const PRESETS: Preset[] = ["couple", "fandom", "wedding", "nickname"];
const LAYERS: Layer[] = ["name-like", "couple-like", "funny"];
const LIMITS = [40, 50, 60];
const MAX_NAMES = 5;
const SAVED_KEY = "cng.saved.v1";

type ToolState = "arrival" | "ready" | "working" | "result";
type Bad = "" | "letters" | "short" | "same";

function presetString(t: UiStrings, preset: Preset): string {
  if (preset === "couple") return t.presetCouple;
  if (preset === "fandom") return t.presetFandom;
  if (preset === "wedding") return t.presetWedding;
  return t.presetNickname;
}

function layerString(t: UiStrings, layer: Layer): string {
  if (layer === "name-like") return t.layerNameLike;
  if (layer === "couple-like") return t.layerCoupleLike;
  return t.layerFunny;
}

function techString(t: UiStrings, tech: Technique): string {
  if (tech === "splice") return t.techSplice;
  if (tech === "overlap") return t.techOverlap;
  return t.techSound;
}

/** The name with the seam drawn where the two halves join. `prefix` carries
 * the hashtag marker on the wedding variant. */
function SeamedWord({ blend, prefix = "" }: { blend: Blend; prefix?: string }) {
  const [pre, suf] = blend.parts;
  if (pre && suf && (pre + suf).toLowerCase() === blend.word.toLowerCase()) {
    return (
      <span className="word">
        {prefix}
        {pre}
        <span className="seam" aria-hidden="true" />
        {suf}
      </span>
    );
  }
  return (
    <span className="word">
      {prefix}
      {blend.word}
    </span>
  );
}

function availabilityUrl(word: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(`instagram.com ${word.toLowerCase()}`)}`;
}

/** Draw and download a PNG share card for one blend, on the spot. */
function downloadShareCard(blend: Blend, pair: string, credit: string, aria: string, display?: string) {
  const word = display ?? blend.word;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#F7F8F5";
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.strokeStyle = "#A6253F";
  ctx.lineWidth = 6;
  ctx.strokeRect(44, 44, 992, 992);
  ctx.textAlign = "center";
  ctx.fillStyle = "#4C5A5F";
  ctx.font = "600 30px 'Hanken Grotesk', Arial, sans-serif";
  ctx.fillText(pair.toUpperCase().split("").join(" "), 540, 290);
  ctx.fillStyle = "#1E2A2E";
  ctx.font = "italic 700 124px Fraunces, Georgia, 'Times New Roman', serif";
  ctx.fillText(word, 540, 520);
  // The three-dash seam mark, drawn where the halves join.
  ctx.strokeStyle = "#A6253F";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  for (const offset of [-40, 0, 40]) {
    ctx.beginPath();
    ctx.moveTo(540 + offset - 12, 600);
    ctx.lineTo(540 + offset + 12, 574);
    ctx.stroke();
  }
  ctx.fillStyle = "#A6253F";
  ctx.font = "600 28px 'Hanken Grotesk', Arial, sans-serif";
  ctx.fillText(credit, 540, 946);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${word.toLowerCase().replace(/^#/, "")}-share-card.png`;
    link.setAttribute("aria-label", aria);
    link.click();
    URL.revokeObjectURL(url);
  }, "image/png");
  reportExport("png");
}

export default function BlendTool({
  strings: t,
  defaultPreset = "couple",
}: {
  strings: UiStrings;
  defaultPreset?: Preset;
}) {
  const [names, setNames] = useState<string[]>(["", ""]);
  const [preset, setPreset] = useState<Preset>(defaultPreset);
  // The wedding variant reads every result as a hashtag built from both names.
  const tagPrefix = preset === "wedding" ? "#" : "";
  const tagged = (b: Blend) => (tagPrefix ? `${tagPrefix}${b.word}` : b.word);
  const [state, setState] = useState<ToolState>("arrival");
  const [blends, setBlends] = useState<Blend[]>([]);
  const [limit, setLimit] = useState<number>(40);
  const [progress, setProgress] = useState<number>(0);
  const [copied, setCopied] = useState<string>("");
  const [savedList, setSavedList] = useState<string[]>([]);
  const [pair, setPair] = useState<string>("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  const job = useRef<string>("");
  const first = useRef<HTMLInputElement | null>(null);
  const lastRun = useRef<{ names: string[]; preset: Preset } | null>(null);

  // Favourites live in localStorage, so they survive a reload.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_KEY);
      if (raw) setSavedList(JSON.parse(raw) as string[]);
    } catch {
      /* a broken store is not a broken tool */
    }
    return () => {
      if (timer.current) clearTimeout(timer.current);
      if (ticker.current) clearInterval(ticker.current);
    };
  }, []);

  const savedSet = useMemo(() => new Set(savedList.map((w) => w.toLowerCase())), [savedList]);
  const persistSaved = (next: string[]) => {
    setSavedList(next);
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    } catch {
      /* private mode keeps the list for this session only */
    }
  };

  const live = names.filter((n) => normalizeName(n).length > 0);
  const ready = live.length >= 2;
  const bad: Bad = (() => {
    for (const raw of live) {
      if (/[0-9]/.test(raw) || /[^A-Za-z' -]/.test(raw)) return "letters";
      if (normalizeName(raw).length < 3) return "short";
    }
    const seen = new Set(live.map((n) => normalizeName(n).toLowerCase()));
    if (seen.size !== live.length) return "same";
    return "";
  })();
  const hintLine = !ready
    ? t.namesNote
    : bad === ""
      ? t.presetsHint
      : bad === "letters"
        ? t.fieldErrorLetters
        : bad === "short"
          ? t.fieldErrorShort
          : t.fieldErrorSame;

  const applyBlend = (source: string[], nextPreset: Preset, nextLimit: number) => {
    const out = blendNames(source, nextPreset, nextLimit);
    setBlends(out);
    setPair(formatMessage(t.shareCardPair, { a: source[0], b: source[1] }));
    return out;
  };

  const run = (source?: string[]) => {
    const values = (source ?? names).map(normalizeName).filter(Boolean);
    if (values.length < 2) {
      const index = names.findIndex((n) => normalizeName(n).length === 0);
      const target = index <= 0 ? first.current : (document.getElementById(`blend-name-${index}`) as HTMLInputElement | null);
      target?.focus();
      return;
    }
    const gate = checkNames(values[0], values[1], values.slice(2));
    if (!gate.ok) {
      setBlends([]);
      setState("result");
      return;
    }
    const retry = job.current !== "";
    job.current = job.current || newJobId();
    track("task_start", { capability: "blend-names", retry, attempt_id: attemptId() });
    setState("working");
    setProgress(0);
    const started = Date.now();
    if (ticker.current) clearInterval(ticker.current);
    ticker.current = setInterval(() => {
      setProgress(Math.min(88, (Date.now() - started) / 11));
    }, 60);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (ticker.current) clearInterval(ticker.current);
      setProgress(100);
      lastRun.current = { names: values, preset };
      applyBlend(values, preset, limit);
      setState("result");
      postEvent("result", { job_id: job.current, count: 0 });
      track("task_complete", { capability: "blend-names", attempt_id: attemptId() });
    }, 950);
  };

  const setName = (index: number, value: string) => {
    setNames((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const changePreset = (next: Preset) => {
    setPreset(next);
    // The preset tilts the ranking; if there is a result on screen, it follows.
    if (lastRun.current) {
      applyBlend(lastRun.current.names, next, limit);
      lastRun.current = { ...lastRun.current, preset: next };
    }
  };

  const changeLimit = (next: number) => {
    setLimit(next);
    if (lastRun.current) applyBlend(lastRun.current.names, preset, next);
  };

  const useExample = () => {
    const example = ["Ben", "Jennifer"];
    setNames(example);
    run(example);
  };

  const copyOne = (word: string) => {
    try {
      void navigator.clipboard.writeText(word);
    } catch {
      /* clipboard blocked: the word is right there to select */
    }
    setCopied(word);
    setTimeout(() => setCopied((c) => (c === word ? "" : c)), 1600);
  };

  const copyAll = () => {
    const text = blends
      .map((b) => `${tagged(b)} — ${b.reading} (${techString(t, b.technique)}, ${layerString(t, b.layer)})`)
      .join("\n");
    try {
      void navigator.clipboard.writeText(text);
    } catch {
      /* clipboard blocked */
    }
    setCopied("__all__");
    setTimeout(() => setCopied((c) => (c === "__all__" ? "" : c)), 1600);
  };

  const downloadList = () => {
    const source = lastRun.current?.names ?? ["couple", "names"];
    const text = blends.map((b) => tagged(b)).join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${source[0].toLowerCase()}-${source[1].toLowerCase()}-names.txt`;
    link.click();
    URL.revokeObjectURL(url);
    reportExport("txt");
  };

  const toggleSaved = (word: string) => {
    if (savedSet.has(word.toLowerCase())) {
      persistSaved(savedList.filter((w) => w.toLowerCase() !== word.toLowerCase()));
    } else {
      persistSaved([...savedList, word]);
    }
  };

  const startOver = () => {
    if (timer.current) clearTimeout(timer.current);
    if (ticker.current) clearInterval(ticker.current);
    setNames(["", ""]);
    setBlends([]);
    setPair("");
    setProgress(0);
    setState("arrival");
    job.current = "";
    lastRun.current = null;
    first.current?.focus();
  };

  const lead = blends[0];
  const rest = blends.slice(1);

  return (
    <div className="sheet" id="blend" data-capability="blend-names" data-operation="blend" data-state={state}>
      <div className="tool-heading">
        <h2>{t.blendTitle}</h2>
        <p>{t.blendSubtitle}</p>
      </div>

      {names.map((name, index) => (
        <div className="field" key={index}>
          <label htmlFor={`blend-name-${index}`}>
            {index === 0 ? t.fieldALabel : index === 1 ? t.fieldBLabel : t.fieldMoreLabel}
          </label>
          <div className="field-row">
            <input
              id={`blend-name-${index}`}
              data-tool-input="true"
              ref={index === 0 ? first : undefined}
              value={name}
              placeholder={index === 0 ? t.fieldAPlaceholder : index === 1 ? t.fieldBPlaceholder : t.fieldMorePlaceholder}
              autoComplete="off"
              onChange={(e) => setName(index, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && ready && state !== "working") run();
              }}
            />
            {index >= 2 && (
              <button
                type="button"
                className="field-remove"
                aria-label={formatMessage(t.removeName, { name })}
                onClick={() => setNames((prev) => prev.filter((_, i) => i !== index))}
              >
                ×
              </button>
            )}
          </div>
        </div>
      ))}
      {names.length < MAX_NAMES && (
        <button type="button" className="quiet-link add-name" onClick={() => setNames((prev) => [...prev, ""])}>
          + {t.addName}
        </button>
      )}

      <p className="field-hint" role={bad ? "alert" : undefined}>
        {hintLine}
      </p>

      <div className="preset-row" role="group" aria-label={t.presetsLabel}>
        <span>{t.presetsLabel}</span>
        {PRESETS.map((p) => (
          <button key={p} type="button" className="preset-chip" aria-pressed={preset === p} onClick={() => changePreset(p)}>
            {presetString(t, p)}
          </button>
        ))}
      </div>

      <div className="example-row">
        <button type="button" className="example-button" data-shipsite-example="true" onClick={useExample}>
          {t.exampleTry}
        </button>
        <span className="example-credit" data-shipsite-example-credit="true">
          {t.exampleCredit}
        </span>
      </div>

      <button
        type="button"
        className={`go-button${ready ? "" : " go-button--waiting"}`}
        data-tool-primary="true"
        aria-disabled={!ready}
        onClick={() => {
          if (state === "working") return;
          run();
        }}
      >
        {state === "working" ? t.primaryWorking : !ready ? t.primaryNotReady : blends.length > 0 ? t.primaryAgain : t.primaryReady}
      </button>
      <p className="tool-privacy">{t.privacyLine}</p>

      {state === "working" && (
        <>
          <div
            className="progress-wrap"
            role="progressbar"
            aria-label={t.progressLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
          >
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <p className="working-line">{formatMessage(t.workingLine, { a: live[0] ?? "", b: live[1] ?? "" })}</p>
        </>
      )}

      {state === "result" && blends.length === 0 && (
        <div className="result-arrival" data-tool-output="true">
          <p className="status-line" role="alert">
            {t.invalidResult}
          </p>
        </div>
      )}

      {blends.length > 0 && (
        <div className="result-arrival" data-tool-output="true">
          <div className="blends-head">
            <h3 className="result-title">{t.blendsTitle}</h3>
            <p className="result-pair">{formatMessage(t.blendsFor, { a: lastRun.current?.names[0] ?? "", b: lastRun.current?.names[1] ?? "" })}</p>
            <div className="blends-tools">
              <label className="count-select">
                <span>{t.countLabel}</span>
                <select value={limit} onChange={(e) => changeLimit(Number(e.target.value))} aria-label={t.countLabel}>
                  {LIMITS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="ghost-button" onClick={copyAll}>
                {copied === "__all__" ? t.copiedDone : t.copyAll}
              </button>
              <button type="button" className="ghost-button" onClick={downloadList}>
                {t.downloadList}
              </button>
              <button type="button" className="quiet-link" onClick={startOver}>
                {t.startOver}
              </button>
            </div>
          </div>

          {savedList.length > 0 && (
            <div className="saved-panel">
              <h4>{t.savedTitle}</h4>
              <ul className="saved-list">
                {savedList.map((w) => (
                  <li className="saved-item" key={w.toLowerCase()}>
                    <span className="saved-word">{w}</span>
                    <button type="button" className="chip-button" onClick={() => copyOne(w)}>
                      {copied === w ? t.copiedDone : t.copyAction}
                    </button>
                    <button
                      type="button"
                      className="fav-button"
                      aria-pressed="true"
                      aria-label={formatMessage(t.favRemove, { name: w })}
                      onClick={() => toggleSaved(w)}
                    >
                      ♥
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {lead && (
            <article className="lead-card">
              <div className="lead-tags">
                <span className="lead-tag">{t.leadTag}</span>
                <span className="layer-tag">{layerString(t, lead.layer)}</span>
                <span className="tech-tag">{techString(t, lead.technique)}</span>
              </div>
              <p className="lead-word">
                <SeamedWord blend={lead} prefix={tagPrefix} />
              </p>
              <p className="lead-reading">{lead.reading}</p>
              <p className="lead-why">{lead.why}</p>
              <div className="lead-actions">
                <button type="button" className="ghost-button" onClick={() => copyOne(tagged(lead))}>
                  {copied === tagged(lead) ? t.copiedDone : t.copyAction}
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  aria-pressed={savedSet.has(tagged(lead).toLowerCase())}
                  onClick={() => toggleSaved(tagged(lead))}
                >
                  {savedSet.has(tagged(lead).toLowerCase()) ? t.savedDone : t.saveAction}
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => downloadShareCard(lead, pair || formatMessage(t.shareCardPair, { a: "", b: "" }), t.shareCardCredit, formatMessage(t.shareCardOf, { name: tagged(lead) }), tagged(lead))}
                >
                  {t.shareCard}
                </button>
                <a className="avail-link" href={availabilityUrl(lead.word)} target="_blank" rel="noopener noreferrer">
                  {formatMessage(t.availabilityCheck, { name: lead.word })}
                </a>
              </div>
            </article>
          )}

          <div className="layer-grid">
            {LAYERS.map((layer) => {
              const items = rest.filter((b) => b.layer === layer);
              if (!items.length) return null;
              return (
                <section className="layer-panel" key={layer}>
                  <h4 className="layer-head">{layerString(t, layer)}</h4>
                  <ul className="layer-list">
                    {items.map((b) => (
                      <li className="blend-card" key={b.word}>
                        <div className="card-top">
                          <span className="card-word">
                            <SeamedWord blend={b} prefix={tagPrefix} />
                          </span>
                          <span className="tech-tag">{techString(t, b.technique)}</span>
                        </div>
                        <p className="card-reading">{b.reading}</p>
                        <div className="card-actions">
                          <button type="button" className="chip-button" onClick={() => copyOne(tagged(b))}>
                            {copied === tagged(b) ? t.copiedDone : t.copyAction}
                          </button>
                          <button
                            type="button"
                            className="fav-button"
                            aria-pressed={savedSet.has(tagged(b).toLowerCase())}
                            aria-label={savedSet.has(tagged(b).toLowerCase()) ? formatMessage(t.favRemove, { name: b.word }) : formatMessage(t.favAdd, { name: b.word })}
                            onClick={() => toggleSaved(tagged(b))}
                          >
                            {savedSet.has(tagged(b).toLowerCase()) ? "♥" : "♡"}
                          </button>
                        </div>
                        <details className="why-details">
                          <summary>{t.howMade}</summary>
                          <p>{b.why}</p>
                          <a className="avail-link" href={availabilityUrl(b.word)} target="_blank" rel="noopener noreferrer">
                            {formatMessage(t.availabilityCheck, { name: b.word })}
                          </a>
                        </details>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>

          <ResultOfferCard t={t} />
        </div>
      )}
    </div>
  );
}
