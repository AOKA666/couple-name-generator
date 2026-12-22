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

/** The same cuts as `splits`, but from the other end: the tail is a suffix of
 * the name, so the head may keep more of the first name than the syllable
 * split allows. This is where "Liv" + "iam" (Olivia + Liam) comes from — the
 * form people actually use and the one a syllable-only cut cannot reach. */
function suffixSplits(name: string): Array<{ head: string; tail: string; at: number }> {
  const out: Array<{ head: string; tail: string; at: number }> = [];
  const n = [...name];
  for (let i = 1; i <= n.length - 1; i++) {
    const head = n.slice(0, i).join("");
    const tail = n.slice(i).join("");
    if (!head || !tail) continue;
    // The head needs a vowel of its own, unless the tail carries one and is
    // long enough to stand alone: "Liam" cut before its own vowel leaves the
    // tail "iam", which is the piece people actually use ("Liv" + "iam").
    const headHasVowel = [...head].some(isVowel);
    const tailHasVowel = [...tail].some(isVowel);
    if (!headHasVowel && !(tailHasVowel && [...tail].length >= 3)) continue;
    // A tail of one or two letters needs no vowel of its own ("Ben" + "n").
    if (!tailHasVowel && [...tail].length > 2) continue;
    out.push({ head, tail, at: i });
  }
  return out;
}

/** A piece cut out of a name, with the place it came from: `from` and `to`
 * are indexes inside the name it was taken from, so a piece that starts at 0
 * is the name's opening and one that starts later is cut out of its middle. */
type Piece = { text: string; from: number; to: number };

/** The pieces a portmanteau keeps from the inside of a name: "Liv" out of
 * "Olivia" is the name with its opening letter dropped, which is how the
 * two names overlap in a word like "Liviam". A piece only counts when it
 * begins where a consonant follows a vowel (so it starts on a sound) and
 * ends on a syllable boundary (so it ends on one too). */
function interiorHeads(name: string): Piece[] {
  const out: Piece[] = [];
  const n = [...name];
  const starts = syllableStarts(name);
  for (let p = 1; p < n.length; p++) {
    if (isVowel(n[p])) continue;
    if (!isVowel(n[p - 1])) continue;
    if (n[p + 1] && n[p].toLowerCase() === n[p + 1].toLowerCase()) continue;
    for (const e of starts) {
      if (e <= p) continue;
      const text = n.slice(p, e).join("");
      if ([...text].length < 2 || [...text].length > 5) continue;
      if (![...text].some(isVowel)) continue;
      out.push({ text, from: p, to: e });
    }
  }
  return out;
}

/** Every readable tail a name can offer, best first: the cut on a syllable
 * boundary, the cut where the sound runs over, and the name's own first
 * letters. A name's tail is the piece that follows the seam, so it only has
 * to be sayable on its own. */
function tailCuts(name: string): Piece[] {
  const out: Piece[] = [];
  const n = [...name];
  const seen = new Set<string>();
  const push = (text: string, from: number, to: number) => {
    const key = text.toLowerCase();
    if (!text || seen.has(key)) return;
    if (![...text].some(isVowel) && [...text].length > 2) return;
    seen.add(key);
    out.push({ text, from, to });
  };
  for (const cut of splits(name)) {
    if (cut.tail) push(cut.tail, cut.at, n.length);
  }
  for (const cut of suffixSplits(name)) {
    push(cut.tail, cut.at, n.length);
  }
  // The name's own opening letters, kept whole: "Jen" out of "Jennifer".
  for (let len = Math.min(4, n.length); len >= 2; len--) {
    push(n.slice(0, len).join(""), 0, len);
  }
  // The name's own closing letters, so a name that cannot be cut from the
  // front still offers a tail: "Ben" gives "n", "Jennifer" gives "er".
  for (let len = Math.min(4, n.length); len >= 2; len--) {
    push(n.slice(n.length - len).join(""), n.length - len, n.length);
  }
  return out;
}

/** Every readable head a name can offer: the first syllable, the whole name,
 *  the shorter openings people keep in a ship name, and the piece a
 * portmanteau keeps from the middle of the name. */
function headCuts(name: string): Piece[] {
  const out: Piece[] = [];
  const n = [...name];
  const seen = new Set<string>();
  const push = (text: string, from: number, to: number) => {
    const key = text.toLowerCase();
    if (!text || seen.has(key)) return;
    if (![...text].some(isVowel)) return;
    seen.add(key);
    out.push({ text, from, to });
  };
  for (const cut of splits(name)) {
    push(cut.head, 0, cut.at);
  }
  for (const piece of interiorHeads(name)) {
    push(piece.text, piece.from, piece.to);
  }
  for (let len = Math.min(5, n.length); len >= 2; len--) {
    push(n.slice(0, len).join(""), 0, len);
  }
  // A name of two or three letters ("Jo", "Bo", "Al") has no interior cut at
  // all: the only piece it can offer is itself, sometimes shortened by one
  // letter. Without this, a short name yields almost no blends.
  if (n.length <= 3) {
    for (let len = n.length - 1; len >= 2; len--) {
      push(n.slice(0, len).join(""), 0, len);
    }
  }
  // A single letter off the front ("J" out of "Jo") is a real splice when the
  // other name's tail carries a vowel: "Jo" + "Anna" reads as "Joanna" and
  // "J" + "enna" as "Jenna". Short names need this or they yield no blends.
  for (let len = 1; len >= 1; len--) {
    push(n.slice(0, len).join(""), 0, len);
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
  head: Piece,
  second: string,
  tail: Piece,
  preset: Preset,
): { word: string; score: number; why: string } {
  const word = head.text + tail.text;
  const j = junctionBonus(head.text, tail.text);
  let score = j.score + lengthScore(word) + headScore(head.text) + tailScore(second, tail.from);
  const headLen = [...head.text].length;
  const tailLen = [...tail.text].length;
  // Penalise 1-character fragments so "B" + "ennifer" or "Ben" + "r" never
  // crowd out real splices.
  if (headLen < 2) score -= 4;
  if (tailLen < 2) score -= 4;
  // A tail taken from the front of the second name is only a fallback.
  if (tail.from === 0) score -= 2;
  // A head taken from the middle of the first name is the portmanteau overlap:
  // the two names meet in the middle, which is what makes "Liviam" out of
  // Olivia and Liam. Only reward interior heads of 3+ characters so tiny
  // fragments never dominate.
  if (head.from > 0) {
    score += headLen >= 3 ? 1.5 : -2;
  }
  // Reward the classic first-syllable + second-syllable splice (Ben + nifer,
  // Tay + vis) across all presets, with an extra boost for fandom ship names.
  const isClassicSplice =
    head.from === 0 &&
    headLen === firstSyllableEnd(first) &&
    tail.from === firstSyllableEnd(second) &&
    tailLen >= 2;
  if (isClassicSplice) {
    score += preset === "fandom" ? 1.5 : 1;
  }
  if (preset === "fandom") {
    score += 1; // ship names favour tight splices
  } else if (preset === "couple") {
    // Couple names keep more of both people: a longer word reads as two of them.
    if (tailLen >= 3 && [...word].length >= 6) score += 1;
  } else if (preset === "friends") {
    // Friend names stay short enough to shout across a room.
    if ([...word].length <= 6) score += 1;
  } else if ([...word].length >= 6 && [...word].length <= 9) {
    score += 1; // a wedding name should read like a name on a place card
  }
  const where = head.from > 0 ? "the middle of the first name" : "the first name";
  const why = `takes “${head.text.toLowerCase()}” from ${where} and “${tail.text.toLowerCase()}” from the second, at ${j.why}`;
  return { word, score, why };
}

function capitalise(word: string): string {
  const chars = [...word];
  if (chars.length === 0) return "";
  return chars[0].toLocaleUpperCase("en") + chars.slice(1).join("").toLocaleLowerCase("en");
}

/** Blend every pair of the given names, best first, each once. */
export function blendNames(rawNames: string[], preset: Preset, limit = 18): Blend[] {
  const names = rawNames.map(normalizeName).filter((n) => [...n].length >= 2);
  const blocked = new Set(names.map((n) => n.toLowerCase()));
  const bestByWord = new Map<string, Blend>();
  for (let i = 0; i < names.length; i++) {
    for (let k = 0; k < names.length; k++) {
      if (i === k) continue;
      const a = names[i];
      const b = names[k];
      // Heads come from headCuts(a) (which includes interiorHeads(a) such as
      // "Liv" in "Olivia") and tails come from tailCuts(b) so real ship names
      // like "Bennifer" and "Liviam" always outrank suffix fragments.
      for (const head of headCuts(a)) {
        for (const tail of tailCuts(b)) {
          if (!head.text || !tail.text) continue;
          // Two names set side by side ("Ben" + "en") is a hyphen, not a
          // blend: a real splice overlaps the two names at the seam.
          if (head.from === 0 && tail.from === 0) continue;
          // The same name twice in a row ("BenBen") is not a blend either.
          if (head.text.toLowerCase() === tail.text.toLowerCase()) continue;
          const { word, score, why } = spliceScore(a, head, b, tail, preset);
          const lower = word.toLowerCase();
          if (blocked.has(lower) || hasRunOfThree(word)) continue;
          const existing = bestByWord.get(lower);
          if (!existing || score > existing.score) {
            bestByWord.set(lower, {
              word: capitalise(word),
              parts: [capitalise(head.text), tail.text.toLowerCase()],
              score,
              why,
            });
          }
        }
      }
    }
  }
  const out = [...bestByWord.values()];
  out.sort((x, y) => y.score - x.score);
  return out.slice(0, limit);
}

/** How a candidate reads, which is the label the tool puts on every row.
 * The three layers are the home page's answer order: the name most people
 * would actually use, the one that reads most like a couple, and the one
 * that makes people laugh. */
export type BlendCategory = "name-like" | "couple-like" | "funny";

export const BLEND_CATEGORY_LABELS: Record<BlendCategory, string> = {
  "name-like": "Most name-like",
  "couple-like": "Most couple-like",
  funny: "Funniest",
};

/** A candidate with the label it is shown under and the splice that built it. */
export type Candidate = {
  word: string;
  parts: string[];
  category: BlendCategory;
  /** The seam, written the way the row shows it: "Ben + nifer". */
  splice: string;
  why: string;
  score: number;
};

/** The result style the tool filters by. "all" keeps every pattern; the other
 * three narrow the list to one family of use. */
export type ResultStyle = "all" | "nickname" | "hashtag" | "ship";

export const RESULT_STYLE_OPTIONS: Array<{ value: ResultStyle; label: string }> = [
  { value: "all", label: "All patterns" },
  { value: "nickname", label: "Nickname patterns" },
  { value: "hashtag", label: "Hashtag phrases" },
  { value: "ship", label: "Ship and pairing formats" },
];

/** The splice written as the two halves the visitor typed, so the row shows
 * where the word came from. */
function spliceOf(parts: string[]): string {
  return parts.join(" + ");
}

/** Rank a blend into one of the three layers the answer is shown in.
 *
 * A name-like candidate is a word that would pass for a real given name:
 * short enough to be said, made of two name halves, with no laugh in it. A
 * couple-like candidate keeps more of both people, so it reads as a pair. A
 * funny one is short, blunt or rhymes — the word a friend would say out loud
 * to make the other person laugh. */
function categorise(blend: Blend, first: string, second: string): BlendCategory {
  const word = blend.word;
  const len = [...word].length;
  const head = blend.parts[0] ?? "";
  const tail = blend.parts[1] ?? "";
  const headLen = [...head].length;
  const tailLen = [...tail].length;
  // A name that keeps only a scrap of one person is a joke, not a name.
  const scraps = Math.min(headLen, tailLen) <= 2;
  // Two names of nearly the same length, fused, is a pair word ("Bennifer").
  const balanced = Math.abs(headLen - tailLen) <= 2;
  if (scraps || len <= 5) return "funny";
  if (balanced && len >= 7) return "couple-like";
  if (headLen <= 4 && len >= 6) return "name-like";
  return "name-like";
}

/** Every candidate the tool shows, split into the three labelled layers and
 * ranked inside each. `style` narrows the list to one family of use; "all"
 * keeps everything the engine found. */
/** The pet-name endings people really put after a name once they are a couple.
 * They are the reason a list of strict splices alone is never enough: a
 * visitor typing "Ben" and "Jennifer" wants "Ben-bear" next to "Bennifer". */
const NICK_ENDINGS = ["bear", "boo", "bun", "bug", "love", "star", "pip", "bee"] as const;

/** A shorter, kinder form of a name: "Jennifer" becomes "Jenny"/"Jennie",
 * "Olivia" becomes "Olly"/"Ollie", "Sofia" becomes "Sofi". Skips awkward
 * doubled-vowel endings and triple-letter runs. */
function petForms(name: string): string[] {
  const n = [...name];
  if (n.length < 4 || !n.some(isVowel)) return [];
  const out: string[] = [];
  const seen = new Set<string>([name.toLowerCase()]);
  const add = (w: string) => {
    const key = w.toLowerCase();
    if (!w || seen.has(key) || hasRunOfThree(w) || ![...w].some(isVowel)) return;
    seen.add(key);
    out.push(capitalise(w));
  };
  const e = firstSyllableEnd(name);
  if (e >= 2 && e < n.length) {
    const stem = n.slice(0, e).join("");
    const stemChars = [...stem];
    const last = stemChars[stemChars.length - 1].toLowerCase();
    const prev = stemChars[stemChars.length - 2].toLowerCase();
    if (!isVowel(last) && isVowel(prev)) {
      add(stem + last + "y");
      add(stem + last + "ie");
    } else if (isVowel(last) && !isVowel(n[e].toLowerCase())) {
      const nextCons = n[e].toLowerCase();
      if (e + 1 < n.length && isVowel(n[e + 1])) {
        add(stem + nextCons + "i");
      }
    }
  }
  return out;
}

/** The blends the strict splice rules cannot reach: the pet-name family, the
 * short forms, and the "first name + first letter of the second" pair. They
 * are what a real list of couple-name candidates contains, so the tool shows
 * them too — each with the splice that built it. */
function extraBlends(a: string, b: string): Blend[] {
  const out: Blend[] = [];
  const push = (word: string, parts: string[], why: string, score: number) => {
    if (!word || hasRunOfThree(word)) return;
    out.push({ word: capitalise(word), parts, why, score });
  };
  for (const name of [a, b]) {
    for (const form of petForms(name)) {
      push(form, [form], `a pet-name form of “${name.toLowerCase()}”`, 2);
    }
    for (const ending of NICK_ENDINGS) {
      push(`${name}${ending}`, [name, ending], `“${name.toLowerCase()}” with the ending “${ending}”`, 1.5);
    }
  }
  // "Ben & Jen", "Ben-Jen": the pair written side by side, which is how a
  // couple signs its own email and its guest list.
  push(`${a}&${b}`, [a, b], "both names, side by side", 1);
  push(`${a}-${b}`, [a, b], "both names, side by side", 0.5);
  return out;
}

export function blendCandidates(
  rawNames: string[],
  style: ResultStyle = "all",
  limit = 54,
): { candidates: Candidate[]; layers: Record<BlendCategory, Candidate[]> } {
  const names = rawNames.map(normalizeName).filter((n) => [...n].length >= 2);
  const first = names[0] ?? "";
  const second = names[1] ?? "";
  const blends = blendNames(names, style === "nickname" ? "couple" : style === "ship" ? "fandom" : "couple", 90);
  if (names.length >= 2) blends.push(...extraBlends(names[0], names[1]));

  const candidates: Candidate[] = [];
  const seen = new Set<string>();
  for (const blend of blends) {
    const key = blend.word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    candidates.push({
      word: blend.word,
      parts: blend.parts,
      category: categorise(blend, first, second),
      splice: spliceOf(blend.parts),
      why: blend.why,
      score: blend.score,
    });
  }

  // The style narrows what the visitor asked for: hashtags are phrases, the
  // nickname family keeps the short pet-name forms, the ship family keeps
  // the tight fandom splices.
  let kept = candidates;
  if (style === "hashtag") {
    kept = candidates.filter((c) => c.category !== "funny");
  } else if (style === "nickname") {
    kept = candidates.filter((c) => c.category === "funny" || c.category === "name-like");
  } else if (style === "ship") {
    kept = candidates.filter((c) => c.category !== "couple-like" || c.parts[0].length <= 4);
  }

  const finalCandidates = [...kept].sort((a, b) => b.score - a.score).slice(0, limit);
  const layers: Record<BlendCategory, Candidate[]> = {
    "name-like": [],
    "couple-like": [],
    funny: [],
  };
  for (const candidate of finalCandidates) layers[candidate.category].push(candidate);
  return { candidates: finalCandidates, layers };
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

/** A rough spoken-out form: "Benjifer" → "ben-JI-fer". Naive but honest —
 * the UI calls it a guide, not a pronunciation. */
export function pronunciation(word: string): string {
  const trimmed = (word || "").trim();
  if (!trimmed) return "";
  // Non-Latin scripts (without Latin vowels) or words with punctuation/spaces: return unchanged.
  if (!/^[\p{L}\p{M}]+$/u.test(trimmed)) return trimmed;
  const chars = [...trimmed];
  if (!chars.some(isVowel)) return trimmed;
  const lower = chars.map((c) => c.toLocaleLowerCase("en"));
  const groups: Array<[number, number]> = [];
  let i = 0;
  while (i < lower.length) {
    if (isVowel(lower[i])) {
      const start = i;
      while (i < lower.length && isVowel(lower[i])) i++;
      groups.push([start, i - 1]);
    } else {
      i++;
    }
  }
  const starts = [0];
  for (let g = 1; g < groups.length; g++) {
    const gap = groups[g][0] - groups[g - 1][1] - 1;
    // A single consonant opens the next syllable ("tra-vis"); a cluster splits
    // before its last consonant ("ben-ni-fer").
    starts.push(gap === 0 ? groups[g][0] : groups[g][0] - 1);
  }
  const parts: string[] = [];
  for (let s = 0; s < starts.length; s++) {
    const from = starts[s];
    const to = s + 1 < starts.length ? starts[s + 1] : lower.length;
    const part = lower.slice(from, to).join("");
    if (part) parts.push(part);
  }
  if (parts.length <= 1) return lower.join("");
  // English two-syllable names usually stress the first syllable; longer
  // blends typically stress the penultimate syllable.
  const stress = parts.length === 2 ? 0 : parts.length - 2;
  return parts
    .map((p, idx) => (idx === stress ? p.toLocaleUpperCase("en") : p))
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
    const aChars = [...a];
    const bChars = [...b];
    const shortA = aChars.length <= 3 ? a : aChars.slice(0, 3).join("");
    const shortB = bChars.length <= 3 ? b : bChars.slice(0, 3).join("");
    for (const suffix of PET_SUFFIXES.slice(0, 6)) {
      push(capitalise(shortA + suffix), "pet-name");
      push(capitalise(shortB + suffix), "pet-name");
    }
  }
  if (style === "all" || style === "initials") {
    const aInit = [...a][0] ?? "";
    const bInit = [...b][0] ?? "";
    push(`${aInit} & ${bInit}`, "initials");
    push(`${bInit} + ${aInit}`, "initials");
    push(`${aInit}${bInit}`, "initials");
    push(`${aInit}&${bInit}`, "initials");
  }
  if (style === "all" || style === "social-handle") {
    const la = a.toLowerCase();
    const lb = b.toLowerCase();
    push(`${la}${lb}`, "social-handle");
    push(`${la}.${lb}`, "social-handle");
    push(`${la}_${lb}`, "social-handle");
    push(`${la}and${lb}xo`, "social-handle");
    push(`${[...la].slice(0, 4).join("")}${[...lb].slice(0, 4).join("")}hq`, "social-handle");
  }
  if (style === "all" || style === "ship-name") {
    push(`${a} & ${b}`, "ship-name");
    push(`${b} & ${a}`, "ship-name");
    push(`${a}and${b}`, "ship-name");
    push(`The ${[...a].slice(0, Math.min(4, [...a].length)).join("")}s`, "ship-name");
    push(`Team ${[...a].slice(0, 2).join("")}${[...b].slice(0, 2).join("")}`, "ship-name");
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
    const clean = tag.replace(/[^\p{L}\p{M}0-9]/gu, "");
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) return;
    seen.add(key);
    const chars = [...clean];
    out.push({ tag: `#${chars[0].toLocaleUpperCase("en")}${chars.slice(1).join("")}`, pattern });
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
