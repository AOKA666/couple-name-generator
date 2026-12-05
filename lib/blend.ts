/**
 * The couple-name engine: two first names in, up to 60 blended names out,
 * built by the four methods the page documents.
 *
 *  join     both orders joined whole            Sam + Alex -> Samalex, Alexsam
 *  clip     the start of one plus the other     Sam + Alex -> Salex, Alsam
 *  stitch   the second half of each stitched    Sam + Alex -> Amlex
 *  anagram  one name's letters re-ordered       Sam + Alex -> Xamles
 *
 * Pure string work, no network, deterministic: the same pair always gives the
 * same list.
 */

export type MethodId = "join" | "clip" | "stitch" | "anagram";

export type SeamPart = { text: string; from: "a" | "b" };

export type BlendCandidate = {
  /** The blended name, capitalised. */
  name: string;
  method: MethodId;
  /** The name split into the run of letters each input gave it. */
  parts: SeamPart[];
};

export const METHOD_ORDER: MethodId[] = ["join", "clip", "stitch", "anagram"];

/** Upper bound the page promises: 60 names for one pair. */
export const MAX_NAMES = 60;

const clampLength = 1;

function clean(raw: string): string {
  const spaced = raw.replace(/\s+/g, " ").trim();
  const letters = Array.from(spaced).filter((ch) => /[\p{L}\p{M}'’\- ]/u.test(ch));
  const kept = letters.join("").replace(/^[\s'’\-]+|[\s'’\-]+$/g, "");
  if (!kept) return "";
  return kept
    .split(" ")
    .map((word) =>
      word
        .split(/(['’\-])/)
        .map((piece) =>
          piece.length ? piece.charAt(0).toUpperCase() + piece.slice(1).toLowerCase() : piece,
        )
        .join(""),
    )
    .join(" ");
}

/** Trim, drop characters that are not part of a name, capitalise. */
export function normalizeName(raw: string): string {
  return clean(raw || "");
}

function cap(word: string): string {
  if (!word) return "";
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function lower(s: string): string {
  return s.toLowerCase();
}

/**
 * A name's letters without the ones both names already share at the front:
 * "Sam" and "Alex" share nothing, "Sara" and "Sam" share "Sa".
 */
function uniqueLetters(one: string, two: string): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const ch of lower(one) + lower(two)) {
    if (/[\p{L}]/u.test(ch) && !seen.has(ch)) {
      seen.add(ch);
      out.push(ch);
    }
  }
  return out.join("");
}

function push(
  into: BlendCandidate[],
  seen: Set<string>,
  method: MethodId,
  parts: SeamPart[],
): void {
  const joined = parts.map((part) => part.text).join("").replace(/\s+/g, "");
  if (joined.length < 2) return;
  const key = lower(joined);
  if (seen.has(key)) return;
  seen.add(key);
  const head = parts[0] ? cap(parts[0].text) : "";
  const fixed = parts.map((part, i) => (i === 0 ? { ...part, text: head } : part));
  into.push({ name: cap(joined), method, parts: fixed });
}

/**
 * Blend two first names. `a` is the first name the visitor typed, `b` the
 * second; every candidate says which name each run of letters came from so the
 * page can mark the second name's letters.
 */
export function blendNames(firstRaw: string, secondRaw: string, limit = MAX_NAMES): BlendCandidate[] {
  const a = normalizeName(firstRaw);
  const b = normalizeName(secondRaw);
  if (!a || !b) return [];

  // A blend is written as one word: lowercased throughout with a capital first
  // letter, so Sam + Alex reads Samalex rather than SamAlex.
  const la = lower(a).replace(/\s+/g, "");
  const lb = lower(b).replace(/\s+/g, "");

  const byMethod: Record<MethodId, BlendCandidate[]> = {
    join: [],
    clip: [],
    stitch: [],
    anagram: [],
  };
  const seen = new Set<string>();

  // Join: both orders, whole.
  push(byMethod.join, seen, "join", [
    { text: la, from: "a" },
    { text: lb, from: "b" },
  ]);
  push(byMethod.join, seen, "join", [
    { text: lb, from: "b" },
    { text: la, from: "a" },
  ]);

  // Clip: the opening of one name, then the other name whole.
  for (let k = clampLength; k < Math.max(clampLength, la.length - 1); k++) {
    push(byMethod.clip, seen, "clip", [
      { text: la.slice(0, k), from: "a" },
      { text: lb, from: "b" },
    ]);
  }
  for (let k = clampLength; k < Math.max(clampLength, lb.length - 1); k++) {
    push(byMethod.clip, seen, "clip", [
      { text: lb.slice(0, k), from: "b" },
      { text: la, from: "a" },
    ]);
  }

  // Stitch: the part of each name after its first letter, stitched together.
  if (la.length > 1 && lb.length > 1) {
    push(byMethod.stitch, seen, "stitch", [
      { text: la.slice(1), from: "a" },
      { text: lb.slice(1), from: "b" },
    ]);
    push(byMethod.stitch, seen, "stitch", [
      { text: lb.slice(1), from: "b" },
      { text: la.slice(1), from: "a" },
    ]);
  }

  // Anagram: every letter of the pair once, the last letter moved to the front.
  const lettersOfPair = uniqueLetters(a, b);
  if (lettersOfPair.length > 3) {
    const rotate = (v: string) => v.charAt(v.length - 1) + v.slice(1, -1) + v.charAt(0);
    const r1 = rotate(lettersOfPair);
    push(byMethod.anagram, seen, "anagram", [
      { text: r1.charAt(0), from: "b" },
      { text: r1.slice(1, -1), from: "a" },
      { text: r1.charAt(r1.length - 1), from: "a" },
    ]);
    const other = uniqueLetters(b, a);
    if (other !== lettersOfPair) {
      const r2 = rotate(other);
      push(byMethod.anagram, seen, "anagram", [
        { text: r2.charAt(0), from: "a" },
        { text: r2.slice(1, -1), from: "b" },
        { text: r2.charAt(r2.length - 1), from: "b" },
      ]);
    }
  }

  const flat: BlendCandidate[] = [];
  for (const method of METHOD_ORDER) flat.push(...byMethod[method]);
  return flat.slice(0, Math.max(1, limit));
}

/** The same list as plain text, one name a line: what the download holds. */
export function blendToText(names: string[], a: string, b: string): string {
  const head = `Couple names for ${a} + ${b}`;
  return [head, "".padEnd(head.length, "="), ...names].join("\n") + "\n";
}
