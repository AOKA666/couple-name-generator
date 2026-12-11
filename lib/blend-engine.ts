/**
 * The blend engine: two (or more) names, cut and joined into one name people
 * would actually use.
 *
 * A couple name is made of two pieces:
 *
 *   head — the front of the first name, cut at the end of one of its syllables
 *          ("Maria" gives "Mar" and "Mari"; "Ben" gives "Ben")
 *   tail — a piece of the second name, in one of three shapes
 *            syllable — from a syllable start on ("Jennifer" gives "nifer")
 *            front    — the name from its second syllable on, or the name
 *                      minus its first letter ("Elena" gives "lena"), used
 *                      when the head ends on a vowel so the two vowels meet
 *                      and only one is said
 *            prefix   — the second name's opening sound ("Elena" gives "el",
 *                      "Noah" gives "no"), used when the head ends on a
 *                      consonant or a different vowel ("Mari" + "el" = "Mariel")
 *
 * Every candidate is scored by a small sum of bounded signals, so a join is
 * never rewarded merely for being long.
 */

export type SpliceForm = "syllable" | "front" | "prefix";

export type Preset = "couple" | "fandom" | "friends" | "wedding";

export type Blend = {
  word: string;
  parts: string[];
  score: number;
  why: string;
  form: SpliceForm;
};

const VOWELS = new Set(["a", "e", "i", "o", "u", "y"]);

export function isVowel(ch: string): boolean {
  return VOWELS.has(ch.toLowerCase());
}

/** Vowel groups in a name: each is [start, end] (end exclusive). */
function vowelGroups(name: string): [number, number][] {
  const groups: [number, number][] = [];
  const n = [...name];
  let start = -1;
  for (let i = 0; i < n.length; i++) {
    if (isVowel(n[i])) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      groups.push([start, i]);
      start = -1;
    }
  }
  if (start >= 0) groups.push([start, n.length]);
  return groups;
}

/** Where each syllable of a name starts. */
export function syllableStarts(name: string): number[] {
  const n = [...name];
  const groups = vowelGroups(name);
  if (!groups.length) return [0];
  const starts: number[] = [0];
  for (let g = 1; g < groups.length; g++) {
    const gap = groups[g][0] - groups[g - 1][1] - 1;
    starts.push(gap <= 1 ? groups[g - 1][1] + 1 : groups[g][0]);
  }
  return starts;
}

/** Where each syllable of a name ends (exclusive index). */
export function syllableEnds(name: string): number[] {
  const n = [...name];
  const groups = vowelGroups(name);
  if (!groups.length) return [n.length];
  const ends: number[] = [];
  for (let g = 0; g < groups.length; g++) {
    if (g + 1 >= groups.length) {
      // The last syllable ends where its vowel group ends — no trailing letter
      // to hand on to the next syllable.
      ends.push(groups[g][1]);
      continue;
    }
    const gap = groups[g + 1][0] - groups[g][1] - 1;
    ends.push(gap <= 1 ? groups[g][1] + 1 : groups[g][0]);
  }
  return ends;
}

function firstSyllableEnd(name: string): number {
  const starts = syllableStarts(name);
  return starts.length > 1 ? starts[1] : [...name].length;
}

/**
 * The consonant cluster that opens the syllable starting at `index`.
 */
function onsetAt(name: string, index: number): string {
  const chars = [...name];
  let i = index;
  while (i > 0 && !isVowel(chars[i - 1]) && !isVowel(chars[i])) i--;
  if (i >= index) return "";
  return chars.slice(i, index).join("");
}

/**
 * The heads the engine may cut from the first name.
 *
 * A name is cut at the end of one of its syllables, and one cut earlier: a
 * head that keeps the name's opening consonant-vowel sound ("Mari" out of
 * "Maria") is the everyday way a couple name is made, so it has to be
 * available even when the syllable boundary falls later.
 *
 * A head of two letters is left out — "Ma" plus another name reads as two
 * names stuck on rather than as one blended name.
 */
export function headCuts(name: string): string[] {
  const n = [...name];
  const total = n.length;
  const out: string[] = [];
  const push = (cut: string) => {
    if (cut.length >= 3) out.push(cut);
  };
  for (const end of syllableEnds(name)) {
    push(n.slice(0, end).join(""));
    // One letter earlier than the syllable end keeps the name's own opening
    // sound inside the head ("Maria" → "Mar" and "Mari").
    if (end - 1 >= 3) push(n.slice(0, end - 1).join(""));
  }
  // A name whose last letter is a soft "a" or "e" is said without it, so the
  // cut that leaves it out is the one people actually use: "Maria" → "Mari",
  // "Sophia" → "Sophi", "Priya" → "Priy". The name's last syllable is kept.
  const last = n[total - 1];
  if (total >= 4 && (last === "a" || last === "e")) {
    const soft = n.slice(0, total - 1).join("");
    // Only when the soft letter closes the name's last syllable, so the cut
    // still reads as a whole sound ("Maria" → "Mari", but not "Aria" → "Ari"
    // where the "a" is the name's own vowel).
    const cut = syllableEnds(soft);
    if (cut.length && cut[cut.length - 1] === soft.length) push(soft);
  }
  return [...new Set(out)];
}

/**
 * The heads a splice may use. A head that keeps the whole name is only useful
 * when the name is short ("Ben", "Max"), because a six-letter head in front of
 * another name reads as two names written together.
 */
export function spliceHeads(name: string): string[] {
  const total = [...name].length;
  const out: string[] = [];
  for (const cut of headCuts(name)) {
    // Keeping the whole first name in the head leaves the blend a mouthful
    // ("Maria" + "el" -> "Mariael"). A short name is fine whole ("Ben"); a
    // longer one is not.
    if (cut.length >= total && total > 4) continue;
    out.push(cut);
  }
  // A name whose syllables are all one letter ("Ann") still offers the whole
  // name, because there is no shorter cut that keeps a syllable.
  if (!out.length && total >= 2) out.push(name);
  return [...new Set(out)];
}

/**
 * The syllable tails: the second name from one of its syllable starts onward.
 * The name's own first syllable is offered too when the first syllable is
 * short, because "Kim" has no later syllable to cut and "Kiman" is a name
 * people write.
 */
export function tailCuts(name: string): string[] {
  const n = [...name];
  const out: string[] = [];
  const starts = syllableStarts(name);
  for (const start of starts) {
    const cut = n.slice(start).join("");
    if (cut.length < 2) continue;
    if (start === 0) {
      // The whole name as a tail: only when the name is short enough that the
      // result still reads as one name.
      if (cut.length <= 4) out.push(cut);
      continue;
    }
    out.push(cut);
  }
  return [...new Set(out)];
}

/**
 * The prefix tails: the second name's opening sound — its onset cluster plus
 * its first vowel, and, when that is only one letter, the vowel plus the next
 * consonant so the piece still carries two sounds.
 *
 *   "Elena" gives "el"   (vowel-initial: "e" plus the next consonant)
 *   "Noah"  gives "no"
 *   "Chris" gives "chri"
 */
export function prefixPieces(name: string): string[] {
  const n = [...name];
  const out: string[] = [];
  const groups = vowelGroups(name);
  if (!groups.length) return [];
  const firstVowel = groups[0][0];
  // The onset cluster sits immediately before the first vowel ("Taylor" →
  // "t"), so it is read from the position in front of the vowel, not from the
  // vowel's own index.
  const onset = onsetBefore(name, firstVowel);
  const start = firstVowel - onset.length;
  let opening = n.slice(start, firstVowel + 1).join("").toLowerCase();
  if (opening.length < 2) {
    // A vowel-initial name ("Elena"): take the vowel and the consonant that
    // starts the next syllable, so the piece is a sound and not a letter.
    const next = n.slice(firstVowel + 1).findIndex((c) => !isVowel(c));
    if (next >= 0) {
      const at = firstVowel + 1 + next;
      opening = n.slice(firstVowel, at + 1).join("").toLowerCase();
    }
  }
  if (opening.length >= 2) out.push(opening);
  // A name that starts with a vowel can also lend its first two sounds with
  // the consonant that follows ("Elena" → "ele").
  const secondVowel = groups.find((g) => g[0] > firstVowel);
  if (secondVowel && opening.length >= 2 && n.length >= 4) {
    const two = n.slice(firstVowel, secondVowel[1]).join("").toLowerCase();
    if (two.length >= 3) out.push(two);
  }
  return [...new Set(out)];
}

/**
 * The consonant cluster immediately in front of the vowel at `vowelIndex`:
 * "Taylor" gives "t", "Chris" gives "ch". A name that begins with a vowel has
 * no onset and gives "".
 */
function onsetBefore(name: string, vowelIndex: number): string {
  const chars = [...name];
  let i = vowelIndex;
  while (i > 0 && !isVowel(chars[i - 1])) i--;
  return chars.slice(i, vowelIndex).join("");
}

/**
 * The front tails: the second name minus its first letter ("Elena" gives
 * "lena"), and the second name from its second syllable on ("Elena" gives
 * "ena"). Used when the head ends on a vowel, so the two vowels meet and one
 * of them is said once — "Ann" + "abel" = "Annabel".
 */
export function frontTails(name: string): string[] {
  const lower = name.toLowerCase();
  const out: string[] = [];
  const starts = syllableStarts(name);
  for (const start of starts) {
    if (start === 0) continue;
    const cut = lower.slice(start);
    if (cut.length >= 2) out.push(cut);
  }
  if (lower.length >= 3) out.push(lower.slice(1));
  return [...new Set(out)];
}

/** The junction between two pieces: how the sounds meet. */
function junctionBonus(end: string, start: string): { score: number; why: string } {
  const lastCh = end.slice(-1).toLowerCase();
  const firstCh = start[0].toLowerCase();
  if (lastCh === firstCh) {
    return { score: 2, why: `the doubled “${lastCh}”` };
  }
  if (!isVowel(lastCh) && isVowel(firstCh)) {
    // A consonant followed by a vowel is easy to say, but it also strands the
    // first name's last consonant in the middle of the word ("Mar" + "ele" =
    // "Marele"). It is a decent join, not a great one.
    return { score: 1.5, why: `the “${lastCh}${firstCh}” junction` };
  }
  if (isVowel(lastCh) && !isVowel(firstCh)) {
    // A vowel followed by a consonant is the cleanest join of all: the first
    // name's sound finishes and the second name's starts ("Ben" + "nifer" =
    // "Bennifer").
    return { score: 2, why: `the “${lastCh}${firstCh}” junction` };
  }
  return { score: 0.5, why: `the “${lastCh}${firstCh}” junction` };
}

/**
 * A blend should read like a name: five to nine letters is the range people
 * use for a nickname, a ship name or a couple name.
 */
function lengthScore(word: string): number {
  const len = [...word].length;
  if (len < 4 || len > 12) return -10;
  if (len <= 5) return 1;
  if (len <= 9) return 3;
  if (len <= 11) return 0.5;
  return -2;
}

/**
 * Real couple names keep the front of the first name short — "Ben" in
 * Bennifer, "Tay" in Tayvis. A whole six-letter first name almost never makes
 * a name people use.
 */
function headScore(head: string): number {
  const len = [...head].length;
  if (len <= 2) return -4;
  if (len <= 4) return 1.5;
  if (len === 5) return 0.5;
  if (len === 6) return -1;
  return -3;
}

/**
 * A tail should be short enough that the second name is still recognisable
 * but long enough to be a piece of it. A one-letter tail is a letter, not a
 * piece of a name.
 */
function tailScore(tail: string): number {
  const len = [...tail].length;
  if (len <= 1) return -4;
  if (len <= 3) return 1.5;
  if (len <= 5) return 1;
  if (len <= 7) return -1;
  return -4;
}

/** Does the word read like one name? A word with three letters in a row is
 * a typo, not a name. */
export function hasRunOfThree(word: string): boolean {
  const w = word.toLowerCase();
  for (let i = 0; i + 2 < w.length; i++) {
    if (w[i] === w[i + 1] && w[i] === w[i + 2]) return true;
  }
  return false;
}

/**
 * A blend that repeats a letter where a person would not ("Lialivia",
 * "Sophhan") reads as a typo, not as a name. A single doubled letter in the
 * middle of a word is fine ("Annabel", "Bennifer") — people write those.
 */
function doubledLetterPenalty(word: string): number {
  const w = word.toLowerCase();
  let penalty = 0;
  for (let i = 1; i + 1 < w.length; i++) {
    if (w[i] === w[i - 1] && !isVowel(w[i - 1])) penalty += 4;
  }
  return penalty;
}

/** An awkward cluster of three consonants in a row ("Chrisdan" is fine, but
 * "Traviki" is not) — a blend with a hard cluster in the middle reads wrong. */
function clusterPenalty(word: string): number {
  const w = word.toLowerCase();
  let run = 0;
  let penalty = 0;
  for (const ch of w) {
    if (!isVowel(ch)) {
      run += 1;
      if (run === 3) penalty += 3;
    } else {
      run = 0;
    }
  }
  return penalty;
}

/**
 * How the two pieces of a blend met. The score is a small sum of bounded
 * signals — never a pile of bonuses, because a pile rewards joins that are
 * merely long. Every signal is about one thing: does this word read as one
 * name that carries a piece of each person.
 */
export function spliceScore(
  first: string,
  head: string,
  second: string,
  tail: string,
  at: number,
  preset: Preset,
  form: SpliceForm,
): { word: string; score: number; why: string } {
  const word = head + tail;
  const j = junctionBonus(head, tail);
  let score = j.score + lengthScore(word) + headScore(head) + tailScore(tail);

  const headEndsOnVowel = isVowel(head.slice(-1));
  const tailStartsOnVowel = isVowel(tail[0]);
  const headLen = [...head].length;
  const tailLen = [...tail].length;

  const headIsPrefixOfFirst = first.toLowerCase().startsWith(head.toLowerCase());
  const tailIsPrefixOfSecond = second.toLowerCase().startsWith(tail.toLowerCase());

  if (form === "syllable") {
    // The tail must start where a syllable of the second name starts, or the
    // join cuts a sound in half ("ifer" out of "Jennifer").
    if (!syllableStarts(second).includes(at)) score -= 8;
    else if (at === firstSyllableEnd(second)) score += 2.5;
  }

  if (form === "front") {
    // The second name's first letter is dropped because its vowel is already
    // spoken by the head: "Ann" + "abel" = "Annabel". The join is good when
    // the head ends on a vowel, so the two vowels meet and only one is said.
    if (headEndsOnVowel) score += 2.5;
    else score -= 4;
    // The tail is the second name's back half; it must be short enough to
    // stay a piece of that name rather than the name itself.
    if (tailLen > 5) score -= 3;
    if (!headIsPrefixOfFirst) score -= 1;
  }

  if (form === "prefix") {
    // Both halves keep their own opening sound, so the word only reads as one
    // name when the two halves meet where a name would meet a name.
    if (headEndsOnVowel && tailStartsOnVowel) {
      // Two different vowels: both are said, and the word carries both
      // names' openings — "Mari" + "el" = "Mariel". This is the everyday way
      // a couple name is made, so it outranks a merely-easy join.
      if (head.slice(-1).toLowerCase() === tail[0].toLowerCase()) score -= 1.5;
      else score += 6;
      // A prefix piece longer than three letters keeps so much of the second
      // name that the two names are merely written next to each other
      // ("Maria" + "aria" = "Mariaaria" reads as two names).
      if (tailLen > 3) score -= 5;
      // The head has to be a real piece of the first name, not a stub of it.
      if (headLen < 3) score -= 4;
    } else if (headEndsOnVowel) {
      // The head ends on a vowel and the tail starts with a consonant, so the
      // tail is spoken cleanly after it: "Ben" + "nifer" = "Bennifer".
      score += 1;
    } else {
      // A head that ends on a consonant strands that consonant in the middle
      // of the word ("Mar" + "ele" = "Marele").
      score -= 2;
    }
    if (headIsPrefixOfFirst && tailIsPrefixOfSecond && tailLen <= 3) score += 1;
  }

  // A head that ends a whole syllable of its own name keeps that name's sound
  // intact, which is what makes the result read as a name rather than as two
  // names chopped up.
  if (syllableEnds(first).includes(headLen)) score += 1.5;

  // The everyday couple-name join: a head that carries a full syllable and a
  // short tail that keeps the second name's opening sound.
  if (headEndsOnVowel && tailLen <= 3 && tailIsPrefixOfSecond) score += 2;

  if (preset === "fandom") {
    score += 1; // ship names favour tight splices
    // The form real ship names take: the first name's first syllable, then the
    // second name whole from its own second syllable on (Ben + nifer).
    if (headLen === firstSyllableEnd(first) && at === firstSyllableEnd(second)) score += 1.5;
  } else if (preset === "couple") {
    // Couple names keep more of both people: a longer word reads as two of them.
    if (tailLen >= 3 && [...word].length >= 6) score += 1;
  } else if (preset === "friends") {
    // Friend names stay short enough to shout across a room.
    if ([...word].length <= 6) score += 1;
  } else if ([...word].length >= 6 && [...word].length <= 9) {
    score += 1; // a wedding name should read like a name on a place card
  }

  score -= doubledLetterPenalty(word);
  score -= clusterPenalty(word);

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
  const add = (word: string, parts: string[], score: number, why: string, form: SpliceForm) => {
    const lower = word.toLowerCase();
    if (seen.has(lower) || hasRunOfThree(word)) return;
    if ([...word].length < 4 || [...word].length > 12) return;
    seen.add(lower);
    out.push({ word: capitalise(word), parts, score, why, form });
  };
  for (let i = 0; i < names.length; i++) {
    for (let k = 0; k < names.length; k++) {
      if (i === k) continue;
      const a = names[i];
      const b = names[k];
      // Syllable splices: the everyday way two names meet when one ends in a
      // vowel and the other starts with one ("Ben" + "nifer", "Tay" + "vis").
      for (const head of spliceHeads(a)) {
        for (const tail of tailCuts(b)) {
          if (!head || !tail) continue;
          const at = b.toLowerCase().indexOf(tail.toLowerCase());
          if (at < 0) continue;
          const { word, score, why } = spliceScore(a, head, b, tail, at, preset, "syllable");
          add(word, [capitalise(head), tail.toLowerCase()], score, why, "syllable");
        }
      }
      // Front splices: the tail keeps the second name's own sound but drops
      // its first letter, because that letter's vowel is already spoken by
      // the head ("Ann" + "abel" = "Annabel").
      for (const head of spliceHeads(a)) {
        if (!isVowel(head.slice(-1))) continue;
        for (const tail of frontTails(b)) {
          if (!head || !tail) continue;
          const { word, score, why } = spliceScore(a, head, b, tail, head.length, preset, "front");
          add(word, [capitalise(head), tail.toLowerCase()], score, why, "front");
        }
      }
      // Prefix splices: keep the front of the first name and the front of the
      // second ("Mari" + "el" = "Mariel"), the everyday way two names meet.
      for (const head of spliceHeads(a)) {
        for (const tail of prefixPieces(b)) {
          if (!head || !tail) continue;
          const { word, score, why } = spliceScore(a, head, b, tail, head.length, preset, "prefix");
          add(word, [capitalise(head), tail.toLowerCase()], score, why, "prefix");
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
      return len >= 5 && len <= 8 && b.score >= 5;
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
    current += ch;
    if (isVowel(ch)) {
      seenVowelInSyllable = true;
    } else if (seenVowelInSyllable) {
      syllables.push(current);
      current = "";
      seenVowelInSyllable = false;
    }
  }
  if (current) syllables.push(current);
  const parts = syllables.filter(Boolean);
  if (parts.length <= 1) return lower;
  return parts
    .map((p, i) => (i === 1 ? p.toLocaleUpperCase("en") : p))
    .join("-");
}

/** Clean a name the visitor typed: trim, collapse spaces, drop anything that
 * is not a letter, an apostrophe or a hyphen. */
export function normalizeName(raw: string): string {
  return raw
    .trim()
    .replace(/[\s ]+/g, " ")
    .replace(/[^A-Za-zÀ-ÿ'’-]/g, "")
    .replace(/^['’-]+|['’-]+$/g, "");
}

export type NameProblem = "letters" | "short" | "same";

/** Are these two names usable? The raw text is checked, so "R2D2" is refused
 * for its numbers rather than for what survives normalisation. */
export function checkNames(a: string, b: string): { ok: boolean; error?: NameProblem } {
  const rawA = a.trim();
  const rawB = b.trim();
  if (!rawA && !rawB) return { ok: false };
  const one = normalizeName(rawA);
  const two = normalizeName(rawB);
  if (rawA && /[0-9]/.test(rawA)) return { ok: false, error: "letters" };
  if (rawB && /[0-9]/.test(rawB)) return { ok: false, error: "letters" };
  if (rawA && /[^\p{L}\s'’-]/u.test(rawA)) return { ok: false, error: "letters" };
  if (rawB && /[^\p{L}\s'’-]/u.test(rawB)) return { ok: false, error: "letters" };
  if (!one && rawA) return { ok: false, error: "letters" };
  if (!two && rawB) return { ok: false, error: "letters" };
  if (one && [...one].length < 2) return { ok: false, error: "short" };
  if (two && [...two].length < 2) return { ok: false, error: "short" };
  if (one && two && one.toLowerCase() === two.toLowerCase()) return { ok: false, error: "same" };
  return { ok: true };
}
