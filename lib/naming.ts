// The site's one naming engine, shared by all three tools. Pure functions,
// no DOM, no imports: it runs in the visitor's browser and never sees the
// network. Everything it returns is derived from the names given.

export type Preset = "couple" | "fandom" | "friends" | "wedding";

export type Blend = {
  /** The blended word, correctly capitalised. */
  word: string;
  /** The splice's parts; a seam mark sits between consecutive parts in the UI. */
  parts: string[];
  /** Why this blend reads well, in one clause. */
  why: string;
  /** Internal ranking score, higher is better. */
  score: number;
};

const VOWELS = "aeiouyàáâãäèéêëìíîïòóôõöùúûü";
const isVowel = (ch: string) => VOWELS.includes(ch.toLowerCase());

/** Keep only letters (any script), capitalise the first letter. */
export function normalizeName(raw: string): string {
  const letters = (raw || "").replace(/[^\p{L}\p{M}]/gu, "");
  if (!letters) return "";
  return letters[0].toLocaleUpperCase("en") + letters.slice(1).toLocaleLowerCase("en");
}

export type NameCheck = { ok: true } | { ok: false; error: "letters" | "short" | "same" };

export function checkNames(rawA: string, rawB: string, rawMore: string[] = []): NameCheck {
  const all = [rawA, rawB, ...rawMore].map((n) => (n || "").trim());
  const present = all.filter(Boolean);
  if (present.length < 2) return { ok: true }; // the caller decides on readiness
  for (const name of present) {
    if (/[^\p{L}\p{M}]/u.test(name)) return { ok: false, error: "letters" };
    if ([...name].length < 2) return { ok: false, error: "short" };
  }
  const lowered = present.map((n) => n.toLocaleLowerCase("en"));
  if (new Set(lowered).size < lowered.length) return { ok: false, error: "same" };
  return { ok: true };
}

/** Where the syllables of a name begin, as character indexes. A single
 * consonant between two vowels opens the next syllable ("Tra|vis"); a cluster
 * gives its last consonant to it ("Jen|nifer"), which is the cut real ship
 * names are built on. */
function syllableStarts(name: string): number[] {
  const chars = [...name].map((c) => c.toLowerCase());
  const groups: Array<[number, number]> = [];
  let i = 0;
  while (i < chars.length) {
    if (isVowel(chars[i])) {
      const start = i;
      while (i < chars.length && isVowel(chars[i])) i++;
      groups.push([start, i - 1]);
    } else i++;
  }
  const starts = [0];
  for (let g = 1; g < groups.length; g++) {
    const gap = groups[g][0] - groups[g - 1][1] - 1;
    starts.push(gap <= 1 ? groups[g][0] : groups[g][0] - 1);
  }
  return starts;
}

/** The index where a name's second syllable starts: the end of its first one,
 * or the end of the name when it has only one syllable ("Ben"). */
function firstSyllableEnd(name: string): number {
  const starts = syllableStarts(name);
  return starts.length > 1 ? starts[1] : [...name].length;
}

/** Every way to cut a name in two that keeps a readable piece on each side.
 * `at` is where the tail starts, so a cut on a syllable can be told from a cut
 * in the middle of a sound. */
function splits(name: string): Array<{ head: string; tail: string; at: number }> {
  const out: Array<{ head: string; tail: string; at: number }> = [];
  const n = [...name];
  // The whole name counts as a head, because that is how real ship names are
  // built: "Kim" + "ye" (Kimye), "Rey" + "lo" (Reylo), "Cait" + "vi" (Caitvi).
  // Paired with a tail it gives the authentic form; paired with an empty tail
  // it only repeats a name already in the set, which blendNames skips.
  out.push({ head: name, tail: "", at: n.length });
  for (let i = 1; i <= n.length - 1; i++) {
    const head = n.slice(0, i).join("");
    const tail = n.slice(i).join("");
    // Short names ("Ben") have no interior split: allow a 1–2 letter tail
    // without its own vowel, e.g. "Be" + "n", so every name of 3+ letters splits.
    if ([...head].some(isVowel) && ([...tail].some(isVowel) || [...tail].length <= 2))
      out.push({ head, tail, at: i });
  }
  return out;
}

function junctionBonus(end: string, start: string): { score: number; why: string } {
  const lastCh = end.slice(-1).toLowerCase();
  const firstCh = start[0].toLowerCase();
  if (lastCh === firstCh) {
    // "Ben" + "nifer" reads as a doubled letter, which people say easily.
    return { score: 2, why: `the doubled “${lastCh}”` };
  }
  if (!isVowel(lastCh) && isVowel(firstCh)) {
    return { score: 3, why: `the “${lastCh}${firstCh}” junction` };
  }
  if (isVowel(lastCh) && !isVowel(firstCh)) {
    return { score: 1.5, why: `the “${lastCh}${firstCh}” junction` };
  }
  return { score: 0.5, why: `the “${lastCh}${firstCh}” junction` };
}

function lengthScore(word: string): number {
  const len = [...word].length;
  if (len < 4 || len > 13) return -6;
  if (len <= 5) return 1.5;
  if (len <= 8) return 3;
  if (len <= 10) return 1;
  return 0;
}

/** Real ship names keep the front of the first name short — "Ben" in Bennifer,
 * "Tay" in Tayvis, "Kim" in Kimye. A whole six-letter first name almost never
 * makes a name people use. */
function headScore(head: string): number {
  const len = [...head].length;
  if (len <= 4) return 1;
  if (len === 5) return 0.5;
  if (len === 6) return -0.5;
  return -1.5;
}

/** A tail that starts where a syllable of the second name starts ("nifer" in
 * Jennifer, "vis" in Travis) keeps its own sound; one cut inside a syllable
 * ("ifer") blurs the two names together. */
function tailScore(second: string, at: number): number {
  if (at >= [...second].length) return 0;
  if (!syllableStarts(second).includes(at)) return 0;
  return at === firstSyllableEnd(second) ? 1.5 : 1;
}

function hasRunOfThree(word: string): boolean {
  const lower = word.toLowerCase();
  return /(.)\1\1/.test(lower);
}

function spliceScore(
  first: string,
  head: string,
  second: string,
  tail: string,
  at: number,
  preset: Preset,
): { word: string; score: number; why: string } {
  const word = head + tail;
  const j = junctionBonus(head, tail);
  let score = j.score + lengthScore(word) + headScore(head) + tailScore(second, at);
  if (preset === "fandom") {
    score += 1; // ship names favour tight splices
    // The form real ship names take: the first name's first syllable, then the
    // second name whole from its own second syllable on (Ben + nifer, Tay + vis).
    if ([...head].length === firstSyllableEnd(first) && at === firstSyllableEnd(second)) score += 1.5;
  } else if (preset === "couple") {
    // Couple names keep more of both people: a longer word reads as two of them.
    if ([...tail].length >= 3 && [...word].length >= 6) score += 1;
  } else if (preset === "friends") {
    // Friend names stay short enough to shout across a room.
    if ([...word].length <= 6) score += 1;
  } else if ([...word].length >= 6 && [...word].length <= 9) {
    score += 1; // a wedding name should read like a name on a place card
  }
  const why = `takes “${head.toLowerCase()}” from the first name and “${tail.toLowerCase()}” from the second, at ${j.why}`;
  return { word, score, why };
}

function capitalise(word: string): string {
  return word[0].toLocaleUpperCase("en") + word.slice(1).toLocaleLowerCase("en");
}

/** Blend every pair of the given names, best first, each once. */
export function blendNames(rawNames: string[], preset: Preset, limit = 18): Blend[] {
  const names = rawNames.map(normalizeName).filter((n) => [...n].length >= 2);
  const seen = new Set(names.map((n) => n.toLowerCase()));
  const out: Blend[] = [];
  for (let i = 0; i < names.length; i++) {
    for (let k = 0; k < names.length; k++) {
      if (i === k) continue;
      const a = names[i];
      const b = names[k];
      for (const { head } of splits(a)) {
        for (const { tail, at } of splits(b)) {
          if (!head || !tail) continue;
          const { word, score, why } = spliceScore(a, head, b, tail, at, preset);
          const lower = word.toLowerCase();
          if (seen.has(lower) || hasRunOfThree(word)) continue;
          seen.add(lower);
          out.push({ word: capitalise(word), parts: [capitalise(head), tail.toLowerCase()], score, why });
        }
      }
    }
  }
  out.sort((x, y) => y.score - x.score);
  return out.slice(0, limit);
}

/** The one blend the tool proposes first: readable, five to eight letters. */
export function suggestedBlend(blends: Blend[]): Blend | undefined {
  return (
    blends.find((b) => {
      const len = [...b.word].length;
      return len >= 5 && len <= 8 && b.score >= 4;
    }) ?? blends[0]
  );
}

/** A rough spoken-out form: "Benjifer" → "ben-JIF-er". Naive but honest —
 * the UI calls it a guide, not a pronunciation. */
export function pronunciation(word: string): string {
  const lower = word.toLowerCase();
  const syllables: string[] = [];
  let current = "";
  let seenVowelInSyllable = false;
  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i];
    const next = lower[i + 1] ?? "";
    current += ch;
    if (isVowel(ch)) {
      seenVowelInSyllable = true;
      if (!isVowel(next) && next && isVowel(lower[i + 2] ?? "")) {
        // single consonant between vowels starts the next syllable
      } else if (!isVowel(next) && next !== "" ) {
        // keep trailing consonant with this syllable
      }
    } else if (seenVowelInSyllable && !isVowel(next)) {
      syllables.push(current);
      current = "";
      seenVowelInSyllable = false;
    } else if (seenVowelInSyllable && isVowel(next)) {
      syllables.push(current);
      current = "";
      seenVowelInSyllable = false;
    }
  }
  if (current) syllables.push(current);
  const parts = syllables.filter(Boolean);
  if (parts.length <= 1) return lower;
  const stress = parts.length === 2 ? 1 : 1;
  return parts
    .map((p, i) => (i === stress ? p.toLocaleUpperCase("en") : p))
    .join("-");
}

const PET_SUFFIXES = ["bear", "bee", "boo", "bun", "bug", "dove", "duckling", "love", "peach", "petal", "pip", "star"] as const;

export type Nickname = { word: string; style: "portmanteau" | "pet-name" | "social-handle" | "ship-name" | "initials" };

/** Nicknames for two people, in four styles. */
export function coupleNicknames(rawA: string, rawB: string, style: Nickname["style"] | "all", limit = 16): Nickname[] {
  const a = normalizeName(rawA);
  const b = normalizeName(rawB);
  if (!a || !b || a.toLowerCase() === b.toLowerCase()) return [];
  const out: Nickname[] = [];
  const seen = new Set<string>();
  const push = (word: string, styleKey: Nickname["style"]) => {
    const key = word.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ word, style: styleKey });
    }
  };
  if (style === "all" || style === "portmanteau") {
    for (const blend of blendNames([a, b], "couple", 6)) push(blend.word, "portmanteau");
  }
  if (style === "all" || style === "pet-name") {
    const shortA = a.slice(0, Math.min(3, [...a].length - 1));
    const shortB = b.slice(0, Math.min(3, [...b].length - 1));
    for (const suffix of PET_SUFFIXES.slice(0, 6)) {
      push(capitalise(shortA + suffix), "pet-name");
      push(capitalise(shortB + suffix), "pet-name");
    }
  }
  if (style === "all" || style === "initials") {
    push(`${a[0]} & ${b[0]}`, "initials");
    push(`${b[0]} + ${a[0]}`, "initials");
    push(`${a[0]}${b[0]}`, "initials");
    push(`${a[0]}&${b[0]}`, "initials");
  }
  if (style === "all" || style === "social-handle") {
    const la = a.toLowerCase();
    const lb = b.toLowerCase();
    push(`${la}${lb}`, "social-handle");
    push(`${la}.${lb}`, "social-handle");
    push(`${la}_${lb}`, "social-handle");
    push(`${la}and${lb}xo`, "social-handle");
    push(`${la.slice(0, 4)}${lb.slice(0, 4)}hq`, "social-handle");
  }
  if (style === "all" || style === "ship-name") {
    push(`${a} & ${b}`, "ship-name");
    push(`${b} & ${a}`, "ship-name");
    push(`${a}and${b}`, "ship-name");
    push(`The ${a.slice(0, Math.min(4, [...a].length))}s`, "ship-name");
    push(`Team ${a.slice(0, 2)}${b.slice(0, 2)}`, "ship-name");
  }
  if (style === "all") {
    // Take an even share per style so no style is crowded out of the list.
    const styles: Nickname["style"][] = ["portmanteau", "pet-name", "initials", "social-handle", "ship-name"];
    const per = Math.ceil(limit / styles.length);
    const picked: Nickname[] = [];
    const used = new Set<string>();
    for (const s of styles) {
      let n = 0;
      for (const item of out) {
        if (item.style === s && n < per && !used.has(item.word.toLowerCase())) {
          used.add(item.word.toLowerCase());
          picked.push(item);
          n++;
        }
      }
    }
    return picked;
  }
  return out.slice(0, limit);
}

const VOW_WORDS = ["HappilyEver", "ToHaveAndToHold", "TiedTheKnot", "SaidIDo", "Finally", "MeetThe"] as const;

export type Hashtag = { tag: string; pattern: string };

/** Wedding hashtags for a couple, optionally around one shared surname. */
export function weddingHashtags(rawA: string, rawB: string, rawSurname: string, limit = 14): Hashtag[] {
  const a = normalizeName(rawA);
  const b = normalizeName(rawB);
  const surname = rawSurname ? normalizeName(rawSurname) : "";
  if (!a || !b || a.toLowerCase() === b.toLowerCase()) return [];
  const seen = new Set<string>();
  const out: Hashtag[] = [];
  const push = (tag: string, pattern: string) => {
    const clean = tag.replace(/[^A-Za-z0-9]/g, "");
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) return;
    seen.add(key);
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
