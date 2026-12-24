// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (siteConfig.language) and passes `uiStringsFor(language)` to its
// "use client" tool as a prop; the tool renders `t.someKey`. This module
// imports nothing, so a client component that does import it ships only
// these strings, never lib/site-config.json.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // Chrome
  skipToContent: "Skip to content",
  menuOpen: "Menu",
  menuClose: "Close",
  lastUpdated: "Last updated",

  // Blend tool (home)
  blendTitle: "Ship name generator",
  blendSubtitle: "Blend two names into a fandom-style ship name or couple name.",
  fieldALabel: "First name",
  fieldBLabel: "Second name",
  fieldMoreLabel: "Another name",
  fieldAPlaceholder: "Sam",
  fieldBPlaceholder: "Alex",
  fieldMorePlaceholder: "Optional",
  fieldErrorLetters: "Use letters only. Try the spelling without numbers or symbols.",
  fieldErrorShort: "A little longer, please — two letters or more.",
  fieldErrorSame: "Two different names blend best.",
  faqTitle: "Questions",
  hashtagAsideTitle: "Where to put it",
  tableCheckedPrefix: "Checked",
  presetsHint: "Pick a vibe to steer the blends",
  presetsLabel: "Where will you use it?",
  presetCouple: "Couple",
  presetFandom: "Ship name",
  presetFriends: "Friends",
  presetWedding: "Wedding",
  addName: "Add another name",
  removeName: "Remove this name",
  primaryNotReady: "Add both names",
  primaryReady: "Blend these names",
  primaryShipReady: "Generate ship names",
  primaryWorking: "Blending…",
  primaryAgain: "Blend again",
  primaryShipAgain: "Generate more ship names",
  shipResultsTitle: "Your ship name ideas",
  shipResultsFor: "Ship names for {a} + {b}",
  shipDownloadPrefix: "Ship names for",
  coupleDownloadPrefix: "Couple names for",
  exampleTry: "Try the example: Ben and Jennifer",
  exampleCredit: "the real “Bennifer” pair, Ben Affleck and Jennifer Lopez",
  exampleTitle: "Example",
  exampleInputLabel: "Names in",
  exampleOutputLabel: "Names out",
  exampleResultLabel: "A sample result, made by this tool",
  progressLabel: "Blending",
  workingLine: "Splicing {a} and {b}, ranking by how easily they are said…",
  suggestedTag: "Suggested",
  save: "Save {name}",
  saved: "Saved {name}",
  copy: "Copy {name}",
  copied: "Copied {name}",
  copyAll: "Copy all",
  copiedAll: "All copied",
  downloadList: "Download list",
  startOver: "Start over",
  emptyResult: "No readable blend came out of those names — try shortening one.",
  invalidResult: "Please use letters only in both names.",
  privacyLine: "Your names never leave your browser.",
  namesNote: "You can blend up to five names.",

  // Blend tool — the Ink & Thread result answer
  blendResultTitle: "Your blended names",
  blendResultFor: "Blends of {a} and {b}",
  moreOptions: "More options",
  moreOptionsClose: "Fewer options",
  styleLabel: "What kind of name",
  styleAll: "All patterns",
  styleNickname: "Nickname patterns",
  styleHashtag: "Hashtag phrases",
  styleShip: "Ship and pairing formats",
  layerNameLike: "Most name-like",
  layerCoupleLike: "Most couple-like",
  layerFunny: "Funniest",
  /** The same three labels, keyed by the result category id the tool uses. */
  layer_name_like: "Most name-like",
  layer_couple_like: "Most couple-like",
  layer_funny: "Funniest",
  styleHint: "Change the pattern if you want nicknames, hashtags or ship-style pairings instead.",
  resultCount: "{count} blended names",
  layerNameLikeNote: "Words that could pass for a real given name.",
  layerCoupleLikeNote: "Words that keep both people in them, so they read as a pair.",
  layerFunnyNote: "Short, blunt ones — the word a friend would say out loud.",
  copyWord: "Copy {name}",
  copiedWord: "Copied {name}",
  copyAllNames: "Copy all names",
  copiedAllNames: "All names copied",
  saveCard: "Save as a PNG card",
  savedCard: "Card saved",
  shareCard: "Save a card",
  downloadNames: "Download the names",
  startFresh: "Blend another pair",
  spliceLabel: "Spliced from {splice}",
  countLabel: "{count} names",

  // Group name combiner — 3 to 5 names in one tool
  groupFieldLabel: "Name {n}",
  groupNotReady: "Add at least two names",
  groupReady: "Blend these names",
  groupWorking: "Blending…",
  groupAgain: "Blend again",
  groupDownloadPrefix: "Group names for",
  groupProgressLabel: "Blending the group names",
  groupWorkingLine: "Splicing {a} and {b} with the rest of the group, ranking by how easily they are said…",
  groupResultCount: "{count} group names",
  groupPrivacyLine: "Your names never leave your browser.",
  groupAddName: "Add another name",
  groupRemoveName: "Remove name {n}",
  groupNameLimit: "Five names is the most this tool blends.",
  groupDownloadList: "Download the list",
  groupClosingVerb: "Blend a group name now",
  emptyLayers: "That pair did not produce a readable blend. Try a shorter second name.",
  noNamesYet: "Your names appear here once you blend them.",

  // Wedding hashtag tool
  hashtagTitle: "Wedding hashtags",
  hashtagALabel: "Partner one",
  hashtagBLabel: "Partner two",
  hashtagSurnameLabel: "Shared surname (optional)",
  hashtagALabelPh: "June",
  hashtagBLabelPh: "Theo",
  hashtagSurnamePh: "Marlow",
  hashtagPrimaryNotReady: "Add both names",
  hashtagPrimaryReady: "Make our hashtags",
  hashtagPrimaryWorking: "Writing…",
  hashtagPrimaryAgain: "Make more",
  hashtagWorkingLine: "Trying every splice of {a} and {b} for a tag guests will actually remember…",
  hashtagProgressLabel: "Writing hashtags",
  hashtagPatternSplice: "The couple blend",
  hashtagPatternClassic: "Classic pair",
  hashtagPatternVows: "Vow wordplay",
  hashtagPatternCountdown: "Countdown",
  hashtagPatternSurname: "Surname play",
  hashtagCountLabel: "{count} tags",
  hashtagTipLine: "Pick one tag and use it everywhere — on the invite, the table cards and the photo wall.",

  // Nickname tool
  nicknameTitle: "Couple nicknames",
  nicknameALabel: "Name one",
  nicknameBLabel: "Name two",
  nicknameStylesLabel: "Nickname style",
  stylePortmanteau: "Portmanteau",
  stylePetName: "Pet names",
  styleInitialism: "Initials",
  styleClassic: "Classic pair",
  nicknamePrimaryNotReady: "Add both names",
  nicknamePrimaryReady: "Find our nicknames",
  nicknamePrimaryWorking: "Thinking…",
  nicknamePrimaryAgain: "Think again",
  nicknameWorkingLine: "Mixing {a} and {b} — portmanteaus, pet names and the classics…",
  nicknameProgressLabel: "Finding nicknames",
  nicknameStyleLabelAll: "All styles",
  nicknameStyleLabelPortmanteau: "Portmanteau — one word from two",
  nicknameStyleLabelPetName: "Pet names — soft and silly",
  nicknameStyleLabelSocialHandle: "Social handles — tag-ready",
  nicknameStyleLabelShipName: "Ship names — with an ampersand",

  // Result offer card (experiment exp-paywall-result-card-1213)
  offerTitle: "Want names written for you?",
  offerButton: "Get Pro — $2 first month",
  offerTerms: "then $9/month",
  offerBulletAi: "AI-written names with reasons",
  offerBulletPhone: "Works on your phone",
  offerBulletSync: "Favourites sync across devices",

  // Contact form
  contactEmailLabel: "Your email",
  contactEmailPh: "you@example.com",
  contactMessageLabel: "Your message",
  contactMessagePh: "Tell us what happened — a bug, an idea, a name we should blend.",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactStatusIdle: "",
  contactStatusOk: "Thanks — your message is saved and we will reply by email.",
  contactStatusErr: "That did not go through. Please check your connection and try again.",
  contactStatusInvalid: "Please add a valid email address and a short message.",
  contactPrivacyLine: "We store only your email and message, to reply to you.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code. Written for that
 * market, not translated word for word. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.workingLine, { a: "Ben", b: "Jennifer" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
