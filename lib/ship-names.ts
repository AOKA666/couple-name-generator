// The ship's own name format: two forms of two names joined with an
// ampersand. Pure functions, no DOM, no imports beyond the site's one
// naming engine, so everything runs in the visitor's browser.

import { blendNames, normalizeName } from "./naming";

export type ShipCandidate = {
  /** Stable id for the row (the word itself, slugged). */
  id: string;
  /** The candidate, e.g. "Olivia & Liam". */
  word: string;
  /** How the candidate was formed, in one clause. */
  why: string;
};

const VOWELS = "aeiouy";

/** A shorter, still readable form of a first name: "Olivia" -> "Oli". */
export function shortForm(raw: string): string {
  const name = normalizeName(raw);
  if (!name) return "";
  const letters = [...name];
  if (letters.length <= 4) return name;
  const vowelIndexes: number[] = [];
  letters.forEach((ch, i) => {
    if (VOWELS.includes(ch.toLowerCase())) vowelIndexes.push(i);
  });
  if (vowelIndexes.length < 2) return name;
  const short = letters.slice(0, vowelIndexes[1] + 1).join("");
  return short.length >= 2 ? short : name;
}

/** The site's blending engine, asked for fandom-style blends of the pair. */
function engineBlends(a: string, b: string): { word: string; why: string }[] {
  try {
    const list = blendNames([a, b], "fandom");
    return list.slice(0, 3).map((blend) => ({ word: blend.word, why: blend.why }));
  } catch {
    return [];
  }
}

/** Every ampersand-style candidate for the pair, best first. */
export function shipCandidates(rawA: string, rawB: string): ShipCandidate[] {
  const a = normalizeName(rawA);
  const b = normalizeName(rawB);
  if (!a || !b) return [];
  const shortA = shortForm(a);
  const shortB = shortForm(b);
  const out: ShipCandidate[] = [];

  const push = (left: string, right: string, why: string) => {
    const word = `${left} & ${right}`;
    if (!left || !right) return;
    if (out.some((c) => c.word === word)) return;
    out.push({ id: word.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), word, why });
  };

  push(a, b, `Both names in full, joined with an ampersand.`);
  if (shortA !== a) push(shortA, b, `The short form of ${a} joined with ${b}.`);
  if (shortB !== b) push(a, shortB, `${a} joined with the short form of ${b}.`);
  if (shortA !== a && shortB !== b) push(shortA, shortB, `The short forms of both names, joined with an ampersand.`);

  for (const blend of engineBlends(a, b)) {
    push(blend.word, shortB, `“${blend.word}” is a blend of ${a} and ${b}, joined with ${shortB}.`);
    push(shortA, blend.word, `The short form of ${a} joined with “${blend.word}”, a blend of ${a} and ${b}.`);
  }

  return out;
}
