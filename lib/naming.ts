/**
 * The naming engine for the whole site.
 *
 * The blend engine lives in its own module (blend-engine.ts) because it is the
 * part that has to be fast and careful; the nickname and wedding-hashtag
 * builders live here beside it because they read from it.
 */

export type { Preset, Blend, SpliceForm, NameProblem } from "./blend-engine";
export {
  blendNames,
  suggestedBlend,
  pronunciation,
  normalizeName,
  checkNames,
  hasRunOfThree,
  headCuts,
  spliceHeads,
  tailCuts,
  prefixPieces,
  frontTails,
  spliceScore,
} from "./blend-engine";

import { blendNames, normalizeName } from "./blend-engine";
import type { Preset } from "./blend-engine";

export type Nickname = {
  word: string;
  style: "portmanteau" | "pet-name" | "social-handle" | "ship-name" | "initials";
};

const LITTLE_WORDS = ["bear", "boo", "bug", "bun", "bud", "bunny", "babe", "baby", "kitty", "kitten", "pup", "puppy", "duck", "ducky", "mouse", "moose", "bear", "love", "star", "sun", "moon", "angel", "darling", "sweetie", "peanut", "pickle", "pepper", "nugget", "bean", "beanie", "birdie", "butter", "coco", "peach", "plum", "olive", "ivy", "honey", "sugar"];

const PET_PREFIXES = ["baby", "little", "big", "sugar", "honey", "darling", "sweet", "cute", "tiny", "super", "tot", "kitty", "bunny", "boo"];

const SHIP_WORDS = ["ship", "ot3", "crossover", "fusion", "merge", "mix", "blend", "twin", "couple", "duo", "pair", "match"];

function titleCase(word: string): string {
  return word ? word[0].toLocaleUpperCase("en") + word.slice(1).toLocaleLowerCase("en") : word;
}

function stripDiacritics(raw: string): string {
  return raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * The nicknames two people actually use for each other: the portmanteau, the
 * pet name, the handle, the ship name and the initials.
 */
export function coupleNicknames(
  rawA: string,
  rawB: string,
  style: Nickname["style"] | "all",
  limit = 16,
): Nickname[] {
  const a = normalizeName(rawA);
  const b = normalizeName(rawB);
  if (!a || !b) return [];
  const A = stripDiacritics(a);
  const B = stripDiacritics(b);
  const out: Nickname[] = [];
  const seen = new Set<string>();
  const push = (word: string, kind: Nickname["style"]) => {
    const clean = titleCase(word.trim().replace(/\s+/g, ""));
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ word: clean, style: kind });
  };

  const blends = blendNames([a, b], "friends", 10);
  const wants = (kind: Nickname["style"]) => style === "all" || style === kind;

  if (wants("portmanteau")) {
    for (const blend of blends.slice(0, 5)) push(blend.word, "portmanteau");
    const half = Math.ceil(A.length / 2);
    push(A.slice(0, half) + B.slice(0, Math.ceil(B.length / 2)), "portmanteau");
    push(B.slice(0, half) + A.slice(0, Math.ceil(A.length / 2)), "portmanteau");
  }

  if (wants("pet-name")) {
    for (const little of LITTLE_WORDS) {
      push(little + a, "pet-name");
      push(little + b, "pet-name");
    }
    for (const prefix of PET_PREFIXES) {
      push(prefix + a, "pet-name");
      push(prefix + b, "pet-name");
    }
    push(a + a[0] + a, "pet-name");
    push(b + b[0] + b, "pet-name");
  }

  if (wants("social-handle")) {
    push(A + B, "social-handle");
    push(A + "_" + B, "social-handle");
    push(A + "." + B, "social-handle");
    push(A + "-" + B, "social-handle");
    push(A + B + "love", "social-handle");
    push(A + "and" + B, "social-handle");
    for (const blend of blends.slice(0, 3)) push(blend.word.replace(/\s+/g, ""), "social-handle");
  }

  if (wants("ship-name")) {
    for (const ship of SHIP_WORDS) {
      push(a + b + ship, "ship-name");
      push(a + b + "Ship", "ship-name");
      push(a + "x" + b, "ship-name");
    }
    for (const blend of blends.slice(0, 3)) push(blend.word + "Ship", "ship-name");
  }

  if (wants("initials")) {
    push(a[0] + b[0], "initials");
    push(a[0] + b[0] + "Love", "initials");
    push(a + b[0], "initials");
    push(b + a[0], "initials");
  }

  return out.slice(0, limit);
}

export type Hashtag = { tag: string; pattern: string };

const VOW_WORDS = ["Forever", "Always", "EverAfter", "JustMarried", "HappilyEverAfter", "ToTheMoonAndBack", "BetterTogether"];

/**
 * The wedding hashtags: the splice of the two names, the "and" classic, the
 * vow word in front of it, the couple noun, and the surname forms.
 */
export function weddingHashtags(rawA: string, rawB: string, rawSurname: string, limit = 14): Hashtag[] {
  const a = normalizeName(rawA);
  const b = normalizeName(rawB);
  const surname = normalizeName(rawSurname ?? "");
  if (!a || !b) return [];
  const out: Hashtag[] = [];
  const seen = new Set<string>();
  const push = (word: string, pattern: string) => {
    const clean = word.replace(/[^A-Za-z0-9]/g, "");
    if (!clean || seen.has(clean.toLowerCase())) return;
    seen.add(clean.toLowerCase());
    out.push({ tag: `#${clean[0].toLocaleUpperCase("en")}${clean.slice(1)}`, pattern });
  };
  const blends = blendNames([a, b], "wedding", 6);
  for (const blend of blends.slice(0, 4)) push(blend.word, "splice");
  push(`${a}And${b}`, "classic");
  push(`${b}And${a}`, "classic");
  for (const vow of VOW_WORDS) push(`${vow}${blends[0]?.word ?? a}`, "vows");
  push(`The${blends[0]?.word ?? a}s`, "couple-noun");
  if (surname) {
    push(`The${surname}s`, "surname");
    push(`${a}${surname}`, "surname");
    push(`${b}${surname}`, "surname");
    push(`${surname}Wedding`, "surname");
  }
  push(`${a}${b}Wed`, "countdown");
  push(`CountdownTo${blends[0]?.word ?? a}`, "countdown");
  return out.slice(0, limit);
}

export type { Preset as BlendPreset };
