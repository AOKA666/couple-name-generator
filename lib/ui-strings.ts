// Every word the site's own components write for a visitor, by key. Pages pass
// uiStringsFor(language) to their client tools as props; a client component
// never imports lib/site-config.
export type UiStrings = {
  menuOpen: string;
  menuClose: string;
  skipToTool: string;
  firstLabel: string;
  firstPlaceholder: string;
  secondLabel: string;
  secondPlaceholder: string;
  swap: string;
  primaryReady: string;
  primaryWorking: string;
  hintMissing: string;
  hintOne: string;
  exampleTry: string;
  exampleCredit: string;
  errorLetters: string;
  errorShort: string;
  errorSame: string;
  errorEngine: string;
  retry: string;
  layerName: string;
  layerCouple: string;
  layerFunny: string;
  layerNameNote: string;
  layerCoupleNote: string;
  layerFunnyNote: string;
  copy: string;
  copied: string;
  copyAll: string;
  copiedAll: string;
  copyLabel: string;
  shareCard: string;
  shareLink: string;
  shareCopied: string;
  sharing: string;
  pronunciation: string;
  privacyLine: string;
  planLine: string;
  workingLine: string;
  workingDone: string;
  resultsTitle: string;
  weddingSwapHint: string;
  nicknameStyleLabel: string;
  styleAll: string;
  stylePortmanteau: string;
  stylePet: string;
  styleHandle: string;
  styleInitials: string;
  styleShip: string;
  contactName: string;
  contactEmail: string;
  contactMessage: string;
  contactFormTitle: string;
  contactTopic: string;
  topicResult: string;
  topicFeature: string;
  topicBilling: string;
  topicPrivacy: string;
  contactEmailPlaceholder: string;
  contactMessagePlaceholder: string;
  contactMessageHint: string;
  errorEmail: string;
  errorMessage: string;
  contactSubmit: string;
  contactSending: string;
  contactSent: string;
  contactFailed: string;
  contactPrivacyLine: string;
  requiredMark: string;
  navLabel: string;
  menu: string;
  contact: string;
  planBadge: string;
  footerTagline: string;
  freePlanName: string;
  useFreeNow: string;
  blendNames: string;
};

const en: UiStrings = {
  menuOpen: "Menu",
  menuClose: "Close menu",
  skipToTool: "Skip to the name blender",
  firstLabel: "First name",
  firstPlaceholder: "Maria",
  secondLabel: "Second name",
  secondPlaceholder: "Elena",
  swap: "Swap the two names",
  primaryReady: "Blend the two names",
  primaryWorking: "Blending…",
  hintMissing: "Type both names to blend them.",
  hintOne: "Add the second name to blend them.",
  exampleTry: "Try the example: Ben and Jennifer",
  exampleCredit: "Ben Affleck and Jennifer Lopez became “Bennifer” in 2002 — the ship name that made the form famous.",
  errorLetters: "Use letters only — no numbers or punctuation.",
  errorShort: "Each name needs at least 2 letters.",
  errorSame: "The two names are the same. Try a second name.",
  errorEngine: "The blend did not finish. Your names are still here — try again.",
  retry: "Try again",
  layerName: "Most name-like",
  layerCouple: "Most couple-like",
  layerFunny: "Funniest",
  layerNameNote: "Reads like a real name",
  layerCoupleNote: "Keeps both of you in it",
  layerFunnyNote: "Best said out loud",
  copy: "Copy",
  copied: "Copied",
  copyAll: "Copy all the names",
  copiedAll: "All names copied",
  copyLabel: "Copy {name}",
  shareCard: "Download the share card",
  shareLink: "Copy the link to these names",
  shareCopied: "Link copied",
  sharing: "Making the card…",
  pronunciation: "Say it",
  privacyLine: "Runs in your browser. Your names never leave this device.",
  planLine: "Every blend here is free.",
  workingLine: "Splicing the two names and ranking the cut…",
  workingDone: "Done",
  resultsTitle: "Three layers of names",
  weddingSwapHint: "Add the two names the hashtag is for.",
  nicknameStyleLabel: "Kind of nickname",
  styleAll: "A mix of all kinds",
  stylePortmanteau: "Blended names",
  stylePet: "Pet names",
  styleHandle: "Handles",
  styleInitials: "Initials",
  styleShip: "Couple names",
  contactName: "Your name",
  contactEmail: "Your email",
  contactMessage: "Your message",
  contactFormTitle: "Write to us",
  contactTopic: "What is it about?",
  topicResult: "A result that looks wrong",
  topicFeature: "A feature that is missing",
  topicBilling: "A plan or a charge",
  topicPrivacy: "A privacy or deletion request",
  contactEmailPlaceholder: "you@example.com",
  contactMessagePlaceholder: "Which two names, what the page did, and what you expected.",
  contactMessageHint: "The pair of names and what you expected get the fastest reply.",
  errorEmail: "This address cannot receive a reply — check the domain part.",
  errorMessage: "Add a sentence or two so the message can be answered.",
  contactSubmit: "Send the message",
  contactSending: "Sending…",
  contactSent: "Message received. A reply comes within two business days.",
  contactFailed: "The message did not send. Please try again in a moment.",
  contactPrivacyLine: "Your address is used only to reply to this message.",
  requiredMark: "required",
  navLabel: "Main navigation",
  menu: "Menu",
  contact: "Contact",
  planBadge: "Plans",
  footerTagline: "Blend two names into one. Free, in your browser, no sign-up.",
  freePlanName: "Free",
  useFreeNow: "Use the free generator",
  blendNames: "Blend names",
};

export function uiStringsFor(_language?: string): UiStrings {
  return en;
}
