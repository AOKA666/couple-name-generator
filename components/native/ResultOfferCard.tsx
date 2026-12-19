"use client";

// The result moment's offer card. This site is free-only by the current PRD
// and the approved design ("no account, no quota, no checkout, no paid tier"),
// so there is no offer to show under a result: the component keeps its name
// and its call site, and renders nothing. A plan that sells later re-adds the
// card here.
export default function ResultOfferCard(_props: { t: unknown }) {
  return null;
}
