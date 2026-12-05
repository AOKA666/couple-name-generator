// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // Header and footer
  skipToTool: "Skip to the name blender",
  skipToContent: "Skip to content",
  menuOpen: "Menu",
  menuClose: "Close menu",
  navLabel: "Site",
  footerNavLabel: "More pages",

  // The blender: the two fields
  nameOneLabel: "First name",
  nameOnePlaceholder: "Sam",
  nameTwoLabel: "Second name",
  nameTwoPlaceholder: "Alex",
  fieldHint: "Letters only, up to 24 each.",
  swapNames: "Swap",
  swapNamesLabel: "Swap the two names",
  toolFormLabel: "Blend two names",

  // The blender: the start button, in each of its states
  startNotReady: "Add both names",
  startNeedsOne: "Add the second name",
  startNeedsFirst: "Add both names",
  startReady: "Blend our names",
  exampleTry: "Try the example: Ben and Jennifer",
  exampleCredit: "Real couple nickname: Ben + Jennifer → Bennifer, what the press calls Ben Affleck and Jennifer Lopez ([Wikipedia, “Bennifer”](https://en.wikipedia.org/wiki/Bennifer)). The pair is real; only the two first names are blended here.",
  startWorking: "Blending…",
  startAgain: "Blend again",

  // The blender: what it says while it works and what it refuses
  workingLine: "Matching the letters of {one} and {two}…",
  errorNameTooLong: "Keep each name to {limit} letters.",
  errorNoLetters: "Use letters from the alphabet, like Sam or Alex.",
  errorSameField: "Those two boxes hold the same name — try a different one.",
  toolStatusIdle: "Two names in, up to sixty couple names out.",

  // The blender: the result
  resultTitle: "Your couple names",
  resultCount: "{count} names for {one} + {two}",
  resultEmpty: "No names yet. Put both first names in and press the button.",
  resultLimit: "Showing the first {count} names.",
  copyName: "Copy {name}",
  copiedName: "Copied {name}",
  starName: "Star {name}",
  unstarName: "Unstar {name}",
  downloadAll: "Download all {count} as .txt",
  downloadEmpty: "Star a few names first, or blend to get a list.",
  showAll: "Show all {count} names",
  showFewer: "Show fewer",
  starredTitle: "Starred names",
  starredCount: "{count} of {max} starred",
  starredEmpty: "No names starred yet. Tap the star beside a name to keep it.",
  starredFull: "You can star {max} names in this browser. Remove one to add another.",
  starredOnly: "Showing only the names you starred",
  showAllNames: "Show every name",
  clearStarred: "Clear all starred names",

  // The four methods
  methodJoin: "Both orders, whole",
  methodClip: "Clipped",
  methodStitch: "Stitched",
  methodAnagram: "Anagram",
  methodJoinNote: "One name, then the other, joined end to end.",
  methodClipNote: "The opening of one name, then the other whole.",
  methodStitchNote: "What is left of each name after its first letter.",
  methodAnagramNote: "Every letter of the pair once, in a new order.",
  seamNote: "The letters picked up from {name} are marked in the accent colour.",

  // Contact form
  contactTitle: "Tell the person who built it",
  contactLead:
    "A name that came out wrong, a method that did not behave, a page that reads badly: every message reaches the maker's own inbox and is answered by email.",
  contactFormLabel: "Send a message",
  contactEmail: "Your email",
  contactEmailPlaceholder: "you@example.com",
  contactTopic: "What it is about",
  contactTopicPlaceholder: "Choose a topic",
  contactTopicResult: "A result that looks wrong",
  contactTopicFeature: "A missing feature",
  contactTopicBilling: "A question about the site or a paid plan",
  contactTopicPrivacy: "A privacy request",
  contactTopicOther: "Something else",
  contactMessage: "Your message",
  contactMessagePlaceholder: "What happened, and what you expected.",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactSent: "Message sent. We answer to the address you gave, usually within two days.",
  contactFailed: "The message could not be sent. Try again in a moment.",
  contactInvalid: "Fill in your email and a message first.",
  contactInvalidEmail: "That email address looks incomplete.",
  contactStatusIdle: "We read every message; replies go to your email.",
  contactIntroTitle: "Who reads this",
  contactIntroBody:
    "The person who builds and runs this site reads every message and answers from their own address, usually within two days.",
  contactPointOne: "A result that looks wrong, or a name you expected and did not get.",
  contactPointTwo: "A feature you want that the blender does not have yet.",
  contactPointThree: "A privacy request: a copy of what we hold, or its deletion.",
  contactPrivacyLink: "What this site keeps, and for how long",

  // The home page's quiet links and its plate
  howItWorks: "How it works",
  theMethods: "The four methods",
  plateAlt:
    "Two first names written on a folded card, their shared letters marked in the accent colour",
  plateCaption: "Sam and Alex share an A and an X — the blender keeps both.",

  // Section and page headings the page code supplies
  faqTitle: "Questions people ask",
  closingTitle: "Blend your two names",
  closingBody: "Type both first names and the list prints on the same screen in a second.",
  sectionAnchor: "Jump to this section",

  // Pricing, as the owner decided: one free plan and nothing to buy
  planFreeName: "Free",
  planRecommended: "Recommended",
  planFreePeriod: "for everyone, forever",
  planFreePrice: "$0",
  planFreeLine: "The whole blender, with every method and every name, costs nothing and asks for no account.",
  planFreeCta: "Blend two names",
  planFreeTerms: "No sign-up, no card.",
  planAsideTitle: "Why it is free",
  planAsideBody:
    "The names are blended on your own device, so serving the page costs almost nothing and there is nothing to charge for.",
  planAsideLink: "Read the privacy policy",
  freeBlendsNoCap: "Free blends: they run right in your browser, nothing to install.",
  freeNoAccount: "No account, no email address, no card.",
  freeFourMethods: "Four methods per pair: both orders, clipped blends, stitched blends and anagrams, up to 60 names.",
  freeStarred: "Star the names you like; they stay in this browser.",
  freeDownload: "Download your starred list as a .txt file.",
  freePrivate: "The names never leave your device.",

  // Footer
  builtWith: "Couple Name Generator",

  // Legal pages
  legalTocTitle: "On this page",
  legalUpdated: "Last updated",
  legalBackToTool: "Blend two names",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}
