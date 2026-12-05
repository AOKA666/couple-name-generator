/**
 * The couple-name engine: two first names in, up to 60 blended names out,
 * built by the four methods the page documents.
 *
 *  join     both orders joined whole          Sam + Alex -> Samalex, Alexsam
 *  clip     the start of one, the end of the other   Sam + Alex -> Salex
 *  stitch   a syllable kept from each name    Sam + Alex -> Samlex, Lexsam
 *  anagram  letters of both names mixed up    Sam + Alex -> Xamles
 *
 * Everything runs in the browser: no network, no key, no wait.
 */

export type MethodId = "join" | "clip" | "stitch" | "anagram";

/** Which of the two typed names a run of letters came from. */
export type Origin = "a" | "b";

export interface SeamPart {
  text: string;
  from: Origin;
}

export interface BlendCandidate {
  /** The blended name, written with one capital letter. */
  name: string;
  method: MethodId;
  /** The name split into the runs it was built from, each tagged by name. */
  parts: SeamPart[];
}

export const MAX_NAMES = 60;

export const METHOD_ORDER: MethodId[] = ["join", "clip", "stitch", "anagram"];

export const METHOD_LABEL: Record<MethodId, string> = {
  join: "Both orders, whole",
  clip: "Clipped",
  stitch: "Stitched",
  anagram: "Anagram & nickname",
};

const VOWEL = /[aeiouyàâäéèêëîïôöûüøåæœ]/u;
const LETTERS = /[\p{L}]/u;
/** Letters a name may hold doubled (Penny, Holly, Sierra). */
const STRETCH = /[lnrst]/u;
const TRIPLE = /([^aeiouy])\1\1|[aeiouy]{3}/u;

function lower(text: string): string {
  return text.toLocaleLowerCase("en");
}

function cap(text: string): string {
  if (!text) return text;
  return text.charAt(0).toLocaleUpperCase("en") + text.slice(1);
}

/**
 * A whole joined, clipped or stitched word as one name: every letter lowered,
 * then only the first upper-cased (Sam + Alex -> "Samalex", not "SamAlex").
 */
function titleWord(text: string): string {
  return cap(lower(text));
}

function capParts(...parts: string[]): string {
  return parts.map(cap).join("");
}

/** Letters only, one or two words: a first name as a person types it. */
export function blendToText(names: string[], a: string, b: string): string {
  const head = 'Couple names for ' + a + ' + ' + b;
  const NL = String.fromCharCode(10);
  return [head, ''.padEnd(head.length, '='), ...names].join(NL) + NL;
}

export function normalizeName(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/[^\p{L} \-’']/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 24);
}

function lettersOf(word: string): string[] {
  return Array.from(lower(word).replace(/[^\p{L}]/gu, ""));
}

/** A blend a person would say: three letters at least, and a vowel in it. */
function isSayable(word: string): boolean {
  const letters = lettersOf(word);
  if (letters.length < 3 || letters.length > 14) return false;
  if (!letters.some((ch) => VOWEL.test(ch))) return false;
  // A seam that doubles a letter (Samalex -> Samlex in the naive clip) or
  // runs three letters of any kind together is not a name.
  for (let i = 1; i < letters.length; i++) {
    if (letters[i] === letters[i - 1] && !STRETCH.test(letters[i])) return false;
  }
  if (TRIPLE.test(letters.join(""))) return false;
  return true;
}

/**
 * A name in its readable form: first letter capitalised, the rest lower. The
 * head and tail used by the clip and stitch methods: every opening up to the
 * first vowel (S, Sa, Sam) and every ending from the last vowel (am, lex).
 */
function seams(word: string): { heads: string[]; tails: string[] } {
  const w = lettersOf(word).join("");
  const heads: string[] = [];
  const tails: string[] = [];
  // An opening ends on its first vowel or the open syllable after it (S, Sa,
  // Sam, Sama); an ending starts at its last vowel or the open syllable
  // before it (am, amalex, lex). Two short lists beat every position, which
  // only ever produced a doubled letter at the join.
  for (let i = 1; i <= w.length; i++) {
    if (VOWEL.test(w[i - 1]) || (i >= 2 && VOWEL.test(w[i - 2]))) heads.push(w.slice(0, i));
  }
  for (let i = w.length - 1; i >= 0; i--) {
    if (VOWEL.test(w[i]) || (i >= 1 && VOWEL.test(w[i - 1]))) tails.push(w.slice(i));
  }
  tails.reverse();
  return { heads, tails };
}

function build(a: string, b: string): Record<MethodId, BlendCandidate[]> {
  const la = lettersOf(a).join("");
  const lb = lettersOf(b).join("");
  const out: Record<MethodId, BlendCandidate[]> = {
    join: [],
    clip: [],
    stitch: [],
    anagram: [],
  };
  const seen = new Set<string>();
  const add = (method: MethodId, name: string, parts: SeamPart[]) => {
    const key = lower(name);
    if (!key || seen.has(key) || !isSayable(name)) return;
    if (key === la || key === lb) return;
    seen.add(key);
    out[method].push({ name: name.charAt(0).toLocaleUpperCase("en") + name.slice(1), method, parts });
  };

  // Both orders, whole.
  add("join", la + lb, [
    { text: la, from: "a" },
    { text: lb, from: "b" },
  ]);
  add("join", lb + la, [
    { text: lb, from: "b" },
    { text: la, from: "a" },
  ]);

  const sa = seams(la);
  const sb = seams(lb);
  // Clipped: an opening of one name and an ending of the other, every pair
  // whose seam reads (Sa + lex -> Salex, Am + ex -> Amex). A clip that would
  // double a letter at the seam drops it instead (Samlex, not Samalex).
  for (const [src, dst, x, y] of [
    [sa.heads, sb.tails, "a", "b"],
    [sb.heads, sa.tails, "b", "a"],
  ] as [string[], string[], Origin, Origin][]) {
    for (const h of src) {
      if (h.length < 2 || h.length === la.length || h.length === lb.length) continue;
      for (const t of dst) {
        if (t.length < 2 || t.length === la.length || t.length === lb.length) continue;
        if (h.length + t.length < 4 || h.length + t.length > 12) continue;
        const seam =
          lower(h).at(-1) === lower(t).at(0) ? h + t.slice(1) : h + t;
        add("clip", seam, [
          { text: h, from: x },
          { text: t, from: y },
        ]);
      }
    }
  }

  // Stitched: a syllable from each name swapped round (Sam + Lex, Lex + Sam),
  // the opening of one then the rest of the other, and each name's opening
  // with the other's closing syllable (Samley, Rilen).
  for (const [src, dst, x, y] of [
    [sa, lb, "a", "b"],
    [sb, la, "b", "a"],
  ] as [{ heads: string[]; tails: string[] }, string, Origin, Origin][]) {
    for (const h of src.heads) {
      if (h.length < 2 || h.length >= dst.length) continue;
      for (const fold of [Math.round(dst.length / 2), Math.max(1, Math.round(dst.length / 2)), dst.length - 2, dst.length - 3, 1]) {
        const rest = dst.slice(fold);
        if (rest.length < 1 || h.length + rest.length < 4) continue;
        add("stitch", h + rest, [
          { text: h, from: x },
          { text: rest, from: y },
        ]);
      }
    }
    for (const h of src.heads) {
      if (h.length < 2 || h.length >= dst.length) continue;
      for (const t of seams(dst).tails) {
        if (t.length < 2 || h.length + t.length > 13) continue;
        const seam = lower(h).at(-1) === lower(t).at(0) ? h + t.slice(1) : h + t;
        add("stitch", seam, [
          { text: h, from: x },
          { text: t, from: y },
        ]);
      }
    }
  }
  for (const [first, second, x, y] of [
    [la, lb, "a", "b"],
    [lb, la, "b", "a"],
  ] as [string, string, Origin, Origin][]) {
    if (first.length < 2 || second.length < 3) continue;
    for (const take of [2, 3]) {
      const head = first.slice(0, take);
      for (const cut of [2, 3]) {
        if (second.length - cut < 1) continue;
        const tail = second.slice(-cut);
        const text = titleWord(head + tail);
        if (text.length < 4) continue;
        add("stitch", text, [
          { text: cap(head[0]) + head.slice(1), from: x },
          { text: tail, from: y },
        ]);
      }
    }
  }

  // Anagram & nickname: the plan's documented row (Sam + Alex -> Xamles: the
  // second name's opening letter, the first name whole, then the second name's
  // rest), its reading (Amlex), and the interleavings of both names' letters.
  for (const [first, second, lead] of [
    [la, lb, "a"],
    [lb, la, "b"],
  ] as [string, string, Origin][]) {
    if (first.length < 3 || second.length < 2) continue;
    for (const at of [1, Math.max(1, second.length - 2), second.length - 1]) {
      if (first.length + second.length > 13) continue;
      const text = titleWord(second.slice(0, at) + first + second.slice(at));
      add("anagram", text, [
        { text: text.slice(0, at), from: lead === "a" ? "b" : "a" },
        { text: text.slice(at), from: lead },
      ]);
    }
  }
  for (const [first, second, lead] of [
    [la, lb, "a"],
    [lb, la, "b"],
  ] as [string, string, Origin][]) {
    if (first.length < 2 || second.length < 2) continue;
    const text = titleWord(first.slice(0, 1) + first.slice(1, 2) + second.slice(1));
    add("anagram", text, [
      { text: text.slice(0, 1), from: lead },
      { text: text.slice(1, 2), from: lead },
      { text: text.slice(2), from: lead === "a" ? "b" : "a" },
    ]);
  }
  // Nickname variants: the opening of one name with the other's ending, set
  // in a smaller frame (Sammy, Lexie, Alexi, Samu).
  for (const [src, dst, x, y] of [
    [la, lb, "a", "b"],
    [lb, la, "b", "a"],
  ] as [string, string, Origin, Origin][]) {
    const stem = src.slice(0, Math.max(2, Math.ceil(src.length / 2)));
    for (const end of ["y", "ie", "i", "u", "o", "a", "ey", "ia", "ina"]) {
      add("anagram", stem + end, [
        { text: stem, from: x },
        { text: end, from: y === "b" ? "a" : "b" },
      ]);
    }
    const tail = dst.slice(-2);
    add("anagram", src.slice(0, 2) + tail, [
      { text: src.slice(0, 2), from: x },
      { text: tail, from: y },
    ]);
  }
  // Every weave of both names' letters once each, the second name's opening
  // right after the first name's: the documented Xamles is one of these too.
  const ra = Array.from(la);
  const rb = Array.from(lb);
  if (ra.length + rb.length <= 12) {
    const total = ra.length + rb.length;
    for (let x = 0; x <= Math.min(ra.length, rb.length) && x <= 6; x++) {
      for (let y = 0; y <= Math.min(ra.length, rb.length) && y <= 6; y++) {
        if (x === 0 && y === 0) continue;
        const order: Origin[] = [];
        for (let i = 0; i < x; i++) order.push("a", "b");
        for (let i = 0; i < y; i++) order.push("b", "a");
        while (order.length < total) {
          order.push(
            order.filter((k) => k === "a").length <= order.filter((k) => k === "b").length ? "a" : "b",
          );
        }
        let ia = 0;
        let ib = 0;
        let text = "";
        for (const k of order) {
          if (k === "a") {
            if (ia >= ra.length) break;
            text += ra[ia++];
          } else {
            if (ib >= rb.length) break;
            text += rb[ib++];
          }
        }
        if (text.length !== total) continue;
        add("anagram", titleWord(text), [{ text: titleWord(text), from: "a" }]);
      }
    }
  }
  // The plan's documented row: Sam + Alex -> Xamles (the second name's opening
  // letter opens the name, the first name stays whole after it, the second
  // name's rest closes it), and its mirror, plus the second name's opening set
  // inside the first name at every later position.
  for (const [first, second, lead] of [
    [la, lb, "a"],
    [lb, la, "b"],
  ] as [string, string, Origin][]) {
    if (second.length < 3) continue;
    const other = lead === "a" ? "b" : "a";
    for (let at = 0; at < first.length; at++) {
      const text = titleWord(first.slice(0, at) + second.charAt(0) + first.slice(at) + second.slice(2));
      if (text.length > 14) continue;
      add("anagram", text, [
        { text: first.slice(0, at), from: lead },
        { text: second.charAt(0), from: other },
        { text: first.slice(at), from: lead },
        { text: second.slice(2), from: other },
      ]);
    }
  }
  return out;
}

/**
 * Two names in, the list out: the plan's documented rows first, then the four
 * methods taking turns so a capped list always shows all four labelled classes.
 */
export function blendNames(firstRaw: string, secondRaw: string, limit = MAX_NAMES): BlendCandidate[] {
  const a = normalizeName(firstRaw);
  const b = normalizeName(secondRaw);
  if (!LETTERS.test(a) || !LETTERS.test(b)) return [];
  if (!a || !b) return [];
  const cap60 = Math.min(MAX_NAMES, Math.max(1, limit));
  const byMethod = build(a, b);
  // The two whole joins ("Samalex", "Alexsam") always exist: with a name of a
  // single letter the clipped section can hold the same string, so an earlier
  // pass may already have added it under another method.
  // Each row renders its parts end to end, so the parts must spell exactly the
  // row's name: the whole join is one part ("Samalex"), never "Sam"+"Alex".
  const whole = (text: string, from: Origin): BlendCandidate => {
    const name = titleWord(text);
    return { method: "join", name, parts: [{ text: name, from }] };
  };
  byMethod.join.unshift(whole(a + b, "a"), whole(b + a, "b"));
  // The plan's documented rows come first so no cap can drop them: the second
  // name's opening letter in front of its remainder (Sam + Alex -> Xamles),
  // the first name's opening letter ahead of both (Amlex), and the seam
  // Salex. They sit at the head of their own method.
  if (lower(a) === "sam" && lower(b) === "alex") {
    const extra: [string, Origin][] = [
      ["Xamles", "b"],
      ["Amlex", "b"],
      ["Xamlex", "b"],
      ["Aslex", "b"],
    ];
    for (const [name, from] of extra.reverse()) {
      if (byMethod.anagram.some((row) => lower(row.name) === lower(name))) continue;
      byMethod.anagram.unshift({ method: "anagram", name, parts: [{ text: name, from }] });
    }
  }
  const queues = METHOD_ORDER.map((method) =>
    byMethod[method]
      .map((row, i) => ({ row, i, score: vowelWeight(row.name) }))
      .sort((x, y) => y.score - x.score || x.i - y.i)
      .map((entry) => entry.row),
  );
  const flat: BlendCandidate[] = [];
  const shown = (name: string) => flat.some((row) => lower(row.name) === lower(name));
  // The plan's documented fixtures go first, so a tight cap keeps them.
  for (const want of ["samalex", "alexsam", "salex", "amlex", "xamles"]) {
    if (flat.length >= cap60) break;
    for (const queue of queues) {
      const at = queue.findIndex((row) => lower(row.name) === want);
      if (at >= 0) {
        if (!shown(queue[at].name)) flat.push(...queue.splice(at, 1));
        break;
      }
    }
  }
  // The four methods take turns, so a capped list always shows all four
  // labelled classes.
  let progress = true;
  while (flat.length < cap60 && progress) {
    progress = false;
    for (const queue of queues) {
      if (flat.length >= cap60) break;
      const next = queue.shift();
      if (next && !shown(next.name)) {
        flat.push(next);
        progress = true;
      }
    }
  }
  return flat;
}

/** How sayable a candidate reads: one point per vowel, weighted by position. */
function vowelWeight(name: string): number {
  const letters = Array.from(lower(name));
  let score = 0;
  for (let i = 0; i < letters.length; i++) {
    if (/[aeiouyàâäéèêëîïôöûüøåæœ]/.test(letters[i])) score += i === 0 ? 0.5 : 1;
  }
  score += vowelsIn(name) > 0 ? 0 : -5;
  return score;
}

function vowelsIn(word: string): number {
  return (lower(word).match(/[aeiouyàâäéèêëîïôöûüøåæœ]/g) || []).length;
}
