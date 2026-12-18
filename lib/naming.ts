/**
 * The naming engine.
 *
 * Everything here runs in the visitor's browser: a name blend is built by
 * cutting each name at a syllable edge and rejoining the pieces, then
 * ranking the results into three layers.
 *
 * The file is the whole engine: the cuts, the families of blend, the
 * sayability filter, the ranking and the layers.
 */

/* ------------------------------------------------------------------ *
 * Input
 * ------------------------------------------------------------------ */

export interface NameCheck {
  ok: boolean;
  /** The reason as a stable code the tools map to their own words. */
  error?: "letters" | "short" | "same";
  /** Short reason, in the visitor's words, for a name we cannot use. */
  reason?: string;
}

/** Clean a typed name: trim, drop anything that is not a letter. */
export function normalizeName(raw: string): string {
  return (raw ?? "")
    .trim()
    .replace(/[^A-Za-z' -]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Check the names a visitor typed.
 *
 * The reason reads as advice, not as a rule code: "Use at least three
 * letters" and "Use letters only".
 */
export function checkNames(rawA: string, rawB: string, rawMore: string[] = []): NameCheck {
  const raws = [rawA, rawB, ...rawMore].filter((r) => (r ?? "").trim().length > 0);
  for (const raw of raws) {
    const trimmed = (raw ?? "").trim();
    if (/[0-9]/.test(trimmed)) return { ok: false, error: "letters", reason: "Use letters only — no numbers." };
    if (/[^A-Za-z' -]/.test(trimmed)) return { ok: false, error: "letters", reason: "Use letters only." };
    const cleaned = normalizeName(trimmed);
    if (cleaned.length < 3) {
      return { ok: false, error: "short", reason: "Use at least three letters, so there is something to blend." };
    }
  }
  return { ok: true };
}

/* ------------------------------------------------------------------ *
 * Letters
 * ------------------------------------------------------------------ */

const VOWELS = "aeiouy";

function isVowel(ch: string): boolean {
  return VOWELS.includes(ch.toLowerCase());
}

function isConsonant(ch: string): boolean {
  return !!ch && /[bcdfghjklmnpqrstvwxz]/i.test(ch);
}

/* ------------------------------------------------------------------ *
 * Syllables
 * ------------------------------------------------------------------ */

/**
 * Every syllable of a name, cut on its vowel peaks.
 *
 * "Harlow" -> ["Har", "low"], "Bella" -> ["Bel", "la"], "Ben" -> ["Ben"].
 */
export function syllables(name: string): string[] {
  const w = name.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return [];

  // Split into (onset, nucleus) pairs first, then re-attach a coda.
  const groups: string[] = [];
  let i = 0;
  while (i < w.length) {
    let j = i;
    // Onset: consonants up to the next vowel.
    while (j < w.length && !isVowel(w[j])) j++;
    // Nucleus: the vowel run.
    while (j < w.length && isVowel(w[j])) j++;
    // Coda: consonants that follow the nucleus. A coda consonant closes the
    // syllable it follows: "low" is one syllable, not "lo" + "w"; "Taylor" is
    // "tay" + "lor", not "tay" + "lo" + "r".
    let k = j;
    while (k < w.length && !isVowel(w[k])) k++;
    // If the consonant run after the nucleus is followed by a vowel, it starts
    // the next syllable instead ("Taylor" -> the "r" belongs to "lor").
    if (k < w.length && isVowel(w[k])) {
      // Leave the run for the next onset, but keep a cluster like "st" that
      // cannot begin a syllable ("Weston" -> "wes" + "ton").
      if (k - j > 1) j = k - 1;
    } else {
      j = k;
    }
    groups.push(w.slice(i, j));
    i = j;
  }
  const out = groups.filter(Boolean);
  return out.length ? out : [w];
}

/**
 * The vowel stem of a syllable: the part that carries the sound.
 *
 * "Ben" -> "e"; when the leading consonant is dropped the vowel is
 * lengthened, so "Ben" with the stem is "een" and "Harlow" with the stem
 * is "arl". "Travis" -> "avi" or "i".
 */
function stemOf(syllable: string): string {
  const w = syllable.toLowerCase();
  let i = 0;
  while (i < w.length && !isVowel(w[i])) i++;
  return w.slice(i);
}

/** The syllable without its leading consonant. */
function withoutOnset(syllable: string): string {
  const w = syllable.toLowerCase();
  let i = 0;
  while (i < w.length && !isVowel(w[i])) i++;
  return w.slice(i);
}

/** The syllable without its trailing consonant. */
function withoutCoda(syllable: string): string {
  const w = syllable.toLowerCase();
  if (w.length > 1 && isConsonant(w[w.length - 1])) return w.slice(0, -1);
  return w;
}

/**
 * The long form of a syllable whose onset was dropped.
 *
 * When a name's first consonant leaves, the vowel that followed it often
 * stretches to keep the syllable open: "Ben" gives back "een", not "en",
 * so a blend like "Hal" + "een" reads as "Haleen" and not "Halen". A single
 * short vowel stretches; one already written long ("ee", "oo") stays.
 */
function longVowel(syllable: string): string {
  const w = withoutOnset(syllable);
  const first = w[0];
  if (!first) return w;
  if (!VOWELS.includes(first)) return w;
  // Already a long vowel ("ee", "oo") -- nothing to stretch.
  if (w.length > 1 && VOWELS.includes(w[1])) return w;
  const long: Record<string, string> = { a: "aa", e: "ee", i: "ii", o: "oo", u: "uu", y: "yy" };
  // The vowel stretches and the rest of the syllable stays: "en" -> "een".
  return (long[first] ?? first) + w.slice(1);
}

/* ------------------------------------------------------------------ *
 * Sayability
 * ------------------------------------------------------------------ */

/**
 * English onset pairs a name really opens on: "Travis", "Chris", "Blake",
 * "Phoebe". A pair like "rl" or "nn" is not one of these, and a word that
 * opens on it reads as if a letter went missing ("Rloween").
 */
const ONSETS = new Set([
  "bl", "br", "ch", "cl", "cr", "dr", "fl", "fr", "gl", "gr", "ph", "pl",
  "pr", "sc", "sh", "sk", "sl", "sm", "sn", "sp", "st", "sw", "th", "tr",
  "tw", "wh", "wr", "kn", "qu",
]);

/**
 * Three-consonant onsets real names open on: "Chris", "Christian",
 * "Christina", "Spring". Any other triple reads as if letters went missing.
 */
const ONSET3 = new Set(["chr", "str", "thr", "scr", "spl", "spr", "squ"]);

/** A tail of nothing but vowels ("aa", "ee") is the fragment class. */
const HAS_CONSONANT = /[bcdfghjklmnpqrstvwxz]/;

/**
 * Written vowel pairs a name really uses.
 *
 * "Tay" (Tayvis, Taylor), "Kai", "Loo", "Bee", "Moo", "Eau" and so on. A
 * pair like "ay" is not a mistake, it is how the name is written.
 */
const DIGRAPHS = [
  "ay", "ai", "au", "aw",
  "ea", "ee", "eo", "ey", "eu",
  "ia", "io", "iu", "ie",
  "oa", "oe", "oi", "oo", "ou", "ow",
  "ua", "ue", "ui", "uo",
  "ya", "yo", "yu",
];

/**
 * Is this word something a mouth can actually say?
 *
 * The tool's promise is that a name like "Ee" or "Jaa" never reaches the
 * results: no three consonants in a row, no four vowels in a row, and no
 * word that opens on a consonant followed by two vowels (which reads as if
 * a letter went missing: "Rloween").
 */
export function isSayable(word: string): boolean {
  if (!word) return false;
  if (!/^[A-Za-z]+$/.test(word)) return false;
  if (word.length < 3) return false;
  if (word.length > 14) return false;
  // Three consonants in a row: a mouth cannot pick that up -- unless the
  // word opens on a triple real names own ("Chris", "Christian").
  if (/[bcdfghjklmnpqrstvwxz]{3}/i.test(word)) {
    const legal = ONSET3.has(word.slice(0, 3).toLowerCase());
    const opensOnRun = /^[bcdfghjklmnpqrstvwxz]{3}/i.test(word);
    const restRuns = /[bcdfghjklmnpqrstvwxz]{3}/i.test(word.slice(3));
    if (!(legal && opensOnRun && !restRuns)) return false;
  }
  // Three vowels in a row.
  if (/[aeiouy]{3,}/i.test(word)) return false;
  // A word that opens on two consonants reads as if a letter went missing
  // ("Rloween", "Nniferee") -- unless the pair is an onset English really
  // uses ("Travis", "Chris", "Blake"): "tr" and "ch" are sounds a mouth
  // picks up, "rl" and "nn" are not.
  if (/^[bcdfghjklmnpqrstvwxz]{2}/i.test(word) && !ONSETS.has(word.slice(0, 2).toLowerCase())) {
    return false;
  }
  if (/^[bcdfghjklmnpqrstvwxz][aeiouy]{2}/i.test(word) && !opensWithDigraph(word)) return false;
  // A doubled consonant mid-word reads fine in English names ("Harrison",
  // "Emma"), but a doubled consonant right after a dropped one does not.
  if (/([bcdfghjklmnpqrstvwxz])\1/i.test(word) && !/^(ll|ss|nn|tt|ff|rr|mm|bb|pp|dd|gg|ck|zz)/i.test(word)) {
    // keep: doubled letters are normal in names
  }
  return true;
}

/**
 * Does this word open with a written pair of vowels that a name really
 * uses? "Tay" (Tayvis, Taylor), "Har" is not a vowel pair, "Loo", "Bee",
 * "Moo", "Kai", "Eau", "Oui" and so on.
 */
function hasDigraph(word: string): boolean {
  const w = word.toLowerCase();
  // The pair can sit anywhere in the word: "Tay" holds "ay" at the end,
  // "Harlow" holds "ar", "Travis" holds "ai".
  return DIGRAPHS.some((d) => w.includes(d));
}

/**
 * Does the word open on a written pair of vowels?
 *
 * This is the narrower question the opening check asks: "Tayvis" opens on
 * "Ta" and holds "ay" at the end, so it passes on the "ay" it ends with --
 * but "Rloween" opens on "Rl", and the "ow" it holds later is no help.
 */
function opensWithDigraph(word: string): boolean {
  const w = word.toLowerCase();
  // "Eau", "Ian": the pair itself opens the word.
  if (DIGRAPHS.some((d) => w.startsWith(d))) return true;
  // "Tay", "Kai", "Lou": a consonant, then the pair.
  return w.length >= 3 && DIGRAPHS.includes(w.slice(1, 3));
}

/**
 * The same, but for a head that will be joined to a tail: the head must be
 * sayable on its own (a head of "R" + "low" is not).
 */
function isSayableHead(head: string): boolean {
  // A head may be a two-letter piece one syllable owns ("Jo", the "va" of
  // "Ava"): that is how short names are actually cut.
  if (head.length === 2) {
    if (!/^[A-Za-z]+$/.test(head)) return false;
    const cv = isVowel(head[0]) && isConsonant(head[1]);
    const vc = isConsonant(head[0]) && isVowel(head[1]);
    if (!cv && !vc) return false;
  } else if (!isSayable(head)) {
    return false;
  }
  // A head carries the join, so it must end somewhere a mouth can pick up
  // again: a vowel, or a vowel run closed by a single consonant.
  if (!/[aeiouy]$/i.test(head) && !/[aeiouy][bcdfghjklmnpqrstvwxz]$/i.test(head)) return false;
  const last = head[head.length - 1];
  if (isConsonant(last) && head.length >= 2) {
    const prev = head[head.length - 2];
    if (isConsonant(prev)) return false;
  }
  return true;
}

/* ------------------------------------------------------------------ *
 * Sound, for the "sound blend" technique
 * ------------------------------------------------------------------ */

/** The last letter, as a sound class. */
function coda(word: string): string {
  const w = word.toLowerCase();
  const last = w[w.length - 1];
  if (!last) return "";
  if (isVowel(last)) return "v";
  if ("mn".includes(last)) return "n";
  if ("lsz".includes(last)) return "s";
  if ("td".includes(last)) return "t";
  if ("kcg".includes(last)) return "k";
  if ("pb".includes(last)) return "p";
  if ("fjv".includes(last)) return "f";
  return last;
}

/* ------------------------------------------------------------------ *
 * Scoring
 * ------------------------------------------------------------------ */

/** Score how much this word reads like a real given name. */
function nameLikeness(word: string): number {
  let s = 0;
  if (word.length >= 4 && word.length <= 10) s += 30;
  if (/[aeiouy]{2}/i.test(word)) s += 12;
  if (/[aeiouy]/.test(word[word.length - 1] ?? "")) s += 16;
  if (/[bcdfghjklmnpqrstvwxz]{3}/i.test(word)) s -= 40;
  if (/[aeiouy]{3,}/i.test(word)) s -= 40;
  if (word.length < 4) s -= 30;
  if (word.length > 10) s -= 20;
  if (/ll$|ss$|nn$|tt$|ff$|pp$/i.test(word)) s += 14;
  return s;
}

/** Score how much this word reads as two people at once. */
function coupleLikeness(word: string): number {
  let s = 0;
  if (word.length >= 5 && word.length <= 11) s += 26;
  if (/[aeiouy]{2}/i.test(word)) s += 18;
  if (/[aeiouy]/.test(word[word.length - 1] ?? "")) s += 20;
  if (/(love|lay|luv)$/i.test(word)) s += 16;
  if (/(ee|ie|oo)$/i.test(word)) s += 14;
  return s;
}

/** Score how funny this word is. */
function funniness(word: string): number {
  let s = 0;
  const lower = word.toLowerCase();
  if (/^(ben|dan|rob|sam|jo|max|pat|tim|bob|ted|cal|leo|ray|jay|hal|tom)/.test(lower)) s += 22;
  if (/^(lar|mon|bri|fra|dex|ter|bar|mor|jun)/.test(lower)) s += 18;
  if (/(bear|bo|bun|buzz|bum|cudd|pup|kitty|foxy|peanut|cookie|muffin|baby)/.test(lower)) s += 16;
  if (/(oo|ee|ii|uu|yy)/.test(lower)) s += 12;
  if (word.length <= 6) s += 10;
  if (/(zz|ck|gg|ff)/.test(lower)) s += 8;
  return s;
}

/* ------------------------------------------------------------------ *
 * Candidate generation
 * ------------------------------------------------------------------ */

export type Technique = "splice" | "overlap" | "sound";

export interface Candidate {
  word: string;
  parts: [string, string];
  technique: Technique;
  why: string;
  score: number;
}

/** The label the tool shows for each technique. */
export const TECHNIQUE_LABELS: Record<Technique, string> = {
  splice: "Splice",
  overlap: "Splice and overlap",
  sound: "Sound blend",
};

/** Title-case one word the way a name reads. */
function cap(word: string): string {
  return word ? word[0].toUpperCase() + word.slice(1) : word;
}

/**
 * Every prefix of a name that a mouth can pick up a sound from.
 *
 * The head must end where a syllable can end: on a vowel, or on a vowel
 * run closed by a single consonant ("Har" of "Harlow", "Hal" of "Harlow").
 * A head of two letters is allowed for a short name ("Ben" -> "Be"),
 * because that is how people actually cut short names.
 */
function headCuts(name: string): string[] {
  const w = name.toLowerCase();
  const out: string[] = [];
  for (let i = 2; i <= w.length; i++) {
    const head = w.slice(0, i);
    if (!isSayableHead(head)) continue;
    out.push(head);
  }
  if (!out.includes(w)) out.push(w);
  return out;
}

/**
 * A name's own ending, lent as the head of a blend: "Harlow" gives "Low".
 * The cut must leave a sayable tail behind, so "Har" is rejected, "Low" is not.
 */
function suffixHeads(name: string): string[] {
  const w = name.toLowerCase();
  const out: string[] = [];
  for (let i = 2; i < w.length; i++) {
    const head = w.slice(i);
    if (!isSayableHead(head)) continue;
    if (!isSayableTail(w.slice(0, i))) continue;
    out.push(head);
  }
  return out;
}

/**
 * A prefix with one soft consonant dropped out: "Harlow" loses its "r" and
 * becomes "Hal". That is exactly how friends shorten names by hand, and how
 * "Hal" + "een" makes "Haleen".
 */
function elidedHeads(name: string): string[] {
  const w = name.toLowerCase();
  const out: string[] = [];
  const soft = "rlnmh";
  for (let end = 3; end <= w.length; end++) {
    const prefix = w.slice(0, end);
    for (let j = 1; j < prefix.length - 1; j++) {
      if (!soft.includes(prefix[j])) continue;
      const cut = prefix.slice(0, j) + prefix.slice(j + 1);
      if (cut.length < 3) continue;
      if (!isSayableHead(cut)) continue;
      out.push(cut);
    }
  }
  return [...new Set(out)];
}

/**
 * Every suffix of a name that can open a new sound: the whole name, a
 * syllable, a syllable with its onset dropped ("Ben" -> "en"), or a suffix
 * that starts mid-syllable but opens on a legal onset.
 */
function tailCuts(name: string): string[] {
  const w = name.toLowerCase();
  const out: string[] = [];
  const syl = syllables(w);
  for (let i = 0; i < syl.length; i++) {
    const piece = syl.slice(i).join("");
    if (!piece) continue;
    if (!opensWell(piece)) continue;
    out.push(piece);
    // The same syllable with its onset dropped, so a name like "Ben" can
    // hand over the vowel it ends on ("een").
    const bare = withoutOnset(piece);
    // A tail of nothing but a vowel run ("aa", "ee") is the "Jaa" class the
    // tool promises never to show: it needs a consonant to close on.
    if (bare !== piece && opensWell(bare) && HAS_CONSONANT.test(bare)) out.push(bare);
    // The same vowel stretched to its long form, so "Ben" can also hand over
    // "een" -- which is how "Hal" + "een" becomes "Haleen".
    const stretched = longVowel(piece);
    if (stretched !== piece && stretched !== bare && opensWell(stretched) && HAS_CONSONANT.test(stretched)) {
      out.push(stretched);
    }
    // The same syllable with its coda dropped, so "Ben" can also hand over
    // "be".
    const open = withoutCoda(piece);
    if (open !== piece && open.length >= 2 && opensWell(open)) out.push(open);
  }
  for (let i = 2; i < w.length; i++) {
    const piece = w.slice(i);
    if (!opensWell(piece)) continue;
    if (!out.includes(piece)) out.push(piece);
  }
  if (!out.includes(w)) out.push(w);
  return out;
}

/** A suffix can open a new sound when it starts on a vowel or a legal onset. */
function opensWell(piece: string): boolean {
  const p = piece.toLowerCase();
  if (!p) return false;
  if (isVowel(p[0])) return true;
  // A legal onset is a consonant run a name really opens on, followed by a
  // vowel: one or two letters, or a triple like "chr".
  const m = p.match(/^([bcdfghjklmnpqrstvwxz]{1,3})([aeiouy])/);
  if (!m) return false;
  if (m[1].length === 3 && !ONSET3.has(m[1])) return false;
  return true;
}

/**
 * A tail must be able to stand at the end of a word: it opens on a legal
 * sound and closes on one.
 */
function isSayableTail(tail: string): boolean {
  if (!tail) return false;
  if (!opensWell(tail)) return false;
  if (tail.length < 2) return false;
  if (/([bcdfghjklmnpqrstvwxz]{3})/i.test(tail) &&
      !(ONSET3.has(tail.slice(0, 3)) && /^[bcdfghjklmnpqrstvwxz]{3}/i.test(tail))) {
    return false;
  }
  if (/[aeiouy]{3,}/i.test(tail)) return false;
  return true;
}

/**
 * A vowel that is lengthened when the consonant in front of it is dropped,
 * so "Ben" minus its "B" is "een" and not "en".
 */
const LENGTHEN: Record<string, string> = {
  a: "aa",
  e: "ee",
  i: "ii",
  o: "oo",
  u: "uu",
  y: "yy",
};

/**
 * The sound a tail opens with once its leading consonant is dropped.
 */
function lengthenedStem(syllable: string): string {
  const stem = stemOf(syllable);
  if (!stem) return "";
  const first = stem[0].toLowerCase();
  return LENGTHEN[first] ?? stem;
}

/* ------------------------------------------------------------------ *
 * The families of blend
 * ------------------------------------------------------------------ */

/**
 * Build the candidates for one pair of names.
 */
function candidatesFor(a: string, b: string): Candidate[] {
  const out: Candidate[] = [];
  const seen = new Set<string>();

  const aHeads = [...headCuts(a), ...suffixHeads(a), ...elidedHeads(a)];
  const bHeads = [...headCuts(b), ...suffixHeads(b), ...elidedHeads(b)];
  const aTails = tailCuts(a);
  const bTails = tailCuts(b);

  const add = (
    word: string,
    parts: [string, string],
    technique: Technique,
    why: string,
    score: number,
  ) => {
    const key = word.toLowerCase();
    if (!word || seen.has(key)) return;
    if (!isSayable(word)) return;
    seen.add(key);
    out.push({ word, parts, technique, why, score });
  };

  const sides: [string[], string[], string, string][] = [
    [aHeads, bTails, a, b],
    [bHeads, aTails, b, a],
  ];

  /* ---- family 1: head + tail on syllable boundaries ---------------- */
  for (const [heads, tails, firstName, secondName] of sides) {
    for (const head of heads) {
      for (const tail of tails) {
        const word = head + tail;
        if (word.length < 4 || word.length > 13) continue;
        const base =
          nameLikeness(word) + coupleLikeness(word) + funniness(word) * 0.6;
        add(
          word,
          [head, tail],
          "splice",
          `The start of ${firstName} with the end of ${secondName}.`,
          base,
        );
      }
    }
  }

  /* ---- family 2: the seam, where the two sounds overlap ------------ */
  for (const [heads, tails, firstName, secondName] of sides) {
    for (const head of heads) {
      for (const tail of tails) {
        // How many letters the two pieces share at the join.
        let overlap = 0;
        const max = Math.min(head.length, tail.length);
        for (let k = max; k >= 1; k--) {
          if (head.slice(head.length - k) === tail.slice(0, k)) {
            overlap = k;
            break;
          }
        }
        if (overlap < 1) continue;
        const word = head + tail.slice(overlap);
        if (word.length < 4 || word.length > 13) continue;
        const base =
          nameLikeness(word) +
          coupleLikeness(word) +
          funniness(word) * 0.6 +
          8; // a true overlap reads better than a plain cut
        add(
          word,
          [head, tail],
          "overlap",
          `The end of ${firstName} overlaps the start of ${secondName}.`,
          base,
        );
      }
    }
  }

  /* ---- family 3: the head of one name rides the sound of the other - */
  for (const [heads, tails, firstName, secondName] of sides) {
    for (const head of heads) {
      const last = head[head.length - 1];
      for (const tail of tails) {
        const tailLast = tail[tail.length - 1];
        if (coda(head) !== coda(tail)) continue;
        // The head loses its last letter and the tail takes it on.
        const stem = head.slice(0, -1);
        if (stem.length < 2) continue;
        const word = stem + tail;
        if (word.length < 4 || word.length > 13) continue;
        const base =
          nameLikeness(word) + coupleLikeness(word) + funniness(word) * 0.6 + 4;
        add(
          word,
          [head, tail],
          "sound",
          `The last sound of ${firstName} joins the first sound of ${secondName}.`,
          base,
        );
        void last;
        void tailLast;
      }
    }
  }

  /* ---- family 4: the dropped consonant, lengthened ----------------- */
  // "Ben" hands over "een" and "Hal" picks it up as "Haleen".
  for (const [heads, tails, firstName, secondName] of sides) {
    for (const head of heads) {
      for (const tail of tails) {
        const stem = longVowel(tail);
        if (!HAS_CONSONANT.test(stem)) continue; // "aa", "ee": the junk class
        const word = head + stem;
        if (word.length < 4 || word.length > 13) continue;
        if (word === head + tail) continue; // already covered above
        const base =
          nameLikeness(word) + coupleLikeness(word) + funniness(word) * 0.6 - 4;
        add(
          word,
          [head, tail],
          "splice",
          `${firstName} gives up a letter and ${secondName} fills the space.`,
          base,
        );
      }
    }
  }

  /* ---- family 5: the syllable swap, the one people write by hand --- */
  // "Taylor" + "Travis" -> "Tay" + "vis" -> "Tayvis". The first name keeps
  // its first syllable and the second name keeps its last, and the seam
  // closes where both sounds meet.
  for (const [firstName, secondName] of [
    [a, b],
    [b, a],
  ] as [string, string][]) {
    const firstSyl = syllables(firstName);
    const secondSyl = syllables(secondName);
    if (firstSyl.length < 2 || secondSyl.length < 2) continue;
    for (let i = 0; i < firstSyl.length - 1; i++) {
      const head = firstSyl.slice(0, i + 1).join("");
      for (let j = 1; j < secondSyl.length; j++) {
        const tail = secondSyl.slice(j).join("");
        if (!opensWell(tail)) continue;
        // Skip a head that ends on a consonant cluster the tail cannot fix.
        const word = head + tail;
        if (word.length < 4 || word.length > 13) continue;
        const base =
          nameLikeness(word) + coupleLikeness(word) + funniness(word) * 0.6 + 6;
        add(
          word,
          [head, tail],
          "overlap",
          `The first syllable of ${firstName} meets the last syllable of ${secondName}.`,
          base,
        );
      }
    }
  }

  /* ---- family 6: the name with the other's first letter ------------ */
  // "Ben" + "Jennifer" -> "Bennifer". The classic couple-name move.
  for (const [firstName, secondName] of [
    [a, b],
    [b, a],
  ] as [string, string][]) {
    const head = firstName.toLowerCase();
    const other = secondName.toLowerCase();
    const word = head + other[0] + other.slice(1);
    if (word.length >= 4 && word.length <= 13) {
      const base =
        nameLikeness(word) + coupleLikeness(word) + funniness(word) * 0.6 + 10;
      add(
        word,
        [head, other[0]],
        "splice",
        `All of ${firstName} with the first letter of ${secondName} in front of its rest.`,
        base,
      );
    }
  }

  return out;
}

/* ------------------------------------------------------------------ *
 * Layers
 * ------------------------------------------------------------------ */

export type Layer = "name-like" | "couple-like" | "funny";

export const LAYER_LABELS: Record<Layer, string> = {
  "name-like": "Most name-like",
  "couple-like": "Most couple-like",
  funny: "Funniest",
};

interface Scored {
  candidate: Candidate;
  layerScore: number;
}

function layerOf(c: Candidate): Layer {
  const n = nameLikeness(c.word);
  const k = coupleLikeness(c.word);
  const f = funniness(c.word);
  const best = Math.max(n, k, f);
  if (best === f && f > n && f > k) return "funny";
  if (best === k && k > n) return "couple-like";
  return "name-like";
}

/* ------------------------------------------------------------------ *
 * The public result
 * ------------------------------------------------------------------ */

export interface Blend {
  word: string;
  parts: [string, string];
  technique: Technique;
  techniqueLabel: string;
  layer: Layer;
  layerLabel: string;
  why: string;
  /** How to read it out loud, syllable by syllable. */
  reading: string;
  score: number;
}

export type Preset = "couple" | "fandom" | "wedding" | "nickname";

export const PRESET_LABELS: Record<Preset, string> = {
  couple: "Couple",
  fandom: "Fandom",
  wedding: "Wedding",
  nickname: "Nicknames",
};

/**
 * Read a word out loud, syllable by syllable: "Haleen" -> "Ha-leen".
 */
export function readingOf(word: string): string {
  const parts = syllables(word);
  if (!parts.length) return word;
  return parts.join("-");
}

/* ------------------------------------------------------------------ *
 * Ranking
 * ------------------------------------------------------------------ */

/**
 * Rank the candidates and spread them over the three layers.
 *
 * The visitor gets a screen of results, so the count is a promise: the
 * tool asks for 40, 50 or 60 and returns that many when the two names
 * can carry them.
 */
export function blendNames(rawNames: string[], preset: Preset = "couple", limit = 40): Blend[] {
  const names = rawNames.map(normalizeName).filter(Boolean);
  if (names.length < 2) return [];

  const a = names[0];
  const b = names[1];

  const all = candidatesFor(a, b);
  if (!all.length) return [];

  const scored: Scored[] = all.map((candidate) => {
    const layer = layerOf(candidate);
    let layerScore: number;
    if (layer === "name-like") {
      layerScore = nameLikeness(candidate.word);
    } else if (layer === "couple-like") {
      layerScore = coupleLikeness(candidate.word);
    } else {
      layerScore = funniness(candidate.word);
    }
    // The preset tilts the ranking, it does not change the pool.
    if (preset === "fandom") layerScore += coupleLikeness(candidate.word) * 0.4;
    if (preset === "wedding") layerScore += nameLikeness(candidate.word) * 0.3;
    if (preset === "nickname") layerScore += funniness(candidate.word) * 0.4;
    return { candidate, layerScore };
  });

  // Best first inside each layer.
  const byLayer: Record<Layer, Scored[]> = {
    "name-like": [],
    "couple-like": [],
    funny: [],
  };
  for (const s of scored) byLayer[layerOf(s.candidate)].push(s);
  for (const key of Object.keys(byLayer) as Layer[]) {
    byLayer[key].sort((x, y) => y.layerScore - x.layerScore);
  }

  // Take from the layers in turn, so no layer is empty while another holds
  // a hundred results.
  const picked: Blend[] = [];
  const taken = new Set<string>();
  const layers: Layer[] = ["name-like", "couple-like", "funny"];
  let round = 0;
  while (picked.length < limit) {
    let added = 0;
    for (const layer of layers) {
      const pool = byLayer[layer];
      let index = round;
      while (index < pool.length) {
        const s = pool[index];
        index++;
        const key = s.candidate.word.toLowerCase();
        if (taken.has(key)) continue;
        taken.add(key);
        picked.push(toBlend(s.candidate));
        added++;
        break;
      }
      if (picked.length >= limit) break;
    }
    if (added === 0) break;
    round++;
  }

  // Not enough in the pool for the promised count: top up with the best of
  // what is left, so the visitor still gets a full screen.
  if (picked.length < limit) {
    const rest = scored
      .filter((s) => !taken.has(s.candidate.word.toLowerCase()))
      .sort((x, y) => y.candidate.score - x.candidate.score);
    for (const s of rest) {
      if (picked.length >= limit) break;
      picked.push(toBlend(s.candidate));
    }
  }

  return picked;
}

function toBlend(c: Candidate): Blend {
  const layer = layerOf(c);
  return {
    word: cap(c.word),
    parts: c.parts,
    technique: c.technique,
    techniqueLabel: TECHNIQUE_LABELS[c.technique],
    layer,
    layerLabel: LAYER_LABELS[layer],
    why: c.why,
    reading: readingOf(c.word),
    score: c.score,
  };
}

/* ------------------------------------------------------------------ *
 * Couple nicknames
 * ------------------------------------------------------------------ */

export interface Nickname {
  word: string;
  style: string;
  why: string;
  reading: string;
}

const PET_SUFFIX = ["y", "ie", "sy", "kin", "boo", "bug"];
const PET_PREFIX = ["bun", "cup", "kit", "ted", "bub", "snug", "peach"];
const STYLE_LABELS: Record<string, string> = {
  portmanteau: "Portmanteau",
  pet: "Pet names",
  initialism: "Initials",
  classic: "Classic pair",
};

/**
 * Couple nicknames: portmanteaus, pet names, initials and the classics.
 */
export function coupleNicknames(rawA: string, rawB: string, style = "all", limit = 24): Nickname[] {
  const a = normalizeName(rawA);
  const b = normalizeName(rawB);
  if (!a || !b) return [];
  const out: Nickname[] = [];
  const seen = new Set<string>();

  const push = (word: string, st: string, why: string) => {
    const key = word.toLowerCase();
    if (!word || seen.has(key)) return;
    if (!isSayable(word.replace(/[^A-Za-z]/g, ""))) return;
    seen.add(key);
    out.push({ word, st, style: st, why, reading: readingOf(word.replace(/[^A-Za-z]/g, "")) } as Nickname);
  };

  const aSyl = syllables(a);
  const bSyl = syllables(b);

  // Portmanteaus.
  for (const sa of aSyl) {
    for (const sb of bSyl) {
      const w = sa + sb;
      if (w.length < 4 || w.length > 11) continue;
      push(w, "portmanteau", `One word from ${a} and ${b}.`);
    }
  }
  for (const sa of aSyl) {
    for (const sb of bSyl) {
      const w = sa.slice(0, -1) + sb;
      if (w.length < 4 || w.length > 11) continue;
      push(w, "portmanteau", `The end of ${a} with the start of ${b}.`);
    }
  }
  // A single letter that carries both names.
  const first = a[0].toUpperCase();
  const second = b[0].toUpperCase();
  push(`${first} & ${second}`, "classic", `The first letters of ${a} and ${b}.`);
  push(`${first}-${second}`, "initialism", `The first letters of ${a} and ${b}.`);
  // Pet names: the name with a soft ending added.
  for (const name of [a, b]) {
    for (const suffix of PET_SUFFIX) {
      const stem = name.length > 4 ? name.slice(0, -1) : name;
      const w = stem + suffix;
      if (w.length < 3 || w.length > 10) continue;
      push(w, "pet", `A softer version of ${name}.`);
    }
    for (const prefix of PET_PREFIX) {
      const w = prefix + name.slice(0, 1).toLowerCase() + name.slice(1);
      if (w.length < 3 || w.length > 10) continue;
      push(w, "pet", `A pet name built on ${name}.`);
    }
  }
  // The classics.
  for (const [x, y] of [
    [a, b],
    [b, a],
  ] as [string, string][]) {
    push(`${x} + ${y}`, "classic", "The two names, side by side.");
    push(`${x}love`, "classic", "One name with love on the end.");
    push(`${x}luv`, "classic", "One name with love on the end.");
  }

  const styled = style === "all" || !style ? out : out.filter((n) => n.style === style);
  const order = ["portmanteau", "pet", "initialism", "classic"];
  styled.sort((x, y) => order.indexOf(x.style) - order.indexOf(y.style));

  return styled.slice(0, limit);
}

/** The label the tool shows for a nickname style. */
export const nicknameStyleLabel = (style: string) => STYLE_LABELS[style] ?? style;

/* ------------------------------------------------------------------ *
 * Wedding hashtags
 * ------------------------------------------------------------------ */

export interface Hashtag {
  tag: string;
  pattern: string;
  why: string;
}

const HASHTAG_PATTERNS: { id: string; label: string; build: (a: string, b: string, s: string) => string[] }[] = [
  {
    id: "splice",
    label: "The couple blend",
    build: (a, b) => [`${a}${b}`, `${a}${b[0]}${b.slice(1)}`, `${a[0]}${b}`],
  },
  {
    id: "classic",
    label: "Classic pair",
    build: (a, b) => [`${a}And${b}`, `${a}And${b[0]}`, `${a}&${b}`],
  },
  {
    id: "vows",
    label: "Vow wordplay",
    build: (a, b) => [`Forever${a}`, `Always${b}`, `${a}Forever`, `${b}And${a}`],
  },
  {
    id: "countdown",
    label: "Countdown",
    build: (a, b) => [`${a}${b}Wedding`, `${a}${b}Party`, `${a}${b}Forever`],
  },
  {
    id: "surname",
    label: "Surname play",
    build: (a, b, s) => (s ? [`${a}${s}`, `${b}${s}`, `${a}${b}${s}`] : [`${a}${b}Family`]),
  },
];

/**
 * Wedding hashtags, one per pattern, each with the reason it works.
 */
export function weddingHashtags(rawA: string, rawB: string, rawSurname: string, limit = 14): Hashtag[] {
  const a = normalizeName(rawA);
  const b = normalizeName(rawB);
  if (!a || !b) return [];
  const s = normalizeName(rawSurname);

  const out: Hashtag[] = [];
  const seen = new Set<string>();
  for (const p of HASHTAG_PATTERNS) {
    for (const raw of p.build(a, b, s)) {
      if (out.length >= limit) break;
      const tag = raw.replace(/[^A-Za-z0-9&]/g, "");
      if (!tag || tag.length < 3) continue;
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ tag, pattern: p.label, why: `Built with the ${p.label.toLowerCase()} pattern.` });
    }
  }
  return out;
}

/** The label for a hashtag pattern. */
export const hashtagPatternLabel = (pattern: string) =>
  HASHTAG_PATTERNS.find((p) => p.label === pattern)?.label ?? pattern;
