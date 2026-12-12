/**
 * The site's own real count of recent results, shared by the Worker (which
 * puts it in the served HTML) and the pricing cards (which render it).
 *
 * The owner's rule: never fabricate a number a visitor can check. The count
 * comes straight from the site's own events table (backend/stats.mjs), so the
 * sentence on the pricing page is a statement about the site's own database,
 * not a claim.
 *
 * The Worker resolves the slot in the static export and writes the sentence
 * into the served HTML; React renders the same sentence on the client from the
 * meta tag the Worker injected, so the first paint already carries the real
 * number and hydration matches the served markup exactly.
 */

/**
 * The attribute that marks the paragraph holding the count. The Worker finds
 * the paragraph by this mark and rewrites only its content, so nothing else
 * in the page is touched.
 */
export const RECENT_RESULTS_SLOT = "data-shipsite-recent-results-slot";

/**
 * What the pricing page says when no count could be read: no number, no
 * claim. Kept here so the Worker's fallback and the cards' fallback are the
 * same sentence.
 */
export const RECENT_RESULTS_FALLBACK =
  "Every blend runs on your own device, in your browser \u2014 nothing is uploaded and no account is needed.";

/**
 * The day the count was measured, as YYYY-MM-DD. The same string the Worker
 * writes into the meta tag and the client reads back, so both sides of the
 * hydration say the same thing.
 */
export function countedOn(countedAt) {
  const text = String(countedAt ?? "").trim();
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(text);
  return match ? match[1] : "";
}

/**
 * The sentence the page shows when the count could be read: the site's own
 * number of results from the last few days, and when it was counted. Plain
 * text, so the Worker can write it into the served HTML and React can render
 * the very same string.
 */
export function recentResultsSentence(results, days, countedAt) {
  const count = Number(results);
  const window = Number.isFinite(Number(days)) && Number(days) > 0 ? Number(days) : 7;
  if (!Number.isFinite(count) || count <= 0) return RECENT_RESULTS_FALLBACK;
  const noun = count === 1 ? "name" : "names";
  const counted = countedOn(countedAt);
  const tail = `${count} ${noun} blended on this site in the last ${window} days`;
  return counted ? `${tail} (counted ${counted}).` : `${tail}.`;
}

/**
 * The meta tag the Worker writes into the served HTML. It carries the count,
 * the window and the day the count was taken, so the client can rebuild the
 * very same sentence the Worker wrote into the page.
 */
export function recentResultsMeta(results, days, countedAt) {
  const count = Number(results);
  if (!Number.isFinite(count)) return "";
  const window = Number.isFinite(Number(days)) && Number(days) > 0 ? Number(days) : 7;
  const counted = countedOn(countedAt);
  const attrs = [
    `content="${count}"`,
    `data-days="${window}"`,
  ];
  if (counted) attrs.push(`data-counted-at="${counted}"`);
  return `<meta name="shipsite-recent-results" ${attrs.join(" ")}/>`;
}

/**
 * Rewrite the marked paragraph's content in a page's HTML: the real sentence
 * when the count was read, the honest fallback when it was not. A page
 * without the mark is returned unchanged.
 */
export function resolveRecentResultsSlot(html, results, days, countedAt) {
  if (!html || !html.includes(RECENT_RESULTS_SLOT)) return html;
  const at = html.indexOf(RECENT_RESULTS_SLOT);
  // The mark sits in the paragraph's own opening tag; find that tag and the
  // paragraph's end, and rewrite only what is between them.
  const before = html.slice(0, at);
  const tagStart = before.lastIndexOf("<p");
  if (tagStart === -1) return html;
  // The mark sits inside the paragraph's opening tag, so that tag's closing
  // ">" comes after the mark. The first ">" after the mark is that closing
  // bracket, unless a "<" comes first, which would mean the mark belongs to
  // some other element than the paragraph we found.
  const openEnd = html.indexOf(">", at);
  if (openEnd === -1) return html;
  if (html.slice(at, openEnd).includes("<")) return html;
  const close = html.indexOf("</p>", openEnd);
  if (close === -1) return html;
  const sentence =
    results === null || results === undefined
      ? RECENT_RESULTS_FALLBACK
      : recentResultsSentence(results, days, countedAt);
  return `${html.slice(0, openEnd + 1)}${sentence}${html.slice(close)}`;
}
